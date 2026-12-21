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


def vc_una_direccion(fc, b_mm, d_mm):
    return 0.17 * math.sqrt(fc) * b_mm * d_mm / 1000            # kN (C.11-3)


def vc_punzonamiento(fc, bo, d, beta, alfa_s=40):
    r = math.sqrt(fc) * bo * d / 1000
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
    return max(300.0, fy / ((2.1 if db <= 20 else 1.7) * math.sqrt(fc)) * db)


COMBOS = (('1.4D', 1.4, 0.0), ('1.2D + 1.6L', 1.2, 1.6))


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
    A1 = cx * cy * 1e6
    k = min(2.0, B / cx, L / cy)
    pc, pz = 0.65 * 0.85 * fcc * A1 / 1000, 0.65 * 0.85 * fc * A1 * k / 1000
    r['aplastamiento'] = {'phiPnbColumna': pc, 'phiPnbZapata': pz, 'AsPasadores': 0.005 * A1, 'cumple': Pu <= min(pc, pz)}
    ld = desarrollo(db, fc, fy)
    r['desarrollo'] = {'ld': ld, 'disponibleX': ax * 1000 - rec, 'disponibleY': ay * 1000 - rec,
                       'cumple': min(ax, ay) * 1000 - rec >= ld}
    r['cumpleAltura'] = dy >= 150
    r['cumple'] = all((r['cumplePresion'], total, r['cortanteX']['cumple'], r['cortanteY']['cumple'],
                       r['punzonamiento']['cumple'], r['flexionX']['cumple'], r['flexionY']['cumple'],
                       r['aplastamiento']['cumple'], r['cumpleAltura']))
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
        if all((r['cortanteX']['cumple'], r['cortanteY']['cumple'], r['punzonamiento']['cumple'],
                r['flexionX']['cumple'], r['flexionY']['cumple'], r['cumpleAltura'])):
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
    igual('ld Ø25', desarrollo(25, 25, 420), 1235)
    As = acero_flexion(100, 1000, 400, 25, 420)
    a = As * 420 / (0.85 * 25 * 1000)
    igual('flexión: Mn de vuelta', 0.9 * As * 420 * (400 - a / 2) / 1e6, 100, 1e-9)
    return ok


SUB = {'cortanteX': ['Vu', 'phiVc'], 'cortanteY': ['Vu', 'phiVc'], 'punzonamiento': ['bo', 'Vu', 'phiVc'],
       'flexionX': ['Mu', 'AsReq', 'AsMin', 'As', 'separacion'], 'flexionY': ['Mu', 'AsReq', 'AsMin', 'As', 'separacion'],
       'aplastamiento': ['phiPnbColumna', 'phiPnbZapata', 'AsPasadores'], 'desarrollo': ['ld', 'disponibleX', 'disponibleY']}
NUM = ['Wzapata', 'Wsuelo', 'Ptotal', 'ex', 'ey', 'qmax', 'qmin', 'Pu', 'qu', 'dx', 'dy', 'd', 'gammaS']


def casi(a, b):
    return abs(a - b) <= 0.005 * max(abs(b), 1e-9)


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
                    (s == 'desarrollo' and casi(min(ref[s]['disponibleX'], ref[s]['disponibleY']), ref[s]['ld']))
            limite = limite or junto
            if not junto and sub.get('cumple') != ref[s]['cumple']:
                falla('%s.%s: cumple = %s, esperado %s' % (pid, s, sub.get('cumple'), ref[s]['cumple']))
        if s.startswith('flexion') and ref[s]['As'] is not None:
            Ab = math.pi * d.get('diametro', 16) ** 2 / 4
            x = ref[s]['As'] / Ab
            if abs(x - round(x)) > 1e-3 and sub.get('barras') != ref[s]['barras']:
                falla('%s.%s: barras = %s, esperado %d' % (pid, s, sub.get('barras'), ref[s]['barras']))
    if app.get('combinacion') != ref['combinacion']:
        falla('%s: combinación «%s», esperada «%s»' % (pid, app.get('combinacion'), ref['combinacion']))
    limite = limite or casi(ref['qmax'], d['qadm'])
    for k in ('contactoTotal', 'cumplePresion', 'cumpleAltura', 'cumple'):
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
