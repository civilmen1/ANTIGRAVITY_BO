#!/usr/bin/env python3
"""Validador independiente de FRAVA Viga versión 2 (tarea 111): sección T / L / rectangular con una o dos capas,
flecha con sección T y tabla de alternativas por hormigón y sección para luces hasta 15 m.
Lo escribe Claude; Codex no lo modifica.

Fuentes: `codex/fuentes/viga.md` y `codex/fuentes/v2-hormigon.md` (ACI 318-08 según el texto de NSR-10 Título C).
La resistencia de la sección T se deduce de las hipótesis de C.10.2 (bloque rectangular), como indica la ficha.
Unidades: mm, MPa, kN, kN·m; luces en m y cargas en kN/m; flechas en mm.

Contrato: `node tools/casos_viga.js entrada.json salida.json`, tipos 'flexionT', 'flechaT' y 'alternativas'.
Uso: python3 tools/validar_viga_v2.py   (desde apps/frava-viga) → termina con «N fallas».
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
ES = 200000.0
FC_MIN = 17.0          # resistencia mínima del concreto estructural (ficha v2-hormigon §1)
LIBRE_MIN = 25.0       # separación libre mínima entre barras y entre capas (ficha v2-hormigon §2)
fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def cerca(a, b, rel=0.005, abs_=0.01):
    return isinstance(a, (int, float)) and not isinstance(a, bool) and abs(a - b) <= max(abs_, rel * abs(b))


class Invalido(ValueError):
    pass


def exige(cond, msg):
    if not cond:
        raise Invalido(msg)


def beta1(fc):
    return 0.85 if fc <= 28 else max(0.65, 0.85 - 0.05 * (fc - 28) / 7)


def area(db):
    return math.pi * db ** 2 / 4


def phi_de(et, fy):
    ety = fy / ES
    return 0.65 if et <= ety else 0.90 if et >= 0.005 else 0.65 + (et - ety) * 0.25 / (0.005 - ety)


# ---------------------------------------------------------------- sección
def seccion(d):
    """Geometría común. Devuelve un dict con bw, bf (efectivo), hf, h, cc, d1, d2, util y nMax por capa."""
    forma = d.get('forma')
    exige(forma in ('rectangular', 'T', 'L', 'aislada'), 'forma desconocida')
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    rec, est, db = d.get('recubrimiento', 40), d.get('estribo', 10), d.get('diametro', 16)
    sep = d.get('separacionCapas', LIBRE_MIN)
    h = d['h']
    exige(all(isinstance(v, (int, float)) and v > 0 for v in (h, rec, est, db, sep)), 'datos positivos')
    exige(FC_MIN <= fc <= 70 and 280 <= fy <= 550 and 10 <= db <= 32, 'material fuera de rango')
    exige(sep >= LIBRE_MIN, 'la separación entre capas no puede ser menor que 25 mm')
    if forma == 'rectangular':
        bw = d['b']
        exige(bw > 0, 'b positivo')
        bf, hf = bw, h
    else:
        bw, hf = d['bw'], d['hf']
        exige(bw > 0 and hf > 0 and h > hf, 'bw y hf positivos; h mayor que hf')
        if forma == 'aislada':
            exige(d['bf'] >= bw, 'bf no puede ser menor que bw')
            exige(hf >= bw / 2, 'viga T aislada: hf debe ser al menos bw/2 (C.8.12.4)')
            bf = min(d['bf'], 4 * bw)
        else:
            luz, libre = d['L'] * 1000, d['alaLibre']
            exige(luz > 0 and libre >= 0, 'luz positiva y ala libre no negativa')
            if forma == 'T':                                   # C.8.12.2
                bf = min(luz / 4, bw + 2 * min(8 * hf, libre / 2))
            else:                                              # C.8.12.3
                bf = bw + min(luz / 12, 6 * hf, libre / 2)
            bf = max(bf, bw)
    cc = rec + est
    d1 = h - cc - db / 2
    d2 = d1 - db - sep
    util = bw - 2 * cc - db
    exige(d1 > 0 and util > 0, 'la sección no alcanza para el recubrimiento y las barras')
    nmax = int(math.floor(util / (db + max(db, LIBRE_MIN)) + 1e-9)) + 1
    return dict(forma=forma, bw=bw, bf=bf, hf=hf, h=h, fc=fc, fy=fy, cc=cc, db=db, d1=d1, d2=d2, util=util, nmax=nmax)


def reparto(n, nmax):
    """Regla de llenado: primero la capa inferior hasta nMax; el resto, a la segunda capa."""
    n1 = min(n, nmax)
    return [n1, n - n1]


def as_requerido(s, dd, Mu):
    """Acero para φMn = Mu con φ = 0,90. None si la sección no alcanza."""
    fc, fy, bf, bw, hf = s['fc'], s['fy'], s['bf'], s['bw'], s['hf']
    mn = Mu * 1e6 / 0.9
    k = fy / (1.7 * fc * bf)
    disc = dd ** 2 - 4 * k * mn / fy
    if disc >= 0:
        as0 = (dd - math.sqrt(disc)) / (2 * k)
        if as0 * fy / (0.85 * fc * bf) <= hf + 1e-9:
            return as0
    cf = 0.85 * fc * (bf - bw) * hf
    mw = mn - cf * (dd - hf / 2)
    disc = dd ** 2 - 2 * mw / (0.85 * fc * bw)
    if disc < 0:
        return None
    a = dd - math.sqrt(disc)
    return (cf + 0.85 * fc * bw * a) / fy


def flexion_arreglo(s, barras, Mu):
    """Verifica un arreglo [n1, n2] dado."""
    n1, n2 = barras
    fc, fy, bf, bw, hf, db = s['fc'], s['fy'], s['bf'], s['bw'], s['hf'], s['db']
    exige(n1 == int(n1) and n2 == int(n2) and n1 >= 2 and 0 <= n2 <= n1, 'arreglo de barras inválido')
    exige(n2 == 0 or s['d2'] > 0, 'la segunda capa no cabe en la altura')
    ab = area(db)
    As = (n1 + n2) * ab
    dd = (n1 * s['d1'] + n2 * s['d2']) / (n1 + n2)
    T = As * fy
    a = T / (0.85 * fc * bf)
    en_ala = a <= hf + 1e-9
    if en_ala:
        Mn = T * (dd - a / 2)
    else:
        cf = 0.85 * fc * (bf - bw) * hf
        a = (T - cf) / (0.85 * fc * bw)
        Mn = cf * (dd - hf / 2) + (T - cf) * (dd - a / 2)
    Mn /= 1e6
    c = a / beta1(fc)
    et = 0.003 * (s['d1'] - c) / c
    f = phi_de(et, fy)
    amin = max(0.25 * math.sqrt(fc), 1.4) * bw * dd / fy
    req = as_requerido(s, dd, Mu)
    piso = amin if req is None else min(amin, 4 * req / 3)
    sepb = s['util'] / (n1 - 1)
    fs = 2 * fy / 3
    smax = min(380 * 280 / fs - 2.5 * s['cc'], 300 * 280 / fs)
    r = dict(bf=bf, d=dd, dt=s['d1'], nMaxCapa=s['nmax'], AsMin=amin, AsReq=req, barras=[int(n1), int(n2)],
             AsProvisto=As, a=a, c=c, et=et, phi=f, Mn=Mn, phiMn=f * Mn, enAla=en_ala,
             separacion=sepb, sMaxFisuracion=smax,
             cumpleResistencia=f * Mn >= Mu, cumpleDuctilidad=et >= 0.004, cumpleMinimo=As >= piso - 1e-6,
             cumpleFisuracion=sepb <= smax, cumpleCabida=n1 <= s['nmax'])
    r['cumple'] = all(r[k] for k in ('cumpleResistencia', 'cumpleDuctilidad', 'cumpleMinimo', 'cumpleFisuracion',
                                     'cumpleCabida'))
    return r


def flexion_diseno(s, Mu, desde=2):
    """Menor número total de barras (regla de llenado) que da resistencia, acero mínimo y separación por
    fisuración. None si no hay. `desde` permite seguir buscando con más barras."""
    for n in range(desde, 2 * s['nmax'] + 1):
        b = reparto(n, s['nmax'])
        if b[1] > 0 and s['d2'] <= 0:
            break
        r = flexion_arreglo(s, b, Mu)
        if r['cumpleResistencia'] and r['cumpleMinimo'] and r['cumpleFisuracion']:
            return r
    return None


def flexionT(d):
    s = seccion(d)
    Mu = d['Mu']
    exige(isinstance(Mu, (int, float)) and Mu > 0, 'Mu positivo')
    if 'barras' in d:
        return flexion_arreglo(s, d['barras'], Mu)
    r = flexion_diseno(s, Mu)
    if r is None:
        return dict(bf=s['bf'], nMaxCapa=s['nmax'], barras=None, cumple=False)
    return r


# ---------------------------------------------------------------- flecha con sección T
def bruta(s):
    bw, bf, hf, h = s['bw'], s['bf'], s['hf'], s['h']
    if s['forma'] == 'rectangular':
        return bw * h ** 3 / 12, h / 2
    A = bw * h + (bf - bw) * hf
    y = (bw * h ** 2 / 2 + (bf - bw) * hf ** 2 / 2) / A
    Ig = bw * h ** 3 / 12 + bw * h * (h / 2 - y) ** 2 + (bf - bw) * hf ** 3 / 12 + (bf - bw) * hf * (y - hf / 2) ** 2
    return Ig, h - y


def agrietada(s, dd, As, n):
    bw, bf, hf = s['bw'], s['bf'], s['hf']
    nA = n * As
    x = (-nA + math.sqrt(nA ** 2 + 2 * bf * nA * dd)) / bf
    if x <= hf or bf == bw:
        return x, bf * x ** 3 / 3 + nA * (dd - x) ** 2
    # eje neutro en el alma: (bf−bw)·hf·(x − hf/2) + bw·x²/2 = nA·(d − x)
    A, B, C = bw / 2, (bf - bw) * hf + nA, -((bf - bw) * hf ** 2 / 2 + nA * dd)
    x = (-B + math.sqrt(B ** 2 - 4 * A * C)) / (2 * A)
    return x, bf * x ** 3 / 3 - (bf - bw) * (x - hf) ** 3 / 3 + nA * (dd - x) ** 2


def flecha_seccion(s, barras, L, apoyo, wD, wL, frac, xi, divV, divT):
    fc, fy = s['fc'], s['fy']
    n1, n2 = barras
    As = (n1 + n2) * area(s['db'])
    dd = (n1 * s['d1'] + n2 * s['d2']) / (n1 + n2)
    Ec = 4700 * math.sqrt(fc)
    n = ES / Ec
    Ig, yt = bruta(s)
    Mcr = 0.62 * math.sqrt(fc) * Ig / yt / 1e6
    x, Icr = agrietada(s, dd, As, n)
    luz = L * 1000
    km, kd, div = (1 / 8, 5 / 384, 16) if apoyo == 'simple' else (1 / 2, 1 / 8, 8)

    def resp(w):
        Ma = km * w * L ** 2
        k = 1.0 if Ma <= Mcr else (Mcr / Ma) ** 3
        Ie = min(Ig, k * Ig + (1 - k) * Icr)
        return Ma, Ie, kd * w * luz ** 4 / (Ec * Ie)

    MaD, IeD, fD = resp(wD)
    MaDL, IeDL, fDL = resp(wD + wL)
    _, IeS, fS = resp(wD + frac * wL)
    fV = fDL - fD
    fDif = xi * fS
    fT = fDif + fV
    limV, limT = luz / divV, luz / divT
    return dict(d=dd, Ec=Ec, n=n, Ig=Ig, yt=yt, Mcr=Mcr, x=x, Icr=Icr, MaD=MaD, MaDL=MaDL, IeD=IeD, IeDL=IeDL, IeS=IeS,
                flechaD=fD, flechaDL=fDL, flechaViva=fV, lambda_=xi, flechaDiferida=fDif, flechaTotal=fT,
                limiteViva=limV, limiteTotal=limT, hMinimo=luz / div * (0.4 + fy / 700),
                cumpleViva=fV <= limV, cumpleTotal=fT <= limT, cumple=fV <= limV and fT <= limT)


def flechaT(d):
    s = seccion(d)
    L, apoyo = d['L'], d.get('apoyo', 'simple')
    wD, wL = d['wD'], d.get('wL', 0)
    frac, xi = d.get('fraccionSostenida', 0), d.get('xi', 2)
    divV, divT = d.get('limiteViva', 360), d.get('limiteTotal', 240)
    exige(apoyo in ('simple', 'voladizo'), 'apoyo desconocido')
    exige(apoyo == 'simple' or s['forma'] == 'rectangular', 'el voladizo sólo admite sección rectangular')
    exige(L > 0 and wD > 0 and wL >= 0 and 0 <= frac <= 1 and 1 <= xi <= 2 and divV > 0 and divT > 0, 'datos de carga')
    b = d['barras']
    exige(len(b) == 2 and b[0] >= 2 and 0 <= b[1] <= b[0] and (b[1] == 0 or s['d2'] > 0), 'arreglo de barras inválido')
    return flecha_seccion(s, b, L, apoyo, wD, wL, frac, xi, divV, divT)


# ---------------------------------------------------------------- alternativas
def datos_seccion(base, sec, fc, h, db):
    d = dict(sec)
    d.update(h=h, fc=fc, fy=base.get('fy', 420), recubrimiento=base.get('recubrimiento', 40),
             estribo=base.get('estribo', 10), diametro=db, separacionCapas=base.get('separacionCapas', LIBRE_MIN))
    if sec['forma'] in ('T', 'L'):
        d['L'] = base['L']
    return d


def solucion(base, sec, fc, h, db):
    """Solución definida para (h, diámetro): el menor número de barras (regla de llenado) con el que cumplen
    flexión, cortante máximo y flecha. None si ninguno cumple."""
    try:
        s = seccion(datos_seccion(base, sec, fc, h, db))
    except Invalido:
        return None
    L, apoyo = base['L'], base['apoyo']
    pp = base['pesoUnitario'] * s['bw'] * h / 1e6
    wDt = base['wD'] + pp
    wu = max(1.4 * wDt, 1.2 * wDt + 1.6 * base['wL'])
    Mu = wu * L ** 2 / (8 if apoyo == 'simple' else 2)
    Vu = wu * L / (2 if apoyo == 'simple' else 1)
    rf = min(math.sqrt(fc), 8.3)
    desde = 2
    while True:
        fx = flexion_diseno(s, Mu, desde)
        if fx is None:
            return None
        desde = sum(fx['barras']) + 1
        if not fx['cumple']:
            continue
        Vc = 0.17 * rf * s['bw'] * fx['d'] / 1000
        if max(0.0, Vu / 0.75 - Vc) > 0.66 * rf * s['bw'] * fx['d'] / 1000:
            continue
        fl = flecha_seccion(s, fx['barras'], L, apoyo, wDt, base['wL'], base.get('fraccionSostenida', 0),
                            base.get('xi', 2), base.get('limiteViva', 360), base.get('limiteTotal', 240))
        if fl['cumple']:
            break
    return dict(bw=s['bw'], bf=s['bf'], h=h, pesoPropio=pp, wu=wu, Mu=Mu, Vu=Vu, diametro=db, barras=fx['barras'],
                AsProvisto=fx['AsProvisto'], phiMn=fx['phiMn'], et=fx['et'], flechaViva=fl['flechaViva'],
                flechaTotal=fl['flechaTotal'], limiteViva=fl['limiteViva'], limiteTotal=fl['limiteTotal'],
                volumen=s['bw'] * h / 1e6, acero=fx['AsProvisto'] * 7850 / 1e6)


def alturas(base, sec):
    luz = base['L'] * 1000
    paso = base.get('pasoAltura', 50)
    hmin = luz / (16 if base['apoyo'] == 'simple' else 8) * (0.4 + base.get('fy', 420) / 700)
    h = math.ceil(hmin / paso - 1e-9) * paso
    while sec['forma'] != 'rectangular' and h <= sec['hf']:
        h += paso
    out = []
    while h <= base['alturaMaxima'] + 1e-9:
        out.append(h)
        h += paso
    return out


def alternativas(d):
    exige(d.get('apoyo') in ('simple', 'voladizo'), 'apoyo desconocido')
    exige(0 < d['L'] <= 15, 'la luz debe ser positiva y no mayor que 15 m')
    exige(d['wD'] > 0 and d['wL'] >= 0 and d['pesoUnitario'] > 0 and d['alturaMaxima'] > 0, 'cargas y altura máxima')
    exige(d.get('pasoAltura', 50) > 0, 'paso de altura positivo')
    exige(len(d['hormigones']) > 0 and len(d['secciones']) > 0 and len(d['diametros']) > 0, 'listas no vacías')
    for sec in d['secciones']:
        exige(sec.get('forma') in ('rectangular', 'T', 'L', 'aislada'), 'forma desconocida')
        exige(d['apoyo'] == 'simple' or sec['forma'] == 'rectangular', 'el voladizo sólo admite sección rectangular')
    filas = []
    for hg in d['hormigones']:
        for i, sec in enumerate(d['secciones']):
            fila = dict(hormigon=hg['nombre'], fc=hg['fc'], seccion=i, forma=sec['forma'])
            if hg['fc'] < FC_MIN:
                fila['estado'] = 'no admisible'
            else:
                hallada = None
                for h in alturas(d, sec):
                    for db in d['diametros']:
                        hallada = solucion(d, sec, hg['fc'], h, db)
                        if hallada:
                            break
                    if hallada:
                        break
                if hallada:
                    fila.update(hallada, estado='cumple')
                else:
                    fila['estado'] = 'sin solución'
            filas.append(fila)
    return dict(filas=filas)


CALC = {'flexionT': flexionT, 'flechaT': flechaT, 'alternativas': alternativas}


def referencia(caso):
    try:
        return CALC[caso['tipo']](caso['datos'])
    except (Invalido, KeyError, TypeError):
        return None


# ---------------------------------------------------------------- casos
T8 = dict(forma='T', bw=300, h=600, hf=100, L=8, alaLibre=2700, fc=21, fy=420, recubrimiento=40, estribo=10, diametro=25)
AISL = dict(forma='aislada', bw=300, h=600, hf=150, bf=600, fc=21, fy=420, recubrimiento=40, estribo=10, diametro=32)
RECT = dict(forma='rectangular', b=400, h=900, fc=25, fy=420, recubrimiento=40, estribo=10, diametro=25)
ALT = dict(L=12, apoyo='simple', wD=18, wL=12, pesoUnitario=24, fy=420, recubrimiento=40, estribo=10,
           diametros=[20, 25, 32], pasoAltura=50, alturaMaxima=1500, fraccionSostenida=0.3, xi=2,
           limiteViva=360, limiteTotal=240, separacionCapas=25,
           hormigones=[dict(nombre='H-10', fc=10), dict(nombre='H-15', fc=15), dict(nombre='H-21', fc=21),
                       dict(nombre='H-25', fc=25), dict(nombre='H-30', fc=30), dict(nombre='H-35', fc=35)],
           secciones=[dict(forma='rectangular', b=300), dict(forma='rectangular', b=400),
                      dict(forma='T', bw=300, hf=120, alaLibre=3000), dict(forma='L', bw=300, hf=120, alaLibre=3000),
                      dict(forma='aislada', bw=350, hf=180, bf=900)])


def casos():
    c = []

    def add(i, tipo, base, **k):
        d = dict(base)
        d.update(k)
        for q in [q for q, v in d.items() if v is None]:
            del d[q]
        c.append(dict(id=i, tipo=tipo, datos=d))

    add('t-ala', 'flexionT', T8, Mu=400)
    add('t-ala-dado', 'flexionT', T8, Mu=400, barras=[4, 0])
    add('t-dos-capas', 'flexionT', T8, Mu=650)
    add('t-insuficiente', 'flexionT', T8, Mu=5000)
    add('aislada-alma', 'flexionT', AISL, Mu=600, barras=[3, 3])
    add('aislada-diseno', 'flexionT', AISL, Mu=450)
    add('l-borde', 'flexionT', T8, forma='L', Mu=300)
    add('rect-dos-capas', 'flexionT', RECT, Mu=1100)
    add('rect-minimo', 'flexionT', RECT, Mu=40)
    add('rect-sep-capas', 'flexionT', RECT, Mu=1100, separacionCapas=40)
    add('mal-fc', 'flexionT', T8, Mu=300, fc=15)
    add('mal-aislada', 'flexionT', AISL, Mu=300, hf=100)
    add('mal-h', 'flexionT', T8, Mu=300, hf=600)
    add('mal-forma', 'flexionT', T8, Mu=300, forma='cajon')
    add('mal-arreglo', 'flexionT', T8, Mu=300, barras=[2, 3])
    add('mal-sep', 'flexionT', RECT, Mu=300, separacionCapas=10)
    add('fl-t', 'flechaT', T8, barras=[4, 2], wD=25, wL=15, fraccionSostenida=0.3)
    add('fl-t-sin-fisurar', 'flechaT', T8, barras=[4, 0], wD=3, wL=1)
    add('fl-aislada', 'flechaT', AISL, L=7, barras=[3, 3], wD=30, wL=20, xi=1.4)
    add('fl-rect-15', 'flechaT', RECT, L=15, barras=[5, 3], wD=20, wL=10, fraccionSostenida=0.25)
    add('fl-voladizo', 'flechaT', RECT, L=3.5, apoyo='voladizo', barras=[5, 0], wD=20, wL=10, limiteTotal=180)
    add('fl-mal-voladizo', 'flechaT', T8, apoyo='voladizo', barras=[4, 0], wD=20, wL=10)
    add('fl-mal-barras', 'flechaT', T8, barras=[1, 0], wD=20, wL=10)
    add('alt-12', 'alternativas', ALT)
    add('alt-15', 'alternativas', ALT, L=15, wD=25, wL=15)
    add('alt-6', 'alternativas', ALT, L=6, wD=10, wL=5, diametros=[16, 20])
    add('alt-voladizo', 'alternativas', ALT, L=4, apoyo='voladizo',
        secciones=[dict(forma='rectangular', b=300), dict(forma='rectangular', b=500)])
    add('alt-sin-solucion', 'alternativas', ALT, L=15, wD=60, wL=40, alturaMaxima=1000)
    add('alt-mal-luz', 'alternativas', ALT, L=16)
    add('alt-mal-voladizo', 'alternativas', ALT, apoyo='voladizo')
    rnd = random.Random(111)
    for i in range(60):
        forma = rnd.choice(['rectangular', 'T', 'L', 'aislada'])
        bw = rnd.choice([250, 300, 350, 400, 500])
        h = rnd.choice([500, 600, 700, 800, 900, 1000, 1200])
        d = dict(forma=forma, h=h, fc=rnd.choice([21, 25, 28, 30, 35]), fy=420, recubrimiento=40,
                 estribo=rnd.choice([10, 12]), diametro=rnd.choice([16, 20, 25, 32]),
                 separacionCapas=rnd.choice([25, 30]))
        if forma == 'rectangular':
            d['b'] = bw
        else:
            d.update(bw=bw, hf=rnd.choice([100, 120, 150, 200]))
            if forma == 'aislada':
                d.update(hf=max(d['hf'], bw / 2), bf=rnd.choice([2, 3, 5]) * bw)
            else:
                d.update(alaLibre=rnd.choice([1500, 2500, 4000]))
        L = rnd.choice([6, 8, 10, 12, 15])
        if forma in ('T', 'L') or i % 2:
            d['L'] = L
        if i % 2 == 0:
            d.pop('L', None) if forma in ('rectangular', 'aislada') else None
            add('az-fx-%02d' % i, 'flexionT', d, Mu=rnd.choice([150, 300, 600, 900, 1500, 2500]))
        else:
            s = seccion(d)
            n = rnd.randint(2, 2 * s['nmax'])
            add('az-fl-%02d' % i, 'flechaT', d, barras=reparto(n, s['nmax']), wD=rnd.choice([10, 20, 35, 50]),
                wL=rnd.choice([0, 8, 15, 30]), fraccionSostenida=rnd.choice([0, 0.25, 0.5]), xi=rnd.choice([1.4, 2]))
    return c


def autoprueba():
    """Números hechos a mano (ver tarea 111) para detectar errores del propio validador."""
    def igual(nombre, v, esp, rel=0.003):
        if not cerca(v, esp, rel):
            falla('autoprueba %s: %.6g, esperado %.6g' % (nombre, v, esp))

    s = seccion(T8)
    igual('bf T', s['bf'], 1900)                      # min(8000/4, 300 + 2·min(800, 1350))
    igual('d1 T', s['d1'], 537.5)
    igual('nMax T', s['nmax'], 4)                     # util 175; 175/50 = 3,5 → 3 + 1
    r = flexion_arreglo(s, [4, 0], 400)
    igual('a T', r['a'], 24.32)
    igual('Mn T', r['Mn'], 433.2)
    s = seccion(dict(T8, forma='L'))
    igual('bf L', s['bf'], 900)                       # 300 + min(8000/12, 600, 1350)
    s = seccion(AISL)
    igual('nMax aislada', s['nmax'], 3)               # util 168; 168/64 = 2,6 → 2 + 1
    r = flexion_arreglo(s, [3, 3], 600)
    igual('d aislada', r['d'], 505.5)
    igual('a aislada', r['a'], 228.5)
    igual('Mn aislada', r['Mn'], 824.5)
    igual('et aislada', r['et'], 0.00296, 0.01)
    if r['enAla'] or r['cumpleDuctilidad']:
        falla('autoprueba aislada: debía caer en el alma y no cumplir ductilidad')
    Ig, yt = bruta(seccion(dict(forma='aislada', bw=200, h=500, hf=100, bf=600, diametro=16)))
    igual('Ig T', Ig, 3.2595e9)                       # A = 140000; ȳ = 192,86; Ig = 2,0833e9 + 3,265e8 + 3,33e7 + 8,163e8
    igual('yt T', yt, 307.14)
    x, Icr = agrietada(dict(bw=200, bf=600, hf=100), 450, 2000, 8)
    igual('x alma', x, 132.8)                         # 100·x² + 56000·x − 9,2e6 = 0
    igual('Icr alma', Icr, 2.0736e9)                # 4,684e8 − 4,7e6 + 1,6099e9


# ---------------------------------------------------------------- comparación
def comparar(caso, app, ref):
    i = caso['id']
    if ref is None:
        if app.get('ok') is not False or not app.get('errores'):
            falla('%s: el caso es inválido y la app no lo rechazó con mensaje' % i)
        return
    if app.get('ok') is not True or not isinstance(app.get('resultado'), dict):
        falla('%s: la app rechazó un caso válido: %s' % (i, app.get('errores')))
        return
    res = app['resultado']
    if caso['tipo'] == 'alternativas':
        fa = res.get('filas')
        if not isinstance(fa, list) or len(fa) != len(ref['filas']):
            falla('%s: se esperaban %d filas' % (i, len(ref['filas'])))
            return
        for k, (a, r) in enumerate(zip(fa, ref['filas'])):
            cmp_dict('%s fila %d (%s, sección %d)' % (i, k, r['hormigon'], r['seccion']), a, r)
            if r['estado'] != 'cumple' and any(q in a and a[q] is not None for q in ('h', 'barras', 'phiMn')):
                falla('%s fila %d: una fila sin solución no debe traer dimensiones ni armado' % (i, k))
        return
    cmp_dict(i, res, ref)


def cmp_dict(etq, a, r):
    for k, v in r.items():
        ka = 'lambda' if k == 'lambda_' else k
        w = a.get(ka)
        if v is None:
            if w is not None:
                falla('%s: %s debía ser nulo y es %r' % (etq, ka, w))
        elif isinstance(v, bool) or isinstance(v, str):
            if w != v:
                falla('%s: %s = %r, esperado %r' % (etq, ka, w, v))
        elif isinstance(v, list):
            if not isinstance(w, list) or [int(q) for q in w] != v:
                falla('%s: %s = %r, esperado %r' % (etq, ka, w, v))
        elif not cerca(w, v, 0.005, 1e-4 if ka == 'et' else 0.01):
            falla('%s: %s = %r, esperado %.6g' % (etq, ka, w, v))


def main():
    autoprueba()
    cs = casos()
    refs = [referencia(c) for c in cs]
    validos = sum(r is not None for r in refs)
    print('%d casos (%d válidos, %d inválidos)' % (len(cs), validos, len(cs) - validos))
    alt = [r for c, r in zip(cs, refs) if r and c['tipo'] == 'alternativas']
    est = [f['estado'] for r in alt for f in r['filas']]
    print('alternativas: %d filas; cumple %d, no admisible %d, sin solución %d'
          % (len(est), est.count('cumple'), est.count('no admisible'), est.count('sin solución')))
    if '--solo-referencia' in sys.argv:
        print('%d fallas' % len(fallas))
        return 1 if fallas else 0
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(cs, f)
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_viga.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_viga.js no terminó bien: %s' % (p.stderr or p.stdout)[-400:])
            print('%d fallas' % len(fallas))
            return 1
        with open(sal, encoding='utf-8') as f:
            out = json.load(f)
    por_id = {o.get('id'): o for o in out if isinstance(o, dict)}
    for c, r in zip(cs, refs):
        if c['id'] not in por_id:
            falla('%s: falta en la salida' % c['id'])
        else:
            comparar(c, por_id[c['id']], r)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
