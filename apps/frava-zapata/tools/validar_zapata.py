#!/usr/bin/env python3
"""Validador independiente de FRAVA Zapata (tarea 099): zapata aislada rectangular bajo columna centrada.
Lo escribe Claude; Codex no lo modifica.

Reimplementa desde `codex/fuentes/zapata.md` (ACI 318-08 según el texto de NSR-10 Título C; §11 = cómo se combina).
Unidades de entrada: kN, kN·m, m, kPa; f'c y fy en MPa; recubrimiento y diámetro en mm.

Contrato con la app: `node tools/casos_zapata.js entrada.json salida.json` (lo escribe Codex).
  - Entrada: lista {id, tipo: 'zapata' | 'dimensionar', datos}.  Salida: lista {id, ok, errores, resultado}.
Uso: python3 tools/validar_zapata.py   (desde apps/frava-zapata) → termina con «N fallas».
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def cerca(a, b, rel=0.005, abs_=1e-3):
    return isinstance(a, (int, float)) and not isinstance(a, bool) and abs(a - b) <= max(abs_, rel * abs(b))


class Invalido(ValueError):
    pass


def exige(cond, msg):
    if not cond:
        raise Invalido(msg)


def techo(x):
    return int(math.ceil(x - 1e-9))


# ---------------------------------------------------------------- ecuaciones (ficha §3–§7)
def presion(P, Mx, My, B, L):
    """Presión máxima y mínima. Lineal con contacto total; triangular si la excentricidad es en una dirección."""
    ex, ey = abs(Mx) / P, abs(My) / P
    if ex / B + ey / L <= 1 / 6 + 1e-12:
        k = 6 * ex / B + 6 * ey / L
        return P / (B * L) * (1 + k), P / (B * L) * (1 - k), True
    exige(ex == 0 or ey == 0, 'despegue con excentricidad en dos direcciones: fuera de alcance')
    if ey == 0:
        exige(ex < B / 2, 'la resultante cae fuera de la zapata')
        return 2 * P / (3 * L * (B / 2 - ex)), 0.0, False
    exige(ey < L / 2, 'la resultante cae fuera de la zapata')
    return 2 * P / (3 * B * (L / 2 - ey)), 0.0, False


def raiz(fc):
    return min(8.3, math.sqrt(fc))                              # C.11.1.2 y C.12.1.2


def vc_una_direccion(fc, b_mm, d_mm):
    return 0.17 * raiz(fc) * b_mm * d_mm / 1000            # kN (C.11-3)


def vc_punzonamiento(fc, bo, d, beta, alfa_s=40):
    r = raiz(fc) * bo * d / 1000
    return min(0.17 * (1 + 2 / beta) * r, 0.083 * (alfa_s * d / bo + 2) * r, 0.33 * r)


def acero_flexion(Mu, b_mm, d_mm, fc, fy):
    """As (mm²) para Mu (kN·m) con el bloque rectangular y φ = 0.90."""
    Mn = Mu * 1e6 / 0.9
    k = fy / (1.7 * fc * b_mm)
    disc = d_mm ** 2 - 4 * k * Mn / fy
    if disc < 0:
        return None                                   # la sección no alcanza: flexion.cumple = False
    return (d_mm - math.sqrt(disc)) / (2 * k)


def cuantia_minima(fy):
    """C.7.12.2.1: 0.0020 con barras de grado 280 o 350; 0.0018 con grado 420; 0.0018·420/fy por encima; nunca < 0.0014."""
    return 0.0020 if fy < 420 else max(0.0014, 0.0018 * 420 / fy)


def desarrollo(db, fc, fy):
    return max(300.0, fy / ((2.1 if db <= 20 else 1.7) * raiz(fc)) * db)


# ---------------------------------------------------------------- unión con la columna y anclaje (tarea 190)
def area(db):
    return math.pi * db ** 2 / 4


def aplastamiento(Pu, cx, cy, h, fc, fcc, *lados):
    """C.10.14.1 y definición de A2: tronco 1 vertical por 2 horizontal contenido en el apoyo. `lados`: razones B/cx…"""
    A1 = cx * cy * 1e6
    k = max(1.0, min(2.0, 1 + 4 * h / cx, 1 + 4 * h / cy, *lados))
    pc, pz = 0.65 * 0.85 * fcc * A1 / 1000, 0.65 * 0.85 * fc * A1 * k / 1000
    return {'phiPnbColumna': pc, 'phiPnbZapata': pz, 'AsPasadores': 0.005 * A1, 'cumple': Pu <= min(pc, pz)}


def pasadores(d, AsMin, base, db, fc, fcc, fy):
    """C.15.8.2.1, C.12.3 y C.12.16.1. `base` = altura sobre el recubrimiento inferior, mm."""
    dp = d.get('diametroPasador', 16)
    exige(10 <= dp <= 32, 'diámetro de pasador fuera de rango')
    n = max(4, techo(AsMin / area(dp)))
    ldc = max(200.0, 0.24 * fy / raiz(fc) * dp, 0.043 * fy * dp)
    disp = base - 2 * db - (4 if dp <= 25 else 5) * dp          # el doblez no cuenta a compresión (C.12.1.1)
    tras = max(300.0, (0.071 * fy if fy <= 420 else 0.13 * fy - 24) * dp * (4 / 3 if fcc < 21 else 1))
    return {'diametro': dp, 'barras': n, 'As': n * area(dp), 'ldc': ldc, 'disponible': disp, 'traslapo': tras,
            'cumple': disp >= ldc}


def anclaje(AsReq, barras, disp, db, h, rec, fc, fy, superior=False):
    """C.12.2.2 recta para fy completa; si no cabe, gancho de 90° (C.12.5) reducido por refuerzo en exceso."""
    if AsReq is None or barras is None:
        return {'disponible': disp, 'ld': None, 'ldh': None, 'tipo': None, 'cumple': False}
    psi = 1.3 if superior and h * 1000 - rec - db > 300 else 1.0              # C.12.2.4(a)
    ld = max(300.0, psi * fy / ((2.1 if db <= 20 else 1.7) * raiz(fc)) * db)
    k = 0.7 if rec >= 65 else 1.0                                            # C.12.5.3(a)
    ldh = max(150.0, 8 * db, 0.24 * fy / raiz(fc) * db * k * min(1.0, AsReq / (barras * area(db))))
    dobla = (16 if db <= 25 else 17) * db <= h * 1000 - rec - 50             # 12db + radio + db (C.7.1.2 y tabla C.7.2)
    tipo = 'recta' if disp >= ld else 'gancho' if disp >= ldh and dobla else None
    return {'disponible': disp, 'ld': ld, 'ldh': ldh, 'tipo': tipo, 'cumple': tipo is not None}


def traccion_union(d, cx, cy):
    """La resultante sale del núcleo central de la columna en alguna combinación mayorada."""
    return any(abs(fd * d.get('MxD', 0) + fl * d.get('MxL', 0)) / cx + abs(fd * d.get('MyD', 0) + fl * d.get('MyL', 0)) / cy
               > (fd * d['PD'] + fl * d.get('PL', 0)) / 6 * (1 + 1e-9) for _, fd, fl in COMBOS)


COMBOS = (('1.4D', 1.4, 0.0), ('1.2D + 1.6L', 1.2, 1.6))


# ---------------------------------------------------------------- unión con momento (tarea 210)
def flexion_columna(P, b, h, n_extrema, capas, d0, dp, fc, fy):
    """φMn (kN·m) de una sección rectangular (mm) con el axial P (kN). Compatibilidad de deformaciones, C.10.2 y C.9.3.2.
    `n_extrema` barras en cada capa extrema y dos en las demás. None si P no cabe en el diagrama."""
    Ab = area(dp)
    ys = [d0 + k * (h - 2 * d0) / (capas - 1) for k in range(capas)]
    As = [Ab * (n_extrema if k in (0, capas - 1) else 2) for k in range(capas)]
    b1 = 0.85 if fc <= 28 else max(0.65, 0.85 - 0.05 * (fc - 28) / 7)
    ety = fy / 200000
    if P > 0.75 * 0.65 * (0.85 * fc * (b * h - sum(As)) + fy * sum(As)) / 1000:                    # C.10.3.6
        return None

    def punto(c):
        a = min(b1 * c, h)
        fs = [max(-fy, min(fy, 600 * (c - y) / c)) for y in ys]
        N = 0.85 * fc * a * b + sum(f * A for f, A in zip(fs, As))
        M = 0.85 * fc * a * b * (h - a) / 2 + sum(f * A * (h / 2 - y) for f, A, y in zip(fs, As, ys))
        et = 0.003 * (ys[-1] - c) / c
        fi = 0.65 if et <= ety else 0.9 if et >= 0.005 else 0.65 + 0.25 * (et - ety) / (0.005 - ety)
        return fi * N / 1000, fi * M / 1e6
    lo, hi = 1e-4 * h, 20.0 * h
    for _ in range(200):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if punto(m)[0] < P else (lo, m)
    return punto(hi)[1]


def union_momento(d, base, db, B, L):
    """Barras que cruzan la junta cuando hay tracción: C.15.8.1.3, C.12.17.2, C.12.15.1, C.12.5 y C.7.6.3."""
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    fcc, dp = d.get('fcColumna', fc), d.get('diametroPasador', 16)
    rc, es = d.get('recubrimientoColumna', 40), d.get('estriboColumna', 10)
    exige(17 <= fcc <= 70 and rc > 0 and es > 0, 'datos de la columna')
    cx, cy = 1000 * d['cx'], 1000 * d['cy']
    d0, Ab, Ag = rc + es + dp / 2, area(dp), cx * cy
    exige(min(cx, cy) > 2 * d0, 'las barras no caben en la columna')
    libre = max(40, 1.5 * dp)
    demandas = [(nom, fd * d['PD'] + fl * d.get('PL', 0), abs(fd * d.get('MxD', 0) + fl * d.get('MxL', 0)),
                 abs(fd * d.get('MyD', 0) + fl * d.get('MyL', 0))) for nom, fd, fl in COMBOS]

    def caben(lado):                                           # con el traslapo al lado: paso ≥ 2db + separación libre
        return int(math.floor((lado - 2 * d0) / (2 * dp + libre) + 1e-9)) + 1
    mx, my = caben(cx), caben(cy)
    elegida = None
    for n in range(4, 2 * mx + 2 * my - 3, 2):
        if n * Ab < 0.005 * Ag - 1e-6 or n * Ab > 0.04 * Ag + 1e-6:
            continue
        for nx in range(2, n // 2 + 1):                       # nx barras en cada cara paralela a x
            ny = n // 2 + 2 - nx
            if nx > mx or not 2 <= ny <= my:
                continue
            uso, peor = 0.0, None
            for nom, P, Mx, My in demandas:
                fx = flexion_columna(P, cy, cx, ny, nx, d0, dp, fcc, fy)
                fy_ = flexion_columna(P, cx, cy, nx, ny, d0, dp, fcc, fy)
                u = math.inf if fx is None or fy_ is None else Mx / fx + My / fy_
                if u > uso:
                    uso, peor = u, dict(combinacion=nom, Pu=P, Mux=Mx, Muy=My, phiMnx=fx, phiMny=fy_)
            if peor and uso <= 1 and (elegida is None or uso < elegida['uso'] - 1e-6):
                elegida = dict(peor, barras=n, nx=nx, ny=ny, As=n * Ab, uso=uso)
        if elegida:
            break
    k = 0.7 if min(B * 1000 - cx, L * 1000 - cy) / 2 + rc + es >= 65 and d.get('recubrimiento', 75) >= 50 else 1.0
    r = dict(diametro=dp, ldh=max(150.0, 8 * dp, 0.24 * fy / raiz(fc) * dp * k), disponibleGancho=base - 2 * db,
             ldc=max(200.0, 0.24 * fy / raiz(fc) * dp, 0.043 * fy * dp), disponible=base - 2 * db - (4 if dp <= 25 else 5) * dp,
             traslapo=max(300.0, 1.3 * fy * dp / ((2.1 if dp <= 20 else 1.7) * raiz(fcc)),
                          (0.071 * fy if fy <= 420 else 0.13 * fy - 24) * dp * (4 / 3 if fcc < 21 else 1)))
    r.update(elegida or dict(barras=None))
    r['cumple'] = bool(elegida) and r['disponibleGancho'] >= r['ldh'] and r['disponible'] >= r['ldc']
    return r


def barras_union(ref):
    """Barras que se colocan en la junta: las de la unión a tracción o los pasadores mínimos."""
    u = ref.get('unionMomento')
    return u if u and u['barras'] else ref['pasadores']


def punzonamiento_momento(demandas, cx, cy, dm, fc):
    """C.11.11.7.2 con columna interior. `demandas`: (V, Mx, My) en el perímetro a d/2. Tensiones en MPa."""
    t, b = dm / 1000, (cx + dm / 1000, cy + dm / 1000)
    bo = 2 * (b[0] + b[1])
    vu = peor = None
    for V, *M in demandas:
        v = V / bo / t
        for i in (0, 1):
            a, o = b[i], b[1 - i]
            J = t * a ** 3 / 6 + a * t ** 3 / 6 + t * o * a ** 2 / 2                                  # CR11.11.7.2
            v += (1 - 1 / (1 + 2 / 3 * math.sqrt(a / o))) * abs(M[i]) * (a / 2) / J
        if vu is None or v / 1000 > vu:
            vu, peor = v / 1000, (V, *M)
    vc = 0.75 * vc_punzonamiento(fc, bo * 1000, dm, max(cx, cy) / min(cx, cy)) * 1000 / (bo * 1000 * dm)
    return dict(Vu=peor[0], Mx=abs(peor[1]), My=abs(peor[2]), vu=vu, phivc=vc, cumple=vu <= vc)


def demandas_suelo(d, b1, b2):
    """Cortante y momento que pasan por el perímetro: lo de la columna menos lo que toma el suelo encerrado."""
    B, L, r = d['B'], d['L'], []
    for _, fd, fl in COMBOS:
        P = fd * d['PD'] + fl * d.get('PL', 0)
        Mx, My = fd * d.get('MxD', 0) + fl * d.get('MxL', 0), fd * d.get('MyD', 0) + fl * d.get('MyL', 0)
        if b1 >= B or b2 >= L:
            r.append((0.0, 0.0, 0.0))
        elif presion(P, Mx, My, B, L)[2]:
            r.append((P * (1 - b1 * b2 / B / L), Mx * (1 - b1 ** 3 * b2 / B ** 3 / L), My * (1 - b2 ** 3 * b1 / L ** 3 / B)))
        else:
            r.append((P, Mx, My))                              # con despegue no se descuenta el suelo
    return r


def zapata(d):
    B, L, h = d['B'], d['L'], d['h']
    cx, cy = d['cx'], d['cy']
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    fcc = d.get('fcColumna', fc)
    rec, db = d.get('recubrimiento', 75), d.get('diametro', 16)
    Df, gs, gc, qadm = d.get('Df', h), d.get('gammaSuelo', 18), d.get('gammaHormigon', 24), d['qadm']
    PD, PL = d['PD'], d.get('PL', 0)
    for v in (B, L, h, cx, cy, fc, fy, fcc, rec, db, gs, gc, qadm, PD):
        exige(v > 0, 'los datos deben ser positivos')
    exige(PL >= 0 and Df >= h, 'PL no puede ser negativa y Df no puede ser menor que h')
    exige(cx < B and cy < L, 'la columna no cabe en la zapata')
    exige(17 <= fc <= 70 and 280 <= fy <= 550 and 10 <= db <= 32, 'material fuera de rango')
    dx, dy, dm = h * 1000 - rec - db / 2, h * 1000 - rec - 1.5 * db, h * 1000 - rec - db
    exige(dy > 0, 'la altura no alcanza para el recubrimiento y las barras')
    Wz, Ws = gc * B * L * h, gs * (B * L - cx * cy) * (Df - h)
    MxD, MxL, MyD, MyL = d.get('MxD', 0), d.get('MxL', 0), d.get('MyD', 0), d.get('MyL', 0)
    Pt = PD + PL + Wz + Ws
    qmax, qmin, total = presion(Pt, MxD + MxL, MyD + MyL, B, L)
    r = {'Wzapata': Wz, 'Wsuelo': Ws, 'Ptotal': Pt, 'ex': abs(MxD + MxL) / Pt, 'ey': abs(MyD + MyL) / Pt,
         'qmax': qmax, 'qmin': qmin, 'contactoTotal': total, 'cumplePresion': qmax <= qadm}
    qu, Pu, nombre = 0, 0, ''
    for nom, fd, fl in COMBOS:
        P = fd * PD + fl * PL
        q = presion(P, fd * MxD + fl * MxL, fd * MyD + fl * MyL, B, L)[0]
        Pu = max(Pu, P)
        if q > qu:
            qu, nombre = q, nom
    r.update(combinacion=nombre, Pu=Pu, qu=qu, dx=dx, dy=dy, d=dm)
    ax, ay = (B - cx) / 2, (L - cy) / 2
    # cortante en una dirección, a d de la cara
    for eje, a, dd, ancho in (('X', ax, dx, L), ('Y', ay, dy, B)):
        Vu = qu * ancho * max(0.0, a - dd / 1000)
        fv = 0.75 * vc_una_direccion(fc, ancho * 1000, dd)
        r['cortante' + eje] = {'Vu': Vu, 'phiVc': fv, 'cumple': Vu <= fv}
    # punzonamiento, a d/2
    b1, b2 = cx + dm / 1000, cy + dm / 1000
    bo = 2 * (b1 + b2) * 1000
    Vu = qu * max(0.0, B * L - b1 * b2) if (b1 < B and b2 < L) else 0.0
    fv = 0.75 * vc_punzonamiento(fc, bo, dm, max(cx, cy) / min(cx, cy))
    r['punzonamiento'] = {'bo': bo, 'Vu': Vu, 'phiVc': fv, 'cumple': Vu <= fv}
    # flexión en la cara de la columna
    Ab = math.pi * db ** 2 / 4
    smax = min(3 * h * 1000, 450)
    for eje, a, dd, ancho in (('X', ax, dx, L), ('Y', ay, dy, B)):
        Mu = qu * ancho * a ** 2 / 2
        req = acero_flexion(Mu, ancho * 1000, dd, fc, fy)
        amin = cuantia_minima(fy) * ancho * 1000 * h * 1000
        util = ancho * 1000 - 2 * rec - db
        if req is None:
            r['flexion' + eje] = {'Mu': Mu, 'AsReq': None, 'AsMin': amin, 'As': None, 'barras': None,
                                  'separacion': None, 'cumple': False}
            continue
        As = max(req, amin)
        n = max(techo(As / Ab), techo(util / smax) + 1, 2)
        r['flexion' + eje] = {'Mu': Mu, 'AsReq': req, 'AsMin': amin, 'As': As, 'barras': n,
                              'separacion': util / (n - 1), 'cumple': True}
    largo, corto = max(B, L), min(B, L)
    r['gammaS'] = 2 / (largo / corto + 1)
    # aplastamiento y pasadores
    r['aplastamiento'] = aplastamiento(Pu, cx, cy, h, fc, fcc, B / cx, L / cy)
    r['pasadores'] = pasadores(d, 0.005 * cx * cy * 1e6, h * 1000 - rec, db, fc, fcc, fy)
    r['traccionUnion'] = traccion_union(d, cx, cy)
    r['unionMomento'] = union_momento(d, h * 1000 - rec, db, B, L) if r['traccionUnion'] else None
    r['punzonamientoMomento'] = punzonamiento_momento(demandas_suelo(d, b1, b2), cx, cy, dm, fc)
    for eje, a in (('X', ax), ('Y', ay)):
        f = r['flexion' + eje]
        r['anclaje' + eje] = anclaje(f['AsReq'], f['barras'], a * 1000 - rec, db, h, rec, fc, fy)
    ld = desarrollo(db, fc, fy)
    r['desarrollo'] = {'ld': ld, 'disponibleX': ax * 1000 - rec, 'disponibleY': ay * 1000 - rec,
                       'cumple': min(ax, ay) * 1000 - rec >= ld}
    r['cumpleAltura'] = dy >= 150
    r['cumpleUnion'] = r['punzonamientoMomento']['cumple'] and (r['unionMomento'] is None or r['unionMomento']['cumple'])
    r['cumple'] = all((r['cumpleUnion'], r['cumplePresion'], total, r['cortanteX']['cumple'], r['cortanteY']['cumple'],
                       r['punzonamiento']['cumple'], r['flexionX']['cumple'], r['flexionY']['cumple'],
                       r['aplastamiento']['cumple'], r['pasadores']['cumple'], r['anclajeX']['cumple'],
                       r['anclajeY']['cumple'], r['cumpleAltura']))
    return r


def r2(x):
    return round(x + 1e-9, 2)


def dimensionar(d):
    """Tanteo de 5 en 5 cm: para cada h (desde hMin) la menor B que cumple presión y contacto; sube h si falla
    el cortante, el punzonamiento, la flexión o la altura mínima."""
    rel = d.get('relacion', 1.0)
    exige(0.5 <= rel <= 3, 'relación L/B entre 0.5 y 3')
    h = d.get('hMin', 0.30)
    exige(0.20 <= h <= 2.0, 'hMin fuera de rango')
    ultimo = None
    while h <= 2.0 + 1e-9:
        B = max(0.60, r2(techo((d['cx'] + 0.10) / 0.05) * 0.05))
        hallado = None
        while B <= 10.0 + 1e-9:
            L = r2(techo(rel * B / 0.05) * 0.05)
            dd = dict(d, B=B, L=L, h=h, Df=max(d.get('Df', h), h))
            if d['cx'] < B and d['cy'] < L:
                try:
                    r = zapata(dd)
                    if r['cumplePresion'] and r['contactoTotal']:
                        hallado = (B, L, r)
                        break
                except Invalido as e:
                    ultimo = e
            B = r2(B + 0.05)
        exige(hallado is not None, 'no hay zapata de hasta 10 m que cumpla la presión admisible')
        r = hallado[2]                                 # el aplastamiento no depende de h: no entra en el tanteo
        u = r['unionMomento']                          # de la unión, solo el gancho depende de h
        alto = u is None or (u['disponibleGancho'] >= u['ldh'] and u['disponible'] >= u['ldc'])
        if all((r['cortanteX']['cumple'], r['cortanteY']['cumple'], r['punzonamiento']['cumple'],
                r['flexionX']['cumple'], r['flexionY']['cumple'], r['cumpleAltura'], r['pasadores']['cumple'], r['punzonamientoMomento']['cumple'], alto)):
            return dict(hallado[2], B=hallado[0], L=hallado[1], h=h)
        h = r2(h + 0.05)
    raise Invalido('no hay altura de hasta 2 m que cumpla')


# ---------------------------------------------------------------- casos
def casos():
    rnd = random.Random(99)
    base = {'B': 2.0, 'L': 2.0, 'h': 0.50, 'cx': 0.40, 'cy': 0.40, 'fc': 25, 'fy': 420, 'qadm': 196, 'Df': 1.5,
            'PD': 350, 'PL': 200}
    cs = [{'id': 'zap-base', 'tipo': 'zapata', 'datos': base},
          {'id': 'zap-momento', 'tipo': 'zapata', 'datos': dict(base, B=2.4, L=2.0, MxD=40, MxL=25)},
          {'id': 'zap-biaxial', 'tipo': 'zapata', 'datos': dict(base, B=2.6, L=2.6, MxD=30, MyD=20, MyL=15)},
          {'id': 'zap-triangular', 'tipo': 'zapata', 'datos': dict(base, B=2.2, PD=150, PL=50, MxD=110, MxL=40)},
          {'id': 'zap-rectangular', 'tipo': 'zapata', 'datos': dict(base, B=1.6, L=3.0, cx=0.3, cy=0.6, diametro=20)},
          {'id': 'zap-fy280', 'tipo': 'zapata', 'datos': dict(base, fy=280, PD=150, PL=80)},
          {'id': 'zap-fy500', 'tipo': 'zapata', 'datos': dict(base, fy=500, PD=150, PL=80)},
          {'id': 'zap-mal-despegue', 'tipo': 'zapata', 'datos': dict(base, PD=100, PL=0, MxD=60, MyD=60)},
          {'id': 'zap-mal-columna', 'tipo': 'zapata', 'datos': dict(base, cx=2.5)},
          {'id': 'zap-mal-fuera', 'tipo': 'zapata', 'datos': dict(base, PD=50, PL=0, MxD=200)},
          {'id': 'zap-mal-df', 'tipo': 'zapata', 'datos': dict(base, Df=0.3)}]
    for k in range(60):
        PD, B = rnd.uniform(100, 1500), None
        PL = PD * rnd.uniform(0.2, 0.8)
        qadm = rnd.choice([100, 150, 200, 300])
        B = round(math.sqrt((PD + PL) / qadm) * rnd.uniform(0.95, 1.5) / 0.05) * 0.05
        rel = rnd.choice([1, 1, 1.25, 1.5])
        c = rnd.choice([0.3, 0.4, 0.5])
        m = rnd.choice([0, 0, 0.05, 0.12]) * (PD + PL) * B
        cs.append({'id': 'zap-%02d' % k, 'tipo': 'zapata', 'datos': {
            'B': r2(max(B, c + 0.3)), 'L': r2(max(B, c + 0.3) * rel), 'h': rnd.choice([0.3, 0.4, 0.5, 0.6, 0.8]),
            'cx': c, 'cy': rnd.choice([c, c + 0.2]), 'fc': rnd.choice([21, 25, 28]), 'fy': 420, 'qadm': qadm,
            'Df': rnd.choice([1.0, 1.5, 2.0]), 'PD': round(PD, 1), 'PL': round(PL, 1), 'MxD': round(m * 0.6, 1),
            'MxL': round(m * 0.4, 1), 'MyD': round(rnd.choice([0, 0, 0.03]) * PD * B, 1),
            'diametro': rnd.choice([12, 16, 20, 25]), 'recubrimiento': 75}})
    dim = {'cx': 0.40, 'cy': 0.40, 'fc': 25, 'fy': 420, 'qadm': 196, 'Df': 1.5, 'PD': 350, 'PL': 200}
    cs += [{'id': 'dim-base', 'tipo': 'dimensionar', 'datos': dim},
           {'id': 'dim-momento', 'tipo': 'dimensionar', 'datos': dict(dim, MxD=60, MxL=40, relacion=0.8)},
           {'id': 'dim-pesada', 'tipo': 'dimensionar', 'datos': dict(dim, PD=1800, PL=900, cx=0.6, cy=0.6, qadm=250)},
           {'id': 'dim-mal', 'tipo': 'dimensionar', 'datos': dict(dim, PD=90000, qadm=50)}]
    for k in range(25):
        PD = rnd.uniform(100, 1500)
        c = rnd.choice([0.3, 0.4, 0.5])
        cs.append({'id': 'dim-%02d' % k, 'tipo': 'dimensionar', 'datos': {
            'cx': c, 'cy': rnd.choice([c, c + 0.2]), 'fc': rnd.choice([21, 25]), 'fy': 420,
            'qadm': rnd.choice([100, 150, 200, 300]), 'Df': rnd.choice([1.0, 1.5, 2.0]), 'PD': round(PD, 1),
            'PL': round(PD * rnd.uniform(0.2, 0.8), 1), 'MxD': round(rnd.choice([0, 0, 0.1]) * PD, 1),
            'MyD': round(rnd.choice([0, 0, 0.05]) * PD, 1), 'relacion': rnd.choice([1, 1, 1.25, 1.5]),
            'diametro': rnd.choice([12, 16, 20])}})
    # tarea 190: raíz de f'c limitada, pasadores que no caben, ganchos y columna con momento
    cs += [{'id': i, 'tipo': 'zapata', 'datos': dict(base, **k)} for i, k in (
        ('zap-fc70', dict(fc=70, B=3, L=3, h=0.6, cx=0.5, cy=0.5, PD=1200, PL=700, qadm=400)),
        ('zap-pasador-corto', dict(h=0.35)), ('zap-pasador-12', dict(h=0.40, diametroPasador=12)),
        ('zap-pasador-28', dict(h=0.80, diametroPasador=28)), ('zap-mal-pasador', dict(diametroPasador=40)),
        ('zap-gancho', dict(B=1.5, L=1.5, PD=200, PL=100, diametro=20)),
        ('zap-gancho-no-cabe', dict(B=1.0, L=2.0, h=0.40, PD=100, PL=50, diametro=25)),
        ('zap-gancho-alto', dict(B=1.5, L=1.5, h=0.45, PD=200, PL=100, diametro=25)),
        ('zap-rec-50', dict(B=1.5, L=1.5, PD=200, PL=100, recubrimiento=50)),
        ('zap-columna-traccion', dict(B=2.6, L=2.2, MxD=50, MxL=20)),
        ('zap-columna-grande', dict(B=4, L=4, h=0.3, cx=1.6, cy=1.6, PD=900, PL=300)),
        ('zap-columna-debil', dict(fc=28, fcColumna=17, diametroPasador=12)))]
    # tarea 210: unión con tracción y punzonamiento con momento
    m = dict(base, B=3.0, L=2.6, h=0.60, PD=250, PL=100, MxD=90, MxL=40)
    cs += [{'id': 'union-' + i, 'tipo': 'zapata', 'datos': dict(m, **k)} for i, k in (
        ('base', {}), ('barra20', dict(diametroPasador=20)), ('barra25', dict(diametroPasador=25, h=0.70, cx=0.5, cy=0.5)),
        ('y', dict(MxD=0, MxL=0, MyD=80, MyL=40, L=3.0)), ('dos', dict(MxD=50, MxL=20, MyD=40, MyL=20, L=3.0, PD=400, PL=150)),
        ('rectangular', dict(cx=0.30, cy=0.60)), ('gancho-corto', dict(h=0.30, diametroPasador=20)),
        ('no-cabe', dict(cx=0.25, cy=0.25)), ('columna-debil', dict(fcColumna=17)), ('fy500', dict(fy=500)),
        ('recubre', dict(recubrimientoColumna=50, estriboColumna=12)), ('columna-35', dict(fcColumna=35)),
        ('mal-recubre', dict(recubrimientoColumna=200)), ('negativo', dict(MxD=-90, MxL=-40)),
        ('baja', dict(B=1.9, L=1.9, h=0.40, PD=420, PL=150, MxD=60, MxL=25, qadm=300)))]
    cs.append({'id': 'dim-union', 'tipo': 'dimensionar', 'datos': dict(dim, MxD=90, MxL=40, PD=250, PL=100)})
    cs.append({'id': 'dim-pasador-12', 'tipo': 'dimensionar', 'datos': dict(dim, diametroPasador=12)})
    return cs


def referencia(caso):
    try:
        return (zapata if caso['tipo'] == 'zapata' else dimensionar)(caso['datos'])
    except Invalido:
        return None


def autoprueba():
    ok = True

    def igual(nombre, v, esp, rel=0.003):
        nonlocal ok
        if not cerca(v, esp, rel):
            ok = False
            falla('autoprueba %s: %.4f, se esperaba %.4f' % (nombre, v, esp))
    igual('Z1 EST-016 φVc por metro', 0.75 * vc_una_direccion(25, 1000, 319), 203, 0.004)
    igual('Z2 EST-016 acero mínimo', 0.0018 * 1000 * 400, 720)
    igual('Z3 EST-016 aplastamiento', 0.65 * 0.85 * 25, 13.81)
    igual('Z4 CIM-CAS cortante 105/75', vc_una_direccion(25, 1050, 264.4) / vc_una_direccion(25, 750, 264.4), 18.05 / 12.89)
    igual('punzonamiento de control', vc_punzonamiento(25, 3200, 400, 1), 2112.0)
    igual('ld Ø16', desarrollo(16, 25, 420), 640)
    p = pasadores({}, 800, 425, 16, 25, 25, 420)
    igual('ldc Ø16 = 0.24·420/5·16', p['ldc'], 322.56)
    igual('pasador disponible = 425 − 32 − 64', p['disponible'], 329)
    igual('traslapo Ø16 = 0.071·420·16', p['traslapo'], 477.12)
    igual('ldh Ø20, k = 0.7', anclaje(1e9, 1, 0, 20, .5, 75, 25, 420)['ldh'], 0.7 * 403.2)
    igual('ld superior', anclaje(1, 1, 0, 16, .5, 75, 25, 420, True)['ld'], 832)
    igual('ld Ø25', desarrollo(25, 25, 420), 1235)
    As = acero_flexion(100, 1000, 400, 25, 420)
    a = As * 420 / (0.85 * 25 * 1000)
    igual('flexión: Mn de vuelta', 0.9 * As * 420 * (400 - a / 2) / 1e6, 100, 1e-9)
    # unión a flexión sin axial, a mano: 0.85·25·400·0.85·c = As·420 + As·600·(58 − c)/c, con las dos capas traccionadas
    As, k = 2 * area(16), 0.85 * 25 * 400 * 0.85
    c = (-(As * 180) + math.sqrt((As * 180) ** 2 + 4 * k * As * 600 * 58)) / (2 * k)
    Mn = k * c * (600 - 0.85 * c) / 2 + As * 420 * 242 - As * 600 * (58 - c) / c * 242
    igual('φMn sin axial', flexion_columna(1e-9, 400, 600, 2, 2, 58, 16, 25, 420), 0.9 * Mn / 1e6, 1e-6)
    q = punzonamiento_momento([(1000, 0, 0)], 0.4, 0.4, 400, 25)
    igual('punzonamiento sin momento', q['vu'], 1000e3 / (3200 * 400))
    q = punzonamiento_momento([(0, 100, 0)], 0.4, 0.4, 400, 25)        # γv = 0.4; J = .4·.8³/6 + .8·.4³/6 + .4·.8·.8²/2
    igual('punzonamiento, solo momento', q['vu'], 0.4 * 100 * 0.4 / (0.0341333 + 0.0085333 + 0.1024) / 1000)
    return ok


SUB = {'cortanteX': ['Vu', 'phiVc'], 'cortanteY': ['Vu', 'phiVc'], 'punzonamiento': ['bo', 'Vu', 'phiVc'],
       'flexionX': ['Mu', 'AsReq', 'AsMin', 'As', 'separacion'], 'flexionY': ['Mu', 'AsReq', 'AsMin', 'As', 'separacion'],
       'aplastamiento': ['phiPnbColumna', 'phiPnbZapata', 'AsPasadores'], 'desarrollo': ['ld', 'disponibleX', 'disponibleY'],
       'pasadores': ['diametro', 'barras', 'As', 'ldc', 'disponible', 'traslapo'],
       'anclajeX': ['disponible', 'ld', 'ldh'], 'anclajeY': ['disponible', 'ld', 'ldh']}
NUM = ['Wzapata', 'Wsuelo', 'Ptotal', 'ex', 'ey', 'qmax', 'qmin', 'Pu', 'qu', 'dx', 'dy', 'd', 'gammaS']


def casi(a, b):
    return abs(a - b) <= 0.005 * max(abs(b), 1e-9)


def cerca_limite(ref):
    """Alguna comprobación de la unión queda pegada a su límite: ahí no se comparan los veredictos."""
    u, q = ref['unionMomento'], ref['punzonamientoMomento']
    return casi(q['vu'], q['phivc']) or bool(u) and (casi(u['disponibleGancho'], u['ldh']) or casi(u['disponible'], u['ldc'])
                                                     or bool(u['barras']) and u['uso'] > 0.995)


def comparar_union(pid, app, ref):
    """Bloques de la tarea 210, comunes a la zapata aislada y al cabezal."""
    junto = cerca_limite(ref)
    for s in ('punzonamientoMomento', 'unionMomento'):
        a, r = app.get(s), ref[s]
        if r is None:
            if a is not None:
                falla('%s: %s debe ser null sin tracción' % (pid, s))
            continue
        if not isinstance(a, dict):
            falla('%s: falta el bloque «%s»' % (pid, s))
            continue
        for k, v in r.items():
            if isinstance(v, bool) or isinstance(v, str):
                if not junto and a.get(k) != v:
                    falla('%s.%s: %s = %s, esperado %s' % (pid, s, k, a.get(k), v))
            elif v is None:
                if not junto and a.get(k) is not None:
                    falla('%s.%s: %s debe ser null' % (pid, s, k))
            elif not (junto and s == 'unionMomento') and not cerca(a.get(k), v):
                falla('%s.%s: %s = %s, esperado %.5g' % (pid, s, k, a.get(k), v))
    return junto


def comparar(caso, app, ref):
    pid, d = caso['id'], caso['datos']
    if caso['tipo'] == 'dimensionar':
        for k in ('B', 'L', 'h'):
            if not cerca(app.get(k), ref[k], 1e-6, 1e-6):
                falla('%s: %s = %s, esperado %.2f' % (pid, k, app.get(k), ref[k]))
                return
    for k in NUM:
        if not cerca(app.get(k), ref[k]):
            falla('%s: %s = %s, esperado %.5g' % (pid, k, app.get(k), ref[k]))
    limite = False
    for s, campos in SUB.items():
        sub = app.get(s)
        if not isinstance(sub, dict):
            falla('%s: falta el bloque «%s»' % (pid, s))
            continue
        for k in campos:
            if ref[s][k] is None:
                if sub.get(k) is not None:
                    falla('%s.%s: %s debe ser null cuando la sección no alcanza' % (pid, s, k))
            elif not cerca(sub.get(k), ref[s][k]):
                falla('%s.%s: %s = %s, esperado %.5g' % (pid, s, k, sub.get(k), ref[s][k]))
        if 'cumple' in ref[s]:
            junto = ((s.startswith('cortante') or s == 'punzonamiento') and casi(ref[s]['Vu'], ref[s]['phiVc'])) or \
                    (s == 'aplastamiento' and casi(ref['Pu'], min(ref[s]['phiPnbColumna'], ref[s]['phiPnbZapata']))) or \
                    (s == 'pasadores' and casi(ref[s]['disponible'], ref[s]['ldc'])) or \
                    (s.startswith('anclaje') and ref[s]['ldh'] and casi(ref[s]['disponible'], ref[s]['ldh'])) or \
                    (s == 'desarrollo' and casi(min(ref[s]['disponibleX'], ref[s]['disponibleY']), ref[s]['ld']))
            limite = limite or junto
            if not junto and sub.get('cumple') != ref[s]['cumple']:
                falla('%s.%s: cumple = %s, esperado %s' % (pid, s, sub.get('cumple'), ref[s]['cumple']))
            if s.startswith('anclaje') and not junto and sub.get('tipo') != ref[s]['tipo'] and \
                    not (ref[s]['ld'] and casi(ref[s]['disponible'], ref[s]['ld'])):
                falla('%s.%s: tipo = %s, esperado %s' % (pid, s, sub.get('tipo'), ref[s]['tipo']))
        if s.startswith('flexion') and ref[s]['As'] is not None:
            Ab = math.pi * d.get('diametro', 16) ** 2 / 4
            x = ref[s]['As'] / Ab
            if abs(x - round(x)) > 1e-3 and sub.get('barras') != ref[s]['barras']:
                falla('%s.%s: barras = %s, esperado %d' % (pid, s, sub.get('barras'), ref[s]['barras']))
    if app.get('combinacion') != ref['combinacion']:
        falla('%s: combinación «%s», esperada «%s»' % (pid, app.get('combinacion'), ref['combinacion']))
    limite = comparar_union(pid, app, ref) or limite or casi(ref['qmax'], d['qadm'])
    for k in ('contactoTotal', 'cumplePresion', 'cumpleAltura', 'traccionUnion', 'cumpleUnion', 'cumple'):
        if not limite and app.get(k) != ref[k]:
            falla('%s: %s = %s, esperado %s' % (pid, k, app.get(k), ref[k]))


def main():
    if not autoprueba():
        print('%d fallas' % len(fallas))
        return 1
    if '--autoprueba' in sys.argv:
        print('autoprueba correcta\n0 fallas')
        return 0
    cs = casos()
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'entrada.json'), os.path.join(tmp, 'salida.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(cs, f)
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_zapata.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_zapata.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
            print('%d fallas' % len(fallas))
            return 1
        with open(sal, encoding='utf-8') as f:
            salida = {r['id']: r for r in json.load(f)}
    for caso in cs:
        r, ref = salida.get(caso['id']), referencia(caso)
        if r is None:
            falla('%s: sin resultado' % caso['id'])
        elif ref is None:
            if r.get('ok'):
                falla('%s: la app acepta un caso no válido' % caso['id'])
            elif not r.get('errores'):
                falla('%s: rechazo sin mensaje de error' % caso['id'])
        elif not r.get('ok'):
            falla('%s: la app lo rechaza: %s' % (caso['id'], r.get('errores')))
        else:
            comparar(caso, r.get('resultado') or {}, ref)
    print('%d casos, %d fallas' % (len(cs), len(fallas)))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
