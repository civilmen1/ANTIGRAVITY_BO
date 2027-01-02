#!/usr/bin/env python3
"""Validador independiente de FRAVA Pavimento versión 2 (tarea 121): análisis de la losa rígida, juntas, pasadores
y barras de amarre. Lo escribe Claude; Codex no lo modifica.

Fuente: `codex/fuentes/v2-pavimento.md` (MAR = «Métodos de análisis Rígidos», láminas de curso; páginas del PDF).
  e.1 radio de rigidez relativa (MAR pp. 13–15, 21).      e.2 alabeo de Bradbury (MAR pp. 19–27).
  e.3 esquina, Westergaard 1926 e Ioannides 1985 (p. 44). e.4 interior, Westergaard 1926 y 1939 (p. 46).
  e.5 borde, Westergaard corregido por Ioannides (p. 48). e.8 fatiga PCA (p. 55).
  a.1 longitud de losa: L/l < 5 y 4.5 m (p. 39).          a.2 abertura ΔL = c·L·(αt·ΔT + ε) (p. 38); 1 mm (p. 37).
  a.4 fricción σ = (L/2)·γc·f (p. 29).                     b.1 tabla PCA 1975 de pasadores (p. 66).
  b.3 esfuerzo portante de Friberg, σb = Kc·y0, y admisible ACI fb = (4 − d)/3·f'c con d en pulgadas (p. 62).
  b.4 acción de grupo: 50 % de la carga y reparto lineal hasta 1.8·l (p. 64).
  c.1 Ar = h·W·γc·f/fr (pp. 32–33). c.2 adherencia u ≤ 2.4 MPa (p. 34). c.3 tabla FHWA y máximo 1.20 m (p. 35).

Unidades: m, kN, kPa para esfuerzos de losa, MPa para materiales, mm para deflexiones y aberturas.
Uso: python3 tools/validar_pavimento_v2.py [--solo-referencia]   → termina con «N fallas».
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


class Invalido(ValueError):
    pass


def exige(cond, msg):
    if not cond:
        raise Invalido(msg)


def cerca(a, b, rel=0.003, abs_=1e-6):
    return isinstance(a, (int, float)) and not isinstance(a, bool) and abs(a - b) <= max(abs_, rel * abs(b))


def losa_base(d):
    h, E, nu, k = d['h'], d.get('E', 28), d.get('nu', 0.15), d['k']
    exige(0.10 <= h <= 0.45, 'espesor fuera de rango')
    exige(10 <= E <= 50 and 0 < nu < 0.5 and 5 <= k <= 300, 'material o soporte fuera de rango')
    Ek, kk = E * 1e6, k * 1e3                                              # kPa y kN/m³
    return h, Ek, nu, kk, (Ek * h ** 3 / (12 * (1 - nu ** 2) * kk)) ** 0.25


def bradbury(L, l):
    lam = L / (l * math.sqrt(8))
    return 1 - 2 * math.cos(lam) * math.cosh(lam) * (math.tan(lam) + math.tanh(lam)) / (math.sin(2 * lam) + math.sinh(2 * lam))


def fatiga_pca(SR):
    if SR <= 0.45:
        return None
    if SR < 0.55:
        return (4.2577 / (SR - 0.4325)) ** 3.268
    return 10 ** (11.737 - 12.077 * SR)


def losa(d):
    h, E, nu, k, l = losa_base(d)
    P, a = d['P'], d['a']
    exige(P > 0 and 0.03 <= a <= 0.40, 'carga o radio fuera de rango')
    r = {'l': l}
    x = a * math.sqrt(2) / l
    c = 1.772 * a
    exige(x < 1 and c < l, 'el área de carga es demasiado grande para la losa')
    r['esquina'] = {'sigma': 3 * P / h ** 2 * (1 - x ** 0.6), 'delta': P / (k * l ** 2) * (1.1 - 0.88 * x) * 1000,
                    'sigmaIoannides': 3 * P / h ** 2 * (1 - (c / l) ** 0.72),
                    'deltaIoannides': P / (k * l ** 2) * (1.205 - 0.69 * c / l) * 1000}
    b = a if a >= 1.724 * h else math.sqrt(1.6 * a ** 2 + h ** 2) - 0.675 * h
    r['interior'] = {'b': b, 'sigma': 3 * (1 + nu) * P / (2 * math.pi * h ** 2) * (math.log(l / b) + 0.6159),
                     'delta': P / (8 * k * l ** 2) * (1 + (math.log(a / (2 * l)) - 0.673) * (a / l) ** 2 / (2 * math.pi)) * 1000}
    f = 3 * (1 + nu) * P / (math.pi * (3 + nu) * h ** 2)
    ln = math.log(E * h ** 3 / (100 * k * a ** 4))
    g = math.sqrt(2 + 1.2 * nu) * P / math.sqrt(E * h ** 3 * k) * 1000
    r['borde'] = {'sigma': f * (ln + 1.84 - 4 * nu / 3 + (1 - nu) / 2 + 1.18 * (1 + 2 * nu) * a / l),
                  'delta': g * (1 - (0.76 + 0.4 * nu) * a / l),
                  'sigmaSemicirculo': f * (ln + 3.84 - 4 * nu / 3 + (1 + 2 * nu) * a / (2 * l)),
                  'deltaSemicirculo': g * (1 - (0.323 + 0.17 * nu) * a / l)}
    if 'L' in d or 'dTsuperior' in d:
        L, W, at = d['L'], d['W'], d.get('alphaT', 10.8)
        dTa = (d['dTsuperior'] - d['dTinferior']) / 2
        exige(L > 0 and W > 0 and 5 <= at <= 14 and abs(dTa) <= 20, 'datos de alabeo fuera de rango')
        Cx, Cy = bradbury(L, l), bradbury(W, l)
        s0 = E * at * 1e-6 * dTa / (1 - nu ** 2)
        r['alabeo'] = {'dTa': dTa, 'Cx': Cx, 'Cy': Cy, 'sigmaXInterior': s0 * (Cx + nu * Cy),
                       'sigmaYInterior': s0 * (Cy + nu * Cx), 'sigmaXBorde': s0 * Cx, 'sigmaYBorde': s0 * Cy}
    if 'Sc' in d:
        Sc = d['Sc']
        exige(2 <= Sc <= 7, 'módulo de rotura fuera de rango')
        SR = r['borde']['sigma'] / (Sc * 1000)
        r['fatiga'] = {'SR': SR, 'repeticiones': fatiga_pca(SR), 'ilimitada': SR <= 0.45}
    return r


C_BASE = {'granular': 0.80, 'estabilizada': 0.65}


def juntas(d):
    h, E, nu, k, l = losa_base(d)
    L = d['L']
    exige(1.5 <= L <= 9, 'longitud de losa fuera de rango')
    base = d.get('base', 'granular')
    exige(base in C_BASE, 'tipo de base no válido')
    at, dT, eps = d.get('alphaT', 10.8), d['dT'], d.get('epsilon', 0.00045)
    gc, f = d.get('gammaC', 22.5), d.get('f', 1.5)
    exige(5 <= at <= 14 and 0 <= dT <= 60 and 0.0001 <= eps <= 0.001 and 20 <= gc <= 26 and 0.5 <= f <= 3,
          'dato fuera de rango')
    un = C_BASE[base] * (at * 1e-6 * dT + eps)
    Lmax = min(5 * l, 4.5)
    r = {'l': l, 'relacion': L / l, 'longitudMaxima': Lmax, 'cumpleLongitud': L <= Lmax + 1e-12, 'c': C_BASE[base],
         'abertura': un * L * 1000, 'longitudPorAbertura': 0.001 / un, 'friccion': L / 2 * gc * f}
    r['trabazon'] = r['abertura'] <= 1.0 + 1e-12
    return r


# espesor máximo de la fila (m), diámetro (mm), longitud (m): tabla PCA 1975, MAR p. 66
PASADORES = [(0.13, 15.9, 0.31), (0.15, 19.1, 0.36), (0.18, 22.2, 0.36), (0.20, 25.4, 0.36), (0.23, 28.6, 0.41),
             (0.25, 31.8, 0.46), (0.28, 34.9, 0.46), (0.31, 38.1, 0.51)]


def pasadores(d):
    h, E, nu, k, l = losa_base(d)
    exige(0.13 - 1e-9 <= h <= 0.31 + 1e-9, 'la tabla de pasadores cubre losas de 13 a 31 cm')
    fila = next(f for f in PASADORES if h <= f[0] + 1e-9)
    dia = d.get('diametro', fila[1])
    s, W, P = d.get('separacion', 0.30), d.get('ancho', 3.6), d['P']
    Kc, z, Ed, fc = d.get('Kc', 409), d.get('abertura', 2.5), d.get('Ed', 200000), d.get('fc', 28)
    pos = d.get('posicion', 'borde')
    exige(pos in ('borde', 'interior'), 'posición no válida')
    exige(10 <= dia <= 45 and 0.2 <= s <= 0.6 and 2.5 <= W <= 8 and P > 0, 'dato fuera de rango')
    exige(81.5 <= Kc <= 409 and 0 <= z <= 25 and 17 <= fc <= 60, 'dato fuera de rango')
    n = int(round(W / s))
    xs = [s / 2 + i * s for i in range(n)]
    x0 = xs[0] if pos == 'borde' else xs[n // 2]
    alcance = 1.8 * l
    factores = [max(0.0, 1 - abs(x - x0) / alcance) for x in xs]
    Pt = 0.5 * P / sum(factores)
    dm, zm = dia / 1000, z / 1000
    EI = Ed * 1e3 * math.pi * dm ** 4 / 64                                  # kN·m²
    beta = (Kc * 1e6 * dm / (4 * EI)) ** 0.25
    y0 = Pt * (2 + beta * zm) / (4 * beta ** 3 * EI)
    sb = Kc * 1e6 * y0 / 1000                                               # MPa
    fb = (4 - dia / 25.4) / 3 * fc
    return {'l': l, 'diametroTabla': fila[1], 'longitudTabla': fila[2], 'pasadores': n, 'alcance': alcance,
            'sumaFactores': sum(factores), 'Pt': Pt, 'beta': beta, 'y0': y0 * 1000, 'esfuerzo': sb, 'admisible': fb,
            'cumple': sb <= fb}


FHWA = {(276, 12.7): 0.61, (276, 15.9): 0.76, (414, 12.7): 0.81, (414, 15.9): 1.02}


def amarre(d):
    h, W, dia, fy = d['h'], d['W'], d.get('diametro', 12.7), d.get('fy', 414)
    gc, f, kf, umax = d.get('gammaC', 22.5), d.get('f', 1.5), d.get('factorFr', 0.75), 2400.0
    exige(0.10 <= h <= 0.45 and 1 <= W <= 12 and 8 <= dia <= 25 and 200 <= fy <= 550, 'dato fuera de rango')
    exige(0.67 - 1e-9 <= kf <= 0.75 + 1e-9 and 20 <= gc <= 26 and 0.5 <= f <= 3, 'dato fuera de rango')
    T = h * W * gc * f                                                      # kN por metro de junta
    Ar = T / (kf * fy * 1000) * 1e6                                         # mm²/m
    Ab = math.pi * dia ** 2 / 4
    sc = Ab / Ar
    s = min(1.20, math.floor(sc / 0.05 + 1e-9) * 0.05)
    exige(s >= 0.20, 'la barra es demasiado delgada para esta losa')
    ta = 2 * T * s / (math.pi * dia / 1000 * umax)
    tf = FHWA.get((round(fy), round(dia, 1)))
    t = max(math.ceil(ta / 0.05 - 1e-9) * 0.05, tf or 0)
    return {'traccion': T, 'Ar': Ar, 'separacionCalculada': sc, 'separacion': s, 'longitudAdherencia': ta,
            'longitudFHWA': tf, 'longitud': t, 'adherencia': 2 * T * s / (math.pi * dia / 1000 * t)}


FUNCS = {'losa': losa, 'juntas': juntas, 'pasadores': pasadores, 'amarre': amarre}


def referencia(caso):
    try:
        return FUNCS[caso['tipo']](caso['datos'])
    except (Invalido, KeyError, TypeError, ZeroDivisionError, ValueError):
        return None


def casos():
    rnd = random.Random(121)
    cs = []

    def add(id_, tipo, base_, **k):
        cs.append({'id': id_, 'tipo': tipo, 'datos': dict(base_, **k)})
    lo = {'h': 0.25, 'E': 28, 'nu': 0.15, 'k': 27, 'P': 44.5, 'a': 0.15}
    al = {'h': 0.20, 'E': 27, 'nu': 0.15, 'k': 100, 'P': 40, 'a': 0.15, 'L': 4.5, 'W': 3.6, 'alphaT': 10.8,
          'dTsuperior': -10, 'dTinferior': -4}
    add('losa-mar', 'losa', lo)
    add('losa-alabeo', 'losa', al)
    add('losa-alabeo-dia', 'losa', al, dTsuperior=12, dTinferior=2)
    add('losa-fatiga', 'losa', lo, Sc=4.5)
    add('losa-fatiga-media', 'losa', lo, Sc=4.0)
    add('losa-fatiga-ilimitada', 'losa', lo, P=20, Sc=4.5)
    add('losa-radio-grande', 'losa', lo, a=0.40, h=0.20)
    add('losa-mal-radio', 'losa', lo, a=0.01)
    add('losa-mal-espesor', 'losa', lo, h=0.05)
    add('losa-mal-alabeo', 'losa', al, dTsuperior=60)
    ju = {'h': 0.20, 'E': 27, 'nu': 0.15, 'k': 100, 'L': 4.5, 'base': 'granular', 'alphaT': 9.5, 'dT': 30, 'epsilon': 0.0003}
    add('jun-base', 'juntas', ju)
    add('jun-corta', 'juntas', ju, L=2.1)
    add('jun-estabilizada', 'juntas', ju, base='estabilizada', L=3.0)
    add('jun-delgada', 'juntas', ju, h=0.13, k=150, L=3.5)
    add('jun-gruesa', 'juntas', ju, h=0.30, k=30, L=5.0)
    add('jun-mal-base', 'juntas', ju, base='asfalto')
    add('jun-mal-largo', 'juntas', ju, L=15)
    pa = {'h': 0.25, 'E': 28, 'nu': 0.15, 'k': 27, 'P': 40, 'fc': 28}
    add('pas-base', 'pasadores', pa)
    add('pas-interior', 'pasadores', pa, posicion='interior')
    add('pas-kc-bajo', 'pasadores', pa, Kc=81.5)
    add('pas-delgado', 'pasadores', pa, diametro=19.1, P=65)
    add('pas-15', 'pasadores', pa, h=0.15, k=80)
    add('pas-31', 'pasadores', pa, h=0.31)
    add('pas-mal-espesor', 'pasadores', pa, h=0.35)
    add('pas-mal-posicion', 'pasadores', pa, posicion='esquina')
    am = {'h': 0.25, 'W': 3.6, 'diametro': 12.7, 'fy': 414}
    add('ama-mar-4', 'amarre', am)
    add('ama-mar-5', 'amarre', am, diametro=15.9)
    add('ama-grado40', 'amarre', am, fy=276)
    add('ama-ancho', 'amarre', am, W=7.2)
    add('ama-fy420', 'amarre', am, diametro=12, fy=420, factorFr=0.67)
    add('ama-mal-barra', 'amarre', am, diametro=8, W=12, h=0.45)
    add('ama-mal-factor', 'amarre', am, factorFr=0.9)
    for i in range(25):
        add('losa-%02d' % i, 'losa', {'h': rnd.choice([0.15, 0.18, 0.20, 0.23, 0.25, 0.28, 0.30]), 'E': rnd.choice([24, 27, 28, 30]),
            'nu': 0.15, 'k': rnd.choice([20, 40, 60, 100, 150]), 'P': rnd.choice([20, 40, 44.5, 53.4, 65]),
            'a': rnd.choice([0.10, 0.12, 0.15, 0.18]), 'L': rnd.choice([3.0, 3.5, 4.0, 4.5]), 'W': rnd.choice([3.0, 3.5, 3.65]),
            'alphaT': rnd.choice([6.8, 8.6, 9.5, 10.8, 11.9]), 'dTsuperior': rnd.choice([-10, -6, 8, 14]),
            'dTinferior': rnd.choice([-4, 0, 2]), 'Sc': rnd.choice([3.8, 4.2, 4.5, 5.0])})
    for i in range(15):
        add('jun-%02d' % i, 'juntas', {'h': rnd.choice([0.15, 0.20, 0.25, 0.30]), 'E': rnd.choice([24, 28]), 'k': rnd.choice([20, 50, 100, 200]),
            'L': rnd.choice([3.0, 3.5, 4.0, 4.5, 5.0]), 'base': rnd.choice(['granular', 'estabilizada']),
            'alphaT': rnd.choice([6.8, 9.5, 10.8, 11.9]), 'dT': rnd.choice([15, 25, 35]),
            'epsilon': rnd.choice([0.0002, 0.0003, 0.00045, 0.0006, 0.0008])})
    for i in range(15):
        add('pas-%02d' % i, 'pasadores', {'h': rnd.choice([0.15, 0.18, 0.20, 0.22, 0.25, 0.28, 0.30]), 'E': 28, 'k': rnd.choice([20, 50, 100]),
            'P': rnd.choice([40, 53.4, 65]), 'fc': rnd.choice([28, 32, 35]), 'Kc': rnd.choice([81.5, 200, 409]),
            'abertura': rnd.choice([2.5, 5, 10]), 'posicion': rnd.choice(['borde', 'interior']), 'ancho': rnd.choice([3.0, 3.6, 7.2])})
    for i in range(15):
        add('ama-%02d' % i, 'amarre', {'h': rnd.choice([0.15, 0.20, 0.25, 0.30]), 'W': rnd.choice([3.05, 3.35, 3.65, 7.0]),
            'diametro': rnd.choice([10, 12, 12.7, 15.9, 16]), 'fy': rnd.choice([276, 414, 420, 500]), 'factorFr': rnd.choice([0.67, 0.75])})
    return cs


def autoprueba():
    ok = True

    def igual(n, a, b, tol):
        nonlocal ok
        if a is None or abs(a - b) > tol:
            ok = False
            falla('autoprueba %s: %s, esperado %s' % (n, a, b))
    r = losa({'h': 0.25, 'E': 28, 'nu': 0.15, 'k': 27, 'P': 44.5, 'a': 0.15})                 # MAR pp. 45, 47, 49
    igual('l', r['l'], 1.084, 0.001)
    igual('esquina σ', r['esquina']['sigma'], 1333, 1)
    igual('esquina δ', r['esquina']['delta'], 1.301, 0.001)
    igual('interior b', r['interior']['b'], 0.145, 0.001)
    igual('interior σ', r['interior']['sigma'], 1027, 1)
    igual('interior δ', r['interior']['delta'], 0.174, 0.001)
    igual('borde σ', r['borde']['sigma'], 1997, 1)
    igual('borde δ', r['borde']['delta'], 0.536, 0.001)
    r = losa({'h': 0.20, 'E': 27, 'nu': 0.15, 'k': 100, 'P': 40, 'a': 0.15, 'L': 4.5, 'W': 3.6, 'alphaT': 10.8,
              'dTsuperior': -10, 'dTinferior': -4})['alabeo']                              # MAR pp. 23–27
    igual('Cx', r['Cx'], 1.016, 0.001)
    igual('Cy', r['Cy'], 0.826, 0.002)
    igual('σx interior', r['sigmaXInterior'], -1020, 2)
    igual('σy interior', r['sigmaYInterior'], -876, 2)
    igual('σx borde', r['sigmaXBorde'], -909, 2)
    igual('σy borde', r['sigmaYBorde'], -739, 2)
    r = juntas({'h': 0.20, 'E': 27, 'k': 100, 'L': 6, 'base': 'granular', 'alphaT': 9.5, 'dT': 30, 'epsilon': 0.0003})
    igual('L por abertura', r['longitudPorAbertura'], 2.137, 0.001)                         # MAR p. 40
    igual('fricción', r['friccion'], 101.3, 0.1)                                            # MAR p. 31
    # MAR p. 63: Pt = 20 kN, d = 25.4 mm, Kc = 81.5 GPa/m, z = 2.5 mm → y0 = 373 µm, σb = 30.4 MPa, admisible 35 MPa
    dm, EI = 0.0254, 200000e3 * math.pi * 0.0254 ** 4 / 64
    beta = (81.5e6 * dm / (4 * EI)) ** 0.25
    igual('β', beta, 18.865, 0.001)
    igual('σb', 81.5e6 * 20 * (2 + beta * 0.0025) / (4 * beta ** 3 * EI) / 1000, 30.4, 0.05)
    # MAR p. 65: carga de 9000 lb sobre la dovela de borde; 12 dovelas a 12"; l = 49" → 1077 lb en la dovela (±1 %)
    r = pasadores({'h': 0.254, 'E': 3.4e6 * 6.894757e-6, 'k': 50 * 0.2714, 'P': 9000, 'ancho': 144 * 0.0254,
                   'separacion': 12 * 0.0254})
    igual('l dovelas', r['l'] / 0.0254, 49.07, 0.1)
    igual('Pt grupo', r['Pt'], 1077, 11)
    igual('pasador tabla', pasadores({'h': 0.25, 'k': 27, 'P': 40})['diametroTabla'], 31.8, 1e-9)
    r = amarre({'h': 0.25, 'W': 3.6, 'diametro': 12.7, 'fy': 414 - 0.67})                   # fr = 310 MPa, MAR p. 35
    igual('Ar', r['Ar'], 97.98, 0.05)
    igual('separación', r['separacionCalculada'], 1.296, 0.004)
    r = amarre({'h': 0.25, 'W': 3.6, 'diametro': 12.7, 'fy': 414})
    igual('longitud FHWA', r['longitud'], 0.81, 1e-9)
    igual('u', r['adherencia'], 2256, 3)                                                    # MAR p. 36
    igual('fatiga 0.5', fatiga_pca(0.5), 762043, 800)
    return ok


def comparar(pid, app, ref, ruta=''):
    for k, v in ref.items():
        w = (app or {}).get(k)
        if isinstance(v, dict):
            comparar(pid, w if isinstance(w, dict) else {}, v, ruta + k + '.')
        elif isinstance(v, (bool, str)) or v is None:
            if w != v:
                falla('%s: %s%s = %s, esperado %s' % (pid, ruta, k, w, v))
        elif not cerca(w, v):
            falla('%s: %s%s = %s, esperado %.6g' % (pid, ruta, k, w, v))


def main():
    if not autoprueba():
        print('%d fallas' % len(fallas))
        return 1
    cs = casos()
    refs = {c['id']: referencia(c) for c in cs}
    validos = [c for c in cs if refs[c['id']] is not None]
    print('%d casos (%d válidos, %d inválidos)' % (len(cs), len(validos), len(cs) - len(validos)))
    if '--solo-referencia' in sys.argv:
        print('%d fallas' % len(fallas))
        return 1 if fallas else 0
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'entrada.json'), os.path.join(tmp, 'salida.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(cs, f)
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_pavimento.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_pavimento.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
            print('%d fallas' % len(fallas))
            return 1
        with open(sal, encoding='utf-8') as f:
            salida = {r['id']: r for r in json.load(f)}
    for caso in cs:
        r, ref = salida.get(caso['id']), refs[caso['id']]
        if r is None:
            falla('%s: sin resultado' % caso['id'])
        elif ref is None:
            if r.get('ok') or not r.get('errores'):
                falla('%s: la app debe rechazar el caso con un mensaje' % caso['id'])
        elif not r.get('ok'):
            falla('%s: la app lo rechaza: %s' % (caso['id'], r.get('errores')))
        else:
            comparar(caso['id'], r.get('resultado') or {}, ref)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
