#!/usr/bin/env python3
"""Validador independiente del diseño de pavimentos AASHTO 1993 de FRAVA Pavimento (tarea 093).
Ampliado en la tarea 192: bases tratadas, módulo efectivo por estaciones, módulo de rotura promedio, contraste del
tránsito con la estructura adoptada y tiempo de drenaje. Lo escribe Claude; Codex no lo modifica.

Reimplementa desde las fuentes (codex/fuentes/pavimentos-aashto93.md, con archivo y página de cada fórmula):
  - factores de equivalencia de carga (LEF) flexible y rígido (DAP-03 p. 46, DAP-04 p. 12) y los compara además con
    las 7 590 celdas de las tablas FAC-F y FAC-R transcritas en el Anexo A;
  - el tránsito de diseño W18;
  - el número estructural y el método por capas del flexible (DAP-03 p. 42, 45, 59–64, 72–73);
  - el espesor de losa del rígido con k compuesto, capa rígida y pérdida de soporte (DAP-04 p. 11, 23–31).
Ejemplos de referencia: B1/B2 (TESA Guayaramerín, Bolivia), B3 (DAP-03 Ej. 1) y B5 (DAP-04 Ej. 1).

Contrato con la app: `node tools/casos_pavimento.js entrada.json salida.json` (lo escribe Codex).
  - Entrada: lista de casos {id, tipo: 'lef' | 'transito' | 'flexible' | 'rigido' | 'drenaje', datos}.
  - Salida: lista {id, ok, errores, resultado}.
Uso: python3 tools/validar_pavimento.py   (desde apps/frava-pavimento) → termina con «N fallas».
"""
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile
from statistics import NormalDist

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
RAIZ = os.path.dirname(os.path.dirname(APP))
FUENTE = os.path.join(RAIZ, 'codex', 'fuentes', 'pavimentos-aashto93.md')

KIP_T = 0.45359237            # t por kip
PSI_MPA = 145.0377377         # psi por MPa
PCI_MPAM = 0.2714471          # MPa/m por pci (lb/in³)
CM_IN = 2.54
EJES = {'sencillo': 1, 'tandem': 2, 'tridem': 3}

fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def cerca(a, b, rel, abs_=1e-9):
    return a is not None and b is not None and abs(a - b) <= max(abs_, rel * abs(b))


# ---------------------------------------------------------------- LEF (DAP-03 p. 46; DAP-04 p. 12)
def lef_flexible(Lx, L2, SN, pt):
    Gt = math.log10((4.2 - pt) / (4.2 - 1.5))
    bx = 0.40 + 0.081 * (Lx + L2) ** 3.23 / ((SN + 1) ** 5.19 * L2 ** 3.23)
    b18 = 0.40 + 0.081 * 19 ** 3.23 / (SN + 1) ** 5.19
    lg = 4.79 * math.log10(19) - 4.79 * math.log10(Lx + L2) + 4.33 * math.log10(L2) + Gt / bx - Gt / b18
    return 10 ** -lg


def lef_rigido(Lx, L2, D, pt):
    Gt = math.log10((4.5 - pt) / (4.5 - 1.5))
    bx = 1.0 + 3.63 * (Lx + L2) ** 5.20 / ((D + 1) ** 8.46 * L2 ** 3.52)
    b18 = 1.0 + 3.63 * 19 ** 5.20 / (D + 1) ** 8.46
    lg = 4.62 * math.log10(19) - 4.62 * math.log10(Lx + L2) + 3.28 * math.log10(L2) + Gt / bx - Gt / b18
    return 10 ** -lg


def lef(d):
    Lx = d['cargaT'] / KIP_T
    L2 = EJES[d['eje']]
    if d['pavimento'] == 'flexible':
        return lef_flexible(Lx, L2, d['SN'], d['pt'])
    return lef_rigido(Lx, L2, d['D'] / CM_IN, d['pt'])


def tablas_lef():
    """Celdas del Anexo A: (pavimento, eje, pt, columna, Lx, valor impreso)."""
    txt = open(FUENTE, encoding='utf-8').read()
    partes = re.split(r'### (FAC-[FR])', txt)[1:]
    celdas = []
    for i in range(0, len(partes), 2):
        pav = 'flexible' if partes[i] == 'FAC-F' else 'rigido'
        bloque = partes[i + 1]
        m = re.search(r'Tipo de eje\s+\S+\s+(\d)\s+Funcionalidad final\s+([\d.]+)', bloque)
        L2, pt = int(m.group(1)), float(m.group(2))
        cols = None
        for linea in bloque.splitlines():
            nums = linea.split()
            if not nums or not all(re.fullmatch(r'[\d.]+', x) for x in nums):
                continue
            if cols is None and len(nums) >= 8 and '.' in nums[0]:
                cols = [float(x) for x in nums]
            elif cols and len(nums) == len(cols) + 1:
                for c, v in zip(cols, nums[1:]):
                    celdas.append((pav, L2, pt, c, float(nums[0]), v))
    return celdas


# ---------------------------------------------------------------- tránsito
def transito(d):
    n, g = d['anios'], d.get('crecimiento', 0.0)
    G = n if g == 0 else ((1 + g) ** n - 1) / g
    DS, DL = d.get('DS', 0.5), d.get('DL', 1.0)
    W18, filas = 0.0, []
    for v in d['vehiculos']:
        fv = sum(lef({'pavimento': d['pavimento'], 'eje': e['tipo'], 'cargaT': e['cargaT'], 'pt': d['pt'],
                      'SN': d.get('SN'), 'D': d.get('D')}) for e in v['ejes'])
        w = v['tmda'] * 365 * G * DS * DL * fv
        filas.append({'nombre': v['nombre'], 'factorVehiculo': fv, 'W18': w})
        W18 += w
    return {'G': G, 'W18': W18, 'filas': filas}


# ---------------------------------------------------------------- flexible
def zr(R):
    return NormalDist().inv_cdf(1 - R / 100)


def sn_requerido(W18, Zr, So, dpsi, Mr_psi):
    Gt = math.log10(dpsi / (4.2 - 1.5))

    def f(SN):
        return (Zr * So + 9.36 * math.log10(SN + 1) - 0.20 + Gt / (0.40 + 1094 / (SN + 1) ** 5.19)
                + 2.32 * math.log10(Mr_psi) - 8.07 - math.log10(W18))
    a, b = 0.0, 30.0
    for _ in range(200):
        m = (a + b) / 2
        if f(m) < 0:
            a = m
        else:
            b = m
    return (a + b) / 2


MINIMOS = [(50000, 1.0, 4.0), (150000, 2.0, 4.0), (500000, 2.5, 4.0), (2000000, 3.0, 6.0),
           (7000000, 3.5, 6.0), (math.inf, 4.0, 6.0)]   # DAP-03 p. 73, pulgadas


def minimos(W18):
    for tope, ca, bg in MINIMOS:
        if W18 <= tope:
            return ca * CM_IN, bg * CM_IN


def redondear(D, paso):
    return math.ceil(D / paso - 1e-9) * paso


LB_KN = 0.0044482216          # kN por libra
UF = 1.18e8                   # DAP-03 p. 57

# (pendiente, módulo de referencia en psi, término, mínimo, máximo) de Ullidtz: DAP-03 p. 60, 67 y 68.
ULLIDTZ = {'carpeta': (0.40, 0.44, 0.20, 0.44), 'cemento': (0.52, 0.08, 0.10, 0.28), 'asfalto': (0.30, 0.33, 0.10, 0.30)}


class Rechazo(Exception):
    pass


def coef(tipo, E):
    """Coeficiente de capa. El máximo se recorta; por debajo del mínimo la fuente no alcanza y el caso se rechaza."""
    if tipo in ULLIDTZ:
        p, t, lo, hi = ULLIDTZ[tipo]
        a = p * math.log10(E / 435000) + t
    else:
        a = 0.249 * math.log10(E) - 0.977 if tipo == 'base' else 0.227 * math.log10(E) - 0.839
        lo, hi = 0.06, 0.20                                            # DAP-03 p. 61 y 64
    if a < lo - 1e-12:
        raise Rechazo(f'a = {a:.3f} < {lo}')
    return min(a, hi)


def mr_efectivo(estaciones):
    """Daño relativo medio y módulo efectivo en psi (DAP-03 p. 57)."""
    if abs(sum(e['meses'] for e in estaciones) - 12) > 1e-9:
        raise Rechazo('los meses no suman 12')
    uf = sum(e['meses'] * UF * (e['Mr'] * PSI_MPA) ** -2.32 for e in estaciones) / 12
    return uf, (uf / UF) ** (-1 / 2.32)


def modulo(capa, base):
    if 'E' in capa:
        return capa['E'] * PSI_MPA
    if 'Qc' in capa:
        return 452689 * math.exp(0.0007 * capa['Qc'] * PSI_MPA)        # DAP-03 p. 67
    if 'estabilidad' in capa:
        return 83962 * math.exp(0.0009 * capa['estabilidad'] / LB_KN)  # DAP-03 p. 68
    cbr = capa['CBR']
    return 4511 * cbr ** 0.4189 if base else 5229 * cbr ** 0.2963   # DAP-03 p. 61 y 64


def flexible(d):
    Zr = zr(d['R'])
    dpsi = d.get('pi', 4.2) - d['pt']
    uf = None
    if 'estaciones' in d:
        uf, Mr = mr_efectivo(d['estaciones'])
    else:
        Mr = d['Mr'] * PSI_MPA if 'Mr' in d else 1500 * d['CBR']       # DAP-03 p. 59
    car, bas, sub = d['carpeta'], d['base'], d['subbase']
    Eb, Es = modulo(bas, True), modulo(sub, False)
    trat = bas.get('tratamiento', 'granular')
    if (trat == 'granular' and Eb > 40000) or Es > 40000:              # DAP-03 p. 72–73
        raise Rechazo('el método por capas vale hasta 40 ksi')
    if trat != 'granular' and bas.get('m', 1.0) != 1:                  # la tabla de m es de capas granulares, p. 70
        raise Rechazo('m solo corrige capas granulares')
    if 'estabilidad' in car:                                           # DAP-03 p. 60
        lb = car['estabilidad'] / LB_KN
        Ec = 0.0428 * lb ** 2 + 92.452 * lb + 74683
    else:
        Ec = car['E'] * PSI_MPA if 'E' in car else None
    a1 = car['a'] if 'a' in car else coef('carpeta', Ec)
    a2 = bas['a'] if 'a' in bas else coef('base' if trat == 'granular' else trat, Eb)
    a3 = sub['a'] if 'a' in sub else coef('subbase', Es)
    m2, m3 = bas.get('m', 1.0), sub.get('m', 1.0)
    paso = d.get('redondeo', 1.0)
    minCA, minBG = minimos(d['W18'])
    minSB = d.get('subbaseMin', 4.0 * CM_IN)
    SN1 = sn_requerido(d['W18'], Zr, d['So'], dpsi, Eb) if trat == 'granular' else None
    SN2 = sn_requerido(d['W18'], Zr, d['So'], dpsi, Es)
    SN3 = sn_requerido(d['W18'], Zr, d['So'], dpsi, Mr)
    if SN1 is None:                                                    # espesor constructivo, DAP-03 p. 73
        D1r = max(minCA, car.get('espesor', 0))
        D1 = D1r
    else:
        D1r = SN1 / a1 * CM_IN
        D1 = max(redondear(D1r, paso), minCA)
    S1 = a1 * D1 / CM_IN
    D2r = max(0.0, (SN2 - S1) / (a2 * m2) * CM_IN)
    D2 = max(redondear(D2r, paso), minBG)
    S2 = a2 * m2 * D2 / CM_IN
    D3r = max(0.0, (SN3 - S1 - S2) / (a3 * m3) * CM_IN)
    D3 = max(redondear(D3r, paso), minSB)
    S3 = a3 * m3 * D3 / CM_IN
    contraste = None
    if 'transito' in d:
        t = d['transito']
        w0, w1 = transito(t)['W18'], transito({**t, 'SN': S1 + S2 + S3})['W18']
        if abs(w0 / d['W18'] - 1) > 1e-6:
            raise Rechazo('W18 no sale de ese tránsito')
        q = flexible({**{k: v for k, v in d.items() if k != 'transito'}, 'W18': w1})
        contraste = {'supuesto': t['SN'], 'adoptado': S1 + S2 + S3, 'W18supuesto': w0, 'W18adoptado': w1,
                     'diferencia': (w1 / w0 - 1) * 100,
                     'cumple': (S1 >= q['SN1'] - 1e-9 if q['SN1'] is not None else True)
                     and S1 + S2 >= q['SN2'] - 1e-9 and S1 + S2 + S3 >= q['SN3'] - 1e-9}
    return {'Zr': Zr, 'Mr': Mr / PSI_MPA, 'ufMedio': uf, 'SN1': SN1, 'SN2': SN2, 'SN3': SN3, 'contraste': contraste,
            'capas': [{'a': a1, 'm': 1.0, 'Dreq': D1r, 'D': D1, 'SN': S1},
                      {'a': a2, 'm': m2, 'Dreq': D2r, 'D': D2, 'SN': S2},
                      {'a': a3, 'm': m3, 'Dreq': D3r, 'D': D3, 'SN': S3}],
            'SNtotal': S1 + S2 + S3, 'cumple': S1 + S2 + S3 >= SN3 - 1e-9 and (contraste is None or contraste['cumple'])}


# ---------------------------------------------------------------- rígido (DAP-04)
LS_AJUSTE = {0: lambda k: k, 1: lambda k: 0.8545 * k ** 0.8363, 2: lambda k: 0.8414 * k ** 0.6391,
             3: lambda k: 0.6801 * k ** 0.5335}


def k_diseno(d):
    """Devuelve (kInf, kRf, k) en pci. En subbase granular ESB no pasa de 4·Mr (DAP-04 p. 22)."""
    if 'k' in d:
        return None, None, d['k'] / PCI_MPAM
    Mr = d['Mr'] * PSI_MPA
    sb = d.get('subbase')
    if sb:
        DSB, ESB = sb['espesor'] / CM_IN, sb['E'] * PSI_MPA
        if sb.get('tipo', 'granular') == 'granular':
            ESB = min(ESB, 4 * Mr)
        lD, lE, lM = math.log(DSB), math.log(ESB), math.log(Mr)
        kinf = math.exp(-2.807 + 0.1253 * lD ** 2 + 1.062 * lM + 0.1282 * lD * lE - 0.4114 * lD
                        - 0.0581 * lE - 0.1317 * lD * lM)
        kinf = min(kinf, 1500.0)
    else:
        kinf = Mr / 19.4
    krf = None
    k = kinf
    roca = d.get('roca')
    if roca is not None and roca * 100 / CM_IN < 120:
        DSG = roca * 100 / CM_IN
        krf = math.exp(5.303 + 0.0710 * math.log(DSG) * math.log(Mr) + 1.366 * math.log(kinf)
                       - 0.9187 * math.log(DSG) - 0.6837 * math.log(Mr))
        k = krf
    return kinf, krf, LS_AJUSTE[d.get('LS', 0)](k)


def rigido(d):
    if 'estaciones' in d:
        return rigido_estacional(d)
    r = rigido_simple(d)
    return con_contraste(d, r)


def con_contraste(d, r):
    r['contraste'] = None
    if 'transito' in d:
        t = d['transito']
        w0, w1 = transito(t)['W18'], transito({**t, 'D': r['D']})['W18']
        if abs(w0 / d['W18'] - 1) > 1e-6:
            raise Rechazo('W18 no sale de ese tránsito')
        q = rigido({**{k: v for k, v in d.items() if k != 'transito'}, 'W18': w1})
        r['contraste'] = {'supuesto': t['D'], 'adoptado': r['D'], 'W18supuesto': w0, 'W18adoptado': w1,
                          'diferencia': (w1 / w0 - 1) * 100, 'cumple': q['Dreq'] <= r['D'] + 1e-9}
    return r


def rigido_estacional(d):
    """k efectivo por daño relativo (DAP-04 p. 27). El daño depende de D: se toma la menor losa, de media en media
    pulgada, cuyo k efectivo pide un espesor que no la supera."""
    est = d['estaciones']
    if abs(sum(e['meses'] for e in est) - 12) > 1e-9:
        raise Rechazo('los meses no suman 12')
    Ec = d['Ec'] * PSI_MPA if 'Ec' in d else 57000 * math.sqrt(d['fc'] * PSI_MPA)
    n = 4.22 - 0.32 * d['pt']
    base = {k: v for k, v in d.items() if k not in ('estaciones', 'LS', 'transito')}
    filas = []
    for e in est:
        c = {**base, 'Mr': e['Mr']}
        if 'E' in e:
            c['subbase'] = {**d['subbase'], 'E': e['E']}
        kinf, krf, k = k_diseno(c)
        filas.append({'kInf': kinf * PCI_MPAM, 'kRf': None if krf is None else krf * PCI_MPAM, 'k': k})
    Ds = 3.0
    while Ds <= 40:
        x = [Ds ** 0.75 - 18.42 / (Ec / f['k']) ** 0.25 for f in filas]
        if min(x) > 0:
            u = [v ** n for v in x]
            um = sum(e['meses'] * v for e, v in zip(est, u)) / 12
            keff = Ec / (18.42 / (Ds ** 0.75 - um ** (1 / n))) ** 4
            k = LS_AJUSTE[d.get('LS', 0)](keff)
            sub = {q: v for q, v in base.items() if q not in ('Mr', 'subbase', 'roca')}
            r = rigido_simple({**sub, 'k': k * PCI_MPAM})
            if r['D'] / CM_IN <= Ds + 1e-9:
                r.update({'D': Ds * CM_IN, 'k': k * PCI_MPAM, 'kEfectivo': keff * PCI_MPAM, 'urMedio': um,
                          'estaciones': [{'kInf': f['kInf'], 'kRf': f['kRf'], 'ur': v} for f, v in zip(filas, u)]})
                return con_contraste(d, r)
        Ds += 0.5
    raise Rechazo('sin espesor entre 3 y 40 pulgadas')


def rotura_promedio(d):
    """S'c promedio desde el módulo de rotura especificado (DAP-04 p. 31–32). CV en %."""
    if 'Sc' in d:
        return d['Sc']
    return (d['MR'] - 0.2) / (1 - d.get('IQI', 1.10) * d['CV'] / 100)


def rigido_simple(d):
    Zr = zr(d['R'])
    pt = d['pt']
    dpsi = d.get('pi', 4.5) - pt
    Sc = rotura_promedio(d) * PSI_MPA
    Ec = d['Ec'] * PSI_MPA if 'Ec' in d else 57000 * math.sqrt(d['fc'] * PSI_MPA)   # DAP-04 p. 31
    kinf, krf, k = k_diseno(d)
    J, Cd = d['J'], d.get('Cd', 1.0)

    def f(D):
        t = Sc * Cd * (D ** 0.75 - 1.132) / (215.63 * J * (D ** 0.75 - 18.42 / (Ec / k) ** 0.25))
        return (Zr * d['So'] + 7.35 * math.log10(D + 1) - 0.06
                + math.log10(dpsi / (4.5 - 1.5)) / (1 + 1.624e7 / (D + 1) ** 8.46)
                + (4.22 - 0.32 * pt) * math.log10(t) - math.log10(d['W18']))
    a, b = 3.0, 40.0
    for _ in range(200):
        m = (a + b) / 2
        if f(m) < 0:
            a = m
        else:
            b = m
    Din = (a + b) / 2
    Dad = redondear(Din, 0.5)
    return {'Zr': Zr, 'Sc': Sc / PSI_MPA, 'Ec': Ec / PSI_MPA, 'kInf': None if kinf is None else kinf * PCI_MPAM,
            'kRf': None if krf is None else krf * PCI_MPAM, 'k': k * PCI_MPAM,
            'Dreq': Din * CM_IN, 'D': Dad * CM_IN}


# ---------------------------------------------------------------- drenaje (DAP-03 p. 70–71 y 75)
def drenaje(d):
    s, g = d['bombeo'], d.get('pendiente', 0.0)
    iR = math.hypot(s, g)
    LR = d['ancho'] * math.sqrt(1 + (g / s) ** 2)
    T = d['porosidad'] * LR / (2.0 * iR / 100 * d['permeabilidad'])
    q = next(n for n, lim in (('Excelente', 2 / 24), ('Buena', 1), ('Aceptable', 7), ('Mala', 30), ('Muy mala', math.inf))
             if T <= lim + 1e-12)
    return {'iR': iR, 'LR': LR, 'T50': T, 'calidad': q}


# ---------------------------------------------------------------- casos
def casos_192():
    """Bases tratadas, estaciones, rotura promedio, contraste del tránsito y drenaje."""
    P = PSI_MPA
    b = {'W18': 4.0e6, 'R': 90, 'So': 0.44, 'pt': 2.5, 'Mr': 5161 / P, 'carpeta': {'E': 435000 / P},
         'base': {'CBR': 80}, 'subbase': {'CBR': 30}}
    g = {'W18': 6.0e6, 'R': 90, 'So': 0.342, 'pt': 2.5, 'Sc': 4.8, 'Ec': 27500, 'J': 3.2, 'Cd': 1.0, 'Mr': 5161 / P,
         'subbase': {'espesor': 15, 'E': 100}, 'LS': 1}
    c = []

    def f(i, **k):
        d = {**b, **k}
        if 'estaciones' in k:
            d.pop('Mr')
        c.append({'id': i, 'tipo': 'flexible', 'datos': d})

    def r(i, quitar=(), **k):
        d = {q: v for q, v in {**g, **k}.items() if q not in quitar}
        if 'estaciones' in k:
            d.pop('Mr')
        c.append({'id': i, 'tipo': 'rigido', 'datos': d})
    for E in (500, 600, 689, 800, 940, 1200):
        f(f'ctb-E{E}', base={'tratamiento': 'cemento', 'E': E * 1000 / P})
    for q in (2.5, 4.0, 6.0):
        f(f'ctb-Qc{q}', base={'tratamiento': 'cemento', 'Qc': q}, carpeta={'E': 3000, 'espesor': 10})
    for E in (100, 200, 400, 500):
        f(f'btb-E{E}', base={'tratamiento': 'asfalto', 'E': E * 1000 / P})
    for s in (3.0, 6.0):
        f(f'btb-S{s}', base={'tratamiento': 'asfalto', 'estabilidad': s}, W18=9.0e5)
    f('ctb-a', base={'tratamiento': 'cemento', 'E': 4500, 'a': 0.16}, carpeta={'a': 0.42, 'espesor': 7.5})
    f('ctb-poco', base={'tratamiento': 'cemento', 'E': 4500}, W18=1.0e5)
    for s in (5.0, 8.0, 9.5):
        f(f'marshall-{s}', carpeta={'estabilidad': s})
    f('base-tope', base={'E': 39900 / P}, subbase={'E': 39900 / P})
    f('est-2', estaciones=[{'meses': 4, 'Mr': 3000 / P}, {'meses': 8, 'Mr': 9000 / P}])
    f('est-quincenas', estaciones=[{'meses': 0.5, 'Mr': 25}, {'meses': 3.5, 'Mr': 40}, {'meses': 8, 'Mr': 70}])
    f('est-igual', estaciones=[{'meses': 1, 'Mr': 50}] * 12)
    f('est-ctb', estaciones=[{'meses': 5, 'Mr': 30}, {'meses': 7, 'Mr': 60}], base={'tratamiento': 'cemento', 'E': 5000})
    r('sc-inviaz', quitar=['Sc'], MR=4.2, CV=15, IQI=1.10)
    r('sc-24', quitar=['Sc'], MR=4.5, CV=10, IQI=1.24)
    r('sc-defecto', quitar=['Sc'], MR=4.0, CV=12)
    r('esb-tope', subbase={'espesor': 20, 'E': 300})
    r('esb-tratada', subbase={'espesor': 15, 'E': 5000, 'tipo': 'tratada'}, LS=0)
    r('rest-2', estaciones=[{'meses': 4, 'Mr': 20}, {'meses': 8, 'Mr': 60}])
    r('rest-E', estaciones=[{'meses': 4, 'Mr': 25, 'E': 80}, {'meses': 8, 'Mr': 60, 'E': 120}], roca=1.5, LS=2)
    r('rest-sin', quitar=['subbase'], estaciones=[{'meses': 6, 'Mr': 30}, {'meses': 6, 'Mr': 45}], LS=0)
    r('rest-trat', estaciones=[{'meses': 3, 'Mr': 25}, {'meses': 9, 'Mr': 55}], W18=3.0e7,
      subbase={'espesor': 15, 'E': 5000, 'tipo': 'tratada'}, LS=0)
    r('rest-igual', estaciones=[{'meses': 12, 'Mr': 40}])
    flota = [{'nombre': 'Bus', 'tmda': 120, 'ejes': [{'tipo': 'sencillo', 'cargaT': 6}, {'tipo': 'sencillo', 'cargaT': 11}]},
             {'nombre': 'Tres ejes', 'tmda': 260, 'ejes': [{'tipo': 'sencillo', 'cargaT': 7}, {'tipo': 'tandem', 'cargaT': 18}]}]
    for n, SN, esc in ((1, 2.0, 1), (2, 5.0, 1), (3, 3.0, 8), (4, 9.0, 8)):
        t = {'pavimento': 'flexible', 'SN': SN, 'pt': 2.5, 'anios': 20, 'crecimiento': 0.03, 'DS': 0.5, 'DL': 1.0,
             'vehiculos': [{**v, 'tmda': v['tmda'] * esc} for v in flota]}
        f(f'cont-f{n}', transito=t, W18=transito(t)['W18'])
        f(f'cont-ctb{n}', transito=t, W18=transito(t)['W18'], base={'tratamiento': 'cemento', 'E': 5000})
    for n, D, esc in ((1, 15.0, 1), (2, 25.0, 1), (3, 15.0, 20), (4, 40.0, 20), (5, 15.0, 2)):
        t = {'pavimento': 'rigido', 'D': D, 'pt': 2.5, 'anios': 20, 'crecimiento': 0.03, 'DS': 0.5, 'DL': 1.0,
             'vehiculos': [{**v, 'tmda': v['tmda'] * esc} for v in flota]}
        r(f'cont-r{n}', transito=t, W18=transito(t)['W18'])
        r(f'cont-re{n}', transito=t, W18=transito(t)['W18'], estaciones=[{'meses': 4, 'Mr': 20}, {'meses': 8, 'Mr': 60}])
    for i, q in (('dap03-p75', dict(porosidad=0.15, permeabilidad=20, bombeo=2, pendiente=4, ancho=4)),
                 ('plano', dict(porosidad=0.08, permeabilidad=0.5, bombeo=2.5, ancho=7.3)),
                 ('rapido', dict(porosidad=0.05, permeabilidad=300, bombeo=3, pendiente=1, ancho=3.65)),
                 ('malo', dict(porosidad=0.10, permeabilidad=1, bombeo=2, pendiente=0, ancho=8)),
                 ('nulo', dict(porosidad=0.15, permeabilidad=0.05, bombeo=2, pendiente=6, ancho=7))):
        c.append({'id': 'drenaje-' + i, 'tipo': 'drenaje', 'datos': q})
    t = {'pavimento': 'flexible', 'SN': 3, 'pt': 2.5, 'anios': 20, 'vehiculos': flota}
    w = transito(t)['W18']
    for i, k in (('granular-40', dict(base={'E': 4500})), ('subbase-40', dict(subbase={'E': 4500})),
                 ('ctb-debil', dict(base={'tratamiento': 'cemento', 'E': 2500})),
                 ('btb-debil', dict(base={'tratamiento': 'asfalto', 'E': 400})),
                 ('ctb-m', dict(base={'tratamiento': 'cemento', 'E': 5000, 'm': 1.1})),
                 ('ctb-cbr', dict(base={'tratamiento': 'cemento', 'CBR': 80})),
                 ('tratamiento', dict(base={'tratamiento': 'cal', 'E': 300})),
                 ('carpeta-debil', dict(carpeta={'E': 500})), ('base-pobre', dict(base={'E': 80})),
                 ('meses', dict(estaciones=[{'meses': 4, 'Mr': 30}, {'meses': 7, 'Mr': 60}])),
                 ('estacion', dict(estaciones=[{'meses': 4, 'Mr': 0}, {'meses': 8, 'Mr': 60}])),
                 ('vacias', dict(estaciones=[])), ('contraste', dict(transito=t, W18=2 * w)),
                 ('contraste-tipo', dict(transito={**t, 'pavimento': 'rigido', 'D': 20}, W18=w))):
        f('mal-' + i, **k)
    c.append({'id': 'mal-dos-mr', 'tipo': 'flexible', 'datos': {**b, 'estaciones': [{'meses': 12, 'Mr': 40}]}})
    r('mal-cv', quitar=['Sc'], MR=4.2, CV=45)
    r('mal-iqi', quitar=['Sc'], MR=4.2, CV=15, IQI=1.4)
    r('mal-sin-cv', quitar=['Sc'], MR=4.2)
    r('mal-meses-r', estaciones=[{'meses': 13, 'Mr': 30}])
    c.append({'id': 'mal-drenaje', 'tipo': 'drenaje', 'datos': dict(porosidad=0.15, permeabilidad=20, bombeo=0, ancho=4)})
    return c


def casos():
    c = []
    # B1/B2 TESA Guayaramerín (GUAY p. 1–2): a dados, Mr subrasante y de base en ksi.
    for id_, W18, Mr in (('B1-guayara-t1', 2139916, 18.641), ('B2-guayara-t2', 1942922, 17.550)):
        c.append({'id': id_, 'tipo': 'flexible', 'datos': {
            'W18': W18, 'R': 80, 'So': 0.49, 'pi': 4.2, 'pt': 2.5, 'Mr': Mr * 1000 / PSI_MPA,
            'carpeta': {'a': 0.42}, 'base': {'E': 37050 / PSI_MPA, 'a': 0.12, 'm': 1.10},
            'subbase': {'E': 37050 / PSI_MPA, 'a': 0.11, 'm': 1.10}}})
    # B3 DAP-03 Ejemplo 1 (p. 74–77): redondeo a 0.5 in; subbase mínima de 6 in para Mr 9 090 (diseño de p. 77).
    for Mr, D3, smin in ((4500, 10.5, 4.0), (5161, 9.0, 4.0), (9090, 6.0, 6.0)):
        c.append({'id': f'B3-dap03-Mr{Mr}', 'tipo': 'flexible', 'datos': {
            'W18': 4000000, 'R': 90, 'So': 0.442, 'pi': 4.2, 'pt': 1.5, 'Mr': Mr / PSI_MPA,
            'carpeta': {'E': 435000 / PSI_MPA}, 'base': {'E': 28000 / PSI_MPA, 'a': 0.13},
            'subbase': {'E': 15000 / PSI_MPA, 'a': 0.11}, 'redondeo': 1.27, 'subbaseMin': smin * CM_IN},
            '_esperado': {'D': [6.0 * CM_IN, 6.0 * CM_IN, D3 * CM_IN]}})
    # B5 DAP-04 Ejemplo 1 (p. 42–43).
    c.append({'id': 'B5-dap04', 'tipo': 'rigido', 'datos': {
        'W18': 5970149, 'R': 90, 'So': 0.342, 'pi': 4.5, 'pt': 1.5, 'Sc': 650 / PSI_MPA, 'Ec': 4.0e6 / PSI_MPA,
        'J': 3.2, 'Cd': 1.0, 'Mr': 5161 / PSI_MPA, 'subbase': {'espesor': 6 * CM_IN, 'E': 15000 / PSI_MPA},
        'roca': 1.50, 'LS': 1}})
    # LEF: puntos de todas las tablas (cada décima celda) en t y cm.
    for i, (pav, L2, pt, col, Lx, _) in enumerate(tablas_lef()):
        if i % 10:
            continue
        datos = {'pavimento': pav, 'eje': [k for k, v in EJES.items() if v == L2][0], 'cargaT': Lx * KIP_T, 'pt': pt}
        datos['SN' if pav == 'flexible' else 'D'] = col if pav == 'flexible' else col * CM_IN
        c.append({'id': f'lef-{i}', 'tipo': 'lef', 'datos': datos})
    rnd = random.Random(93)
    flota = [
        {'nombre': 'Bus grande', 'tmda': 120, 'ejes': [{'tipo': 'sencillo', 'cargaT': 6}, {'tipo': 'sencillo', 'cargaT': 11}]},
        {'nombre': 'Camión 3 ejes', 'tmda': 80, 'ejes': [{'tipo': 'sencillo', 'cargaT': 7}, {'tipo': 'tandem', 'cargaT': 15},
                                                          {'tipo': 'tandem', 'cargaT': 18}]},
        {'nombre': 'Articulado', 'tmda': 40, 'ejes': [{'tipo': 'sencillo', 'cargaT': 7}, {'tipo': 'tandem', 'cargaT': 15},
                                                       {'tipo': 'tridem', 'cargaT': 23}]},
    ]
    for k in range(6):
        pav = rnd.choice(['flexible', 'rigido'])
        d = {'pavimento': pav, 'pt': rnd.choice([2.0, 2.5]), 'anios': rnd.choice([10, 15, 20]),
             'crecimiento': rnd.choice([0.0, 0.03, 0.05]), 'DS': rnd.choice([0.5, 0.6]), 'DL': 1.0,
             'vehiculos': flota}
        d['SN' if pav == 'flexible' else 'D'] = rnd.choice([3.0, 4.0, 5.0]) if pav == 'flexible' else rnd.choice([20.0, 25.0])
        c.append({'id': f'transito-{k}', 'tipo': 'transito', 'datos': d})
    for k in range(12):
        usar_cbr = k % 3 == 0
        d = {'W18': round(10 ** rnd.uniform(5, 7.5)), 'R': rnd.choice([75, 80, 85, 90, 95]), 'So': rnd.choice([0.44, 0.45, 0.49]),
             'pt': rnd.choice([2.0, 2.5]), 'carpeta': {'E': rnd.choice([2400, 2760, 3000])},
             'base': {'CBR': rnd.choice([60, 80, 100]), 'm': rnd.choice([1.0, 1.1])},
             'subbase': {'CBR': rnd.choice([30, 40]), 'm': rnd.choice([0.9, 1.0])}}
        if usar_cbr:
            d['CBR'] = rnd.choice([3, 5, 8])
        else:
            d['Mr'] = rnd.choice([40, 60, 90, 120])
        c.append({'id': f'flexible-{k}', 'tipo': 'flexible', 'datos': d})
    for k in range(12):
        d = {'W18': round(10 ** rnd.uniform(5.5, 7.5)), 'R': rnd.choice([80, 85, 90, 95]), 'So': rnd.choice([0.34, 0.39]),
             'pt': rnd.choice([2.0, 2.5]), 'Sc': rnd.choice([4.2, 4.5, 4.8]), 'J': rnd.choice([2.7, 3.2]),
             'Cd': rnd.choice([0.9, 1.0, 1.1])}
        if k % 2:
            d['fc'] = rnd.choice([28, 30, 35])
        else:
            d['Ec'] = rnd.choice([25000, 28000])
        if k % 4 == 0:
            d['k'] = rnd.choice([30, 50, 80])
        else:
            d.update({'Mr': rnd.choice([30, 50, 80]), 'LS': rnd.choice([0, 1, 2, 3])})
            if k % 4 != 1:
                d['subbase'] = {'espesor': rnd.choice([15, 20, 30]), 'E': rnd.choice([100, 150])}
            if k % 4 == 3:
                d['roca'] = rnd.choice([1.5, 2.5])
        c.append({'id': f'rigido-{k}', 'tipo': 'rigido', 'datos': d})
    # Entradas inválidas: deben dar ok = false con errores.
    c += [
        {'id': 'mal-R', 'tipo': 'flexible', 'datos': {'W18': 1e6, 'R': 40, 'So': 0.45, 'pt': 2.5, 'Mr': 50,
                                                      'carpeta': {'a': 0.42}, 'base': {'E': 200}, 'subbase': {'E': 100}}},
        {'id': 'mal-CBR', 'tipo': 'flexible', 'datos': {'W18': 1e6, 'R': 80, 'So': 0.45, 'pt': 2.5, 'CBR': 15,
                                                        'carpeta': {'a': 0.42}, 'base': {'E': 200}, 'subbase': {'E': 100}}},
        {'id': 'mal-LS', 'tipo': 'rigido', 'datos': {'W18': 1e6, 'R': 80, 'So': 0.39, 'pt': 2.5, 'Sc': 4.5, 'Ec': 28000,
                                                     'J': 3.2, 'Mr': 50, 'LS': 1.5}},
        {'id': 'mal-pt', 'tipo': 'rigido', 'datos': {'W18': 1e6, 'R': 80, 'So': 0.39, 'pt': 4.6, 'Sc': 4.5, 'Ec': 28000,
                                                     'J': 3.2, 'k': 50}},
        {'id': 'mal-eje', 'tipo': 'lef', 'datos': {'pavimento': 'flexible', 'eje': 'cuadruple', 'cargaT': 10, 'pt': 2.5, 'SN': 3}},
    ]
    return c + casos_192()


def referencia(caso):
    d = caso['datos']
    return {'lef': lambda: {'LEF': lef(d)}, 'transito': lambda: transito(d), 'flexible': lambda: flexible(d),
            'rigido': lambda: rigido(d), 'drenaje': lambda: drenaje(d)}[caso['tipo']]()


# ---------------------------------------------------------------- comprobaciones propias
def autoprueba():
    """Las ecuaciones de este validador reproducen las tablas y los ejemplos publicados."""
    malas = 0
    for pav, L2, pt, col, Lx, v in tablas_lef():
        f = (lef_flexible if pav == 'flexible' else lef_rigido)(Lx, L2, col, pt)
        dec = len(v.split('.')[1]) if '.' in v else 0
        malas += abs(f - float(v)) > 0.51 * 10 ** -dec + 1e-12
    if malas:
        falla(f'autoprueba: {malas} celdas LEF no se reproducen')
    b1 = flexible(casos()[0]['datos'])
    if not (cerca(b1['SN3'], 2.610, 0, 0.005) and cerca(b1['SN1'], 2.000, 0, 0.005)):
        falla(f"autoprueba B1: SN3 {b1['SN3']:.3f} (2.610), SN1 {b1['SN1']:.3f} (2.000)")
    b3 = flexible(casos()[2]['datos'])
    if not (cerca(b3['SN1'], 2.524, 0, 0.002) and cerca(b3['SN2'], 3.114, 0, 0.002) and cerca(b3['SN3'], 4.545, 0, 0.002)):
        falla(f"autoprueba B3: SN {b3['SN1']:.3f} {b3['SN2']:.3f} {b3['SN3']:.3f}")
    b5 = rigido([x for x in casos() if x['id'] == 'B5-dap04'][0]['datos'])
    if not (cerca(b5['kInf'] / PCI_MPAM, 262, 0, 1) and cerca(b5['kRf'] / PCI_MPAM, 329, 0, 1)
            and cerca(b5['k'] / PCI_MPAM, 109, 0, 1) and cerca(b5['Dreq'] / CM_IN, 8.81, 0, 0.02)
            and cerca(b5['D'] / CM_IN, 9.0, 0, 1e-9)):
        falla(f"autoprueba B5: {b5}")


    # DAP-04 p. 32: 4,2 MPa especificados con CV 15 % dan 4,79–4,91 MPa. DAP-03 p. 75: 0,75 días.
    for q, v in ((1.10, 4.79), (1.24, 4.91)):
        if not cerca(rotura_promedio({'MR': 4.2, 'CV': 15, 'IQI': q}), v, 0, 0.006):
            falla('autoprueba: módulo de rotura promedio')
    t = drenaje({'porosidad': 0.15, 'permeabilidad': 20, 'bombeo': 2, 'pendiente': 4, 'ancho': 4})
    if not (cerca(t['T50'], 0.75, 0, 0.005) and cerca(t['LR'], 8.94, 0, 0.005) and cerca(t['iR'], 4.47, 0, 0.005)):
        falla(f'autoprueba drenaje: {t}')
    # DAP-04 p. 27: con Ec = 5e6 psi y pt = 2,5 la ecuación general es la simplificada, k = 43,23·(D^0,75 − u^0,2924)^4.
    k1 = 5e6 / (18.42 / (9 ** 0.75 - 100 ** (1 / 3.42))) ** 4
    if not cerca(k1, 43.23 * (9 ** 0.75 - 100 ** 0.2924) ** 4, 0.01):
        falla(f'autoprueba k efectivo: {k1}')
    # Doce meses iguales no cambian el módulo ni la reacción.
    x = {c['id']: c['datos'] for c in casos_192()}
    a = rigido(x['rest-igual'])
    if not cerca(a['Dreq'], rigido({**{k: v for k, v in x['rest-igual'].items() if k != 'estaciones'}, 'Mr': 40})['Dreq'], 1e-9):
        falla('autoprueba: k efectivo con una sola estación')


def comparar_extra(i, r, ref, claves):
    for k in claves:
        a, b = r.get(k), ref.get(k)
        if b is None:
            if a is not None:
                falla(f'{i}: {k} debe ser null')
        elif not cerca(a, b, 1e-4, 1e-4):
            falla(f'{i}: {k} {a} ≠ {b:.5f}')
    a, b = r.get('contraste'), ref['contraste']
    if (a is None) != (b is None):
        falla(f'{i}: contraste {a} ≠ {b}')
    elif b:
        for k in ('supuesto', 'adoptado', 'W18supuesto', 'W18adoptado', 'diferencia'):
            if not cerca(a.get(k), b[k], 1e-4, 1e-3):
                falla(f'{i}: contraste.{k} {a.get(k)} ≠ {b[k]:.5f}')
        if a.get('cumple') is not b['cumple']:
            falla(f"{i}: contraste.cumple {a.get('cumple')} ≠ {b['cumple']}")


def comparar(caso, app, ref):
    i, t = caso['id'], caso['tipo']
    r = app.get('resultado') or {}
    if t == 'lef':
        if not cerca(r.get('LEF'), ref['LEF'], 1e-6):
            falla(f"{i}: LEF {r.get('LEF')} ≠ {ref['LEF']:.6g}")
    elif t == 'transito':
        for k in ('G', 'W18'):
            if not cerca(r.get(k), ref[k], 1e-6):
                falla(f'{i}: {k} {r.get(k)} ≠ {ref[k]:.6g}')
        filas = r.get('filas') or []
        if len(filas) != len(ref['filas']) or any(not cerca(a.get('factorVehiculo'), b['factorVehiculo'], 1e-6)
                                                  for a, b in zip(filas, ref['filas'])):
            falla(f'{i}: factores por vehículo distintos')
    elif t == 'flexible':
        comparar_extra(i, r, ref, ('Mr', 'ufMedio', 'SN1'))
        for k in ('Zr', 'SN2', 'SN3', 'SNtotal'):
            if not cerca(r.get(k), ref[k], 1e-4, 1e-4):
                falla(f'{i}: {k} {r.get(k)} ≠ {ref[k]:.5f}')
        capas = r.get('capas') or []
        if len(capas) != 3:
            falla(f'{i}: se esperan 3 capas')
        else:
            for n, (a, b) in enumerate(zip(capas, ref['capas']), 1):
                for k in ('a', 'm', 'Dreq', 'D', 'SN'):
                    if not cerca(a.get(k), b[k], 1e-4, 1e-4):
                        falla(f'{i}: capa {n} {k} {a.get(k)} ≠ {b[k]:.5f}')
        if r.get('cumple') is not ref['cumple']:
            falla(f"{i}: cumple {r.get('cumple')} ≠ {ref['cumple']}")
        esp = caso.get('_esperado')
        if esp and not all(cerca(b['D'], e, 0, 0.01) for b, e in zip(ref['capas'], esp['D'])):
            falla(f"{i}: el validador no reproduce los espesores publicados {esp['D']}")
    elif t == 'drenaje':
        for k in ('iR', 'LR', 'T50'):
            if not cerca(r.get(k), ref[k], 1e-6):
                falla(f'{i}: {k} {r.get(k)} ≠ {ref[k]:.5f}')
        if r.get('calidad') != ref['calidad']:
            falla(f"{i}: calidad {r.get('calidad')} ≠ {ref['calidad']}")
    elif t == 'rigido':
        comparar_extra(i, r, ref, ('Sc', 'kEfectivo', 'urMedio'))
        filas = r.get('estaciones') or []
        if len(filas) != len(ref.get('estaciones') or []):
            falla(f'{i}: faltan las estaciones en el resultado')
        for a, b in zip(filas, ref.get('estaciones') or []):
            for k in ('kInf', 'kRf', 'ur'):
                if (b[k] is None) != (a.get(k) is None) or (b[k] is not None and not cerca(a[k], b[k], 1e-4)):
                    falla(f'{i}: estación {k} {a.get(k)} ≠ {b[k]}')
        for k in ('Zr', 'Ec', 'kInf', 'kRf', 'k', 'Dreq', 'D'):
            a, b = r.get(k), ref[k]
            if b is None:
                if a is not None:
                    falla(f'{i}: {k} debe ser null')
            elif not cerca(a, b, 1e-4, 1e-4):
                falla(f'{i}: {k} {a} ≠ {b:.5f}')


def main():
    autoprueba()
    lista = casos()
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump([{k: v for k, v in c.items() if not k.startswith('_')} for c in lista], f)
        r = subprocess.run(['node', 'tools/casos_pavimento.js', ent, sal], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0 or not os.path.exists(sal):
            falla(f'tools/casos_pavimento.js falló: {(r.stderr or r.stdout)[-800:]}')
            print(f'{len(fallas)} fallas')
            sys.exit(1)
        salida = {x['id']: x for x in json.load(open(sal, encoding='utf-8'))}
    for caso in lista:
        app = salida.get(caso['id'])
        if app is None:
            falla(f"{caso['id']}: falta en la salida")
            continue
        if caso['id'].startswith('mal-'):
            if app.get('ok') is not False or not app.get('errores'):
                falla(f"{caso['id']}: una entrada inválida debe dar ok = false con errores")
            continue
        if app.get('ok') is not True:
            falla(f"{caso['id']}: ok = {app.get('ok')} {app.get('errores')}")
            continue
        comparar(caso, app, referencia(caso))
    print(f'{len(lista)} casos, {len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
