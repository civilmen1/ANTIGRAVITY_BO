#!/usr/bin/env python3
"""Validador independiente de FRAVA Losa (tarea 108): losa en dos direcciones por coeficientes y método directo.
Lo escribe Claude; Codex no lo modifica.

Reimplementa desde `codex/fuentes/losa.md` (ACI 318-08 según el texto de NSR-10 Título C; §8 = cómo se combina) y lee
los coeficientes de `codex/fuentes/losa_metodo3_nsr10.csv`.
Unidades: luces en m, cargas en kN/m², momentos en kN·m/m (kN·m en el método directo), cortantes en kN/m, mm y mm²/m.

Contrato con la app: `node tools/casos_losa.js entrada.json salida.json` (lo escribe Codex).
  - Entrada: lista {id, tipo: 'panel' | 'directo', datos}.  Salida: lista {id, ok, errores, resultado}.
Uso: python3 tools/validar_losa.py   (desde apps/frava-losa) → termina con «N fallas».
"""
import csv
import json
import math
import os
import random
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
CSV = os.path.join(AQUI, '..', '..', '..', 'codex', 'fuentes', 'losa_metodo3_nsr10.csv')
ES = 200000.0
fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def cerca(a, b, rel=0.005, abs_=0.005):
    return isinstance(a, (int, float)) and not isinstance(a, bool) and abs(a - b) <= max(abs_, rel * abs(b))


class Invalido(ValueError):
    pass


def exige(cond, msg):
    if not cond:
        raise Invalido(msg)


def leer_tablas():
    t = {}
    with open(CSV, encoding='utf-8') as f:
        for fila in csv.DictReader(f, delimiter=';'):
            for caso in range(1, 10):
                v = fila['caso%d' % caso]
                t[(fila['tabla'], round(float(fila['m']), 2), fila['dir'], caso)] = None if v == '-' else float(v)
    return t


TABLAS = leer_tablas()
# Bordes continuos en cada dirección (ficha §2.2): 'a' = bordes largos, donde nace el momento de la luz corta.
CONTINUOS = {1: (0, 0), 2: (2, 2), 3: (0, 2), 4: (1, 1), 5: (2, 0), 6: (1, 0), 7: (0, 1), 8: (1, 2), 9: (2, 1)}


def coef(tabla, m, direccion, caso):
    """Interpolación lineal en m entre las filas de la tabla (criterio de la ficha §8.3)."""
    i = min(int(math.floor((m - 0.5) / 0.05 + 1e-9)), 9)
    m0 = round(0.5 + 0.05 * i, 2)
    m1 = round(m0 + 0.05, 2)
    v0, v1 = TABLAS[(tabla, m0, direccion, caso)], TABLAS[(tabla, m1, direccion, caso)]
    if v0 is None:
        return None
    return v0 + (v1 - v0) * (m - m0) / 0.05


def beta1(fc):
    return 0.85 if fc <= 28 else max(0.65, 0.85 - 0.05 * (fc - 28) / 7)


def franja(M, d, h, fc, fy, diam, asmin, smax):
    """Armado por metro de ancho para el momento M (kN·m/m)."""
    ab = math.pi * diam ** 2 / 4
    k = fy / (1.7 * fc * 1000)
    disc = d ** 2 - 4 * k * (M * 1e6 / 0.9) / fy
    if disc < 0:
        return {'M': M, 'd': d, 'AsReq': None, 'As': None, 's': None, 'cumple': False}
    req = (d - math.sqrt(disc)) / (2 * k)
    As = max(req, asmin)
    scal = 1000 * ab / As
    s = math.floor(min(scal, smax) / 10 + 1e-9) * 10
    if s < 10:
        return {'M': M, 'd': d, 'AsReq': req, 'As': As, 's': None, 'cumple': False}
    prov = 1000 * ab / s
    a = prov * fy / (0.85 * fc * 1000)
    c = a / beta1(fc)
    et = 0.003 * (d - c) / c
    ety = fy / ES
    phi = 0.65 if et <= ety else (0.9 if et >= 0.005 else 0.65 + (et - ety) * 0.25 / (0.005 - ety))
    pm = phi * prov * fy * (d - a / 2) / 1e6
    return {'M': M, 'd': d, 'AsReq': req, 'As': As, 'sCalculo': scal, 's': s, 'AsProvisto': prov, 'et': et, 'phiMn': pm,
            'cumple': pm >= M and et >= 0.004}


# ---------------------------------------------------------------- refuerzo de esquina (codex/fuentes/losa-esquinas.md, NSR-10 C.13.3.6)
ESQUINAS = {1: ['NE', 'NO', 'SE', 'SO'], 4: ['SO'], 6: ['SE', 'SO'], 7: ['NO', 'SO']}   # N es el borde largo de arriba; E, el corto derecho


def esquinas(caso, la, lb, MaPos, MbPos, dA, dB, arm, h, fc, fy, diam, asmin, smax):
    if caso not in ESQUINAS:
        return None
    M = max(MaPos, MbPos)
    r = {'cuales': ESQUINAS[caso], 'lado': lb / 5, 'M': M,
         'superiorA': franja(M, dA, h, fc, fy, diam, asmin, smax), 'superiorB': franja(M, dB, h, fc, fy, diam, asmin, smax)}
    ab = math.pi * diam ** 2 / 4
    for clave, dd, f in (('inferiorA', dA, arm['aPos']), ('inferiorB', dB, arm['bPos'])):
        q = franja(M, dd, h, fc, fy, diam, asmin, smax)
        panel_ = f.get('AsProvisto')
        x = {'M': M, 'd': dd, 'AsReq': q['AsReq'], 'As': q['As'], 'AsPanel': panel_, 'AsAdicional': None, 's': None, 'cumple': False}
        r[clave] = x
        if q['As'] is None or panel_ is None:
            continue
        x['AsAdicional'] = mas = max(0.0, q['As'] - panel_)
        total = panel_
        if mas > 1e-6:
            x['sCalculo'] = 1000 * ab / mas
            s = math.floor(min(x['sCalculo'], smax) / 10 + 1e-9) * 10
            if s < 10:
                continue
            x['s'], total = s, panel_ + 1000 * ab / s
        a = total * fy / (0.85 * fc * 1000)
        c = a / beta1(fc)
        et, ety = 0.003 * (dd - c) / c, fy / ES
        phi = 0.65 if et <= ety else (0.9 if et >= 0.005 else 0.65 + (et - ety) * 0.25 / (0.005 - ety))
        pm = phi * total * fy * (dd - a / 2) / 1e6
        x.update(AsProvisto=total, et=et, phiMn=pm, cumple=pm >= M and et >= 0.004)
    r['cumple'] = all(r[k]['cumple'] for k in CAPAS)
    return r


CAPAS = ('superiorA', 'superiorB', 'inferiorA', 'inferiorB')


# ---------------------------------------------------------------- panel por coeficientes (§2, §4, §5, §8)
def panel(d):
    la, lb, caso, h = d['la'], d['lb'], d['caso'], d['h']
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    rec, diam = d.get('recubrimiento', 20), d.get('diametro', 10)
    cm, cv = d.get('cargaMuerta', 0), d['cargaViva']
    gam, fD, fL = d.get('pesoHormigon', 24), d.get('factorMuerta', 1.2), d.get('factorViva', 1.6)
    exige(caso in CONTINUOS, 'el caso de bordes debe ser un entero de 1 a 9')
    for v in (la, lb, h, rec, diam, gam, fD, fL):
        exige(v > 0, 'los datos deben ser positivos')
    exige(cm >= 0 and cv >= 0, 'las cargas no pueden ser negativas')
    exige(17 <= fc <= 70 and 280 <= fy <= 550 and 8 <= diam <= 25, 'material fuera de rango')
    exige(la <= lb, 'la debe ser la luz libre corta')
    m = la / lb
    exige(m >= 0.5, 'con la/lb menor que 0,5 la losa trabaja en una dirección')
    dA = h - rec - diam / 2
    dB = dA - diam
    exige(dB > 0, 'el espesor no alcanza para el recubrimiento y las barras')
    pp = gam * h / 1000
    qDu, qLu = fD * (pp + cm), fL * cv
    qu = qDu + qLu
    c = {'CaNeg': coef('C.13.9-1', m, 'a', caso), 'CbNeg': coef('C.13.9-1', m, 'b', caso),
         'CaPosD': coef('C.13.9-2', m, 'a', caso), 'CbPosD': coef('C.13.9-2', m, 'b', caso),
         'CaPosL': coef('C.13.9-3', m, 'a', caso), 'CbPosL': coef('C.13.9-3', m, 'b', caso),
         'qa': coef('C.13.9-4', m, 'a', caso), 'qb': coef('C.13.9-4', m, 'b', caso)}
    na, nb = CONTINUOS[caso]
    MaPos = (c['CaPosD'] * qDu + c['CaPosL'] * qLu) * la ** 2
    MbPos = (c['CbPosD'] * qDu + c['CbPosL'] * qLu) * lb ** 2
    mom = {'MaNeg': c['CaNeg'] * qu * la ** 2 if na else None, 'MbNeg': c['CbNeg'] * qu * lb ** 2 if nb else None,
           'MaPos': MaPos, 'MbPos': MbPos,
           'MaNegDiscontinuo': MaPos / 3 if na < 2 else None, 'MbNegDiscontinuo': MbPos / 3 if nb < 2 else None}
    cuantia = 0.0020 if fy < 420 else max(0.0014, 0.0018 * 420 / fy)
    asmin, smax = cuantia * 1000 * h, min(2 * h, 450)
    arm = {}
    for clave, M, dd in (('aNeg', mom['MaNeg'], dA), ('aPos', MaPos, dA), ('aNegDiscontinuo', mom['MaNegDiscontinuo'], dA),
                         ('bNeg', mom['MbNeg'], dB), ('bPos', MbPos, dB), ('bNegDiscontinuo', mom['MbNegDiscontinuo'], dB)):
        arm[clave] = None if M is None else franja(M, dd, h, fc, fy, diam, asmin, smax)
    rf = min(math.sqrt(fc), 8.3)
    cor = {'Vua': c['qa'] * qu * la / 2, 'Vub': c['qb'] * qu * lb / 2,
           'phiVca': 0.75 * 0.17 * rf * dA, 'phiVcb': 0.75 * 0.17 * rf * dB}
    cor['cumple'] = cor['Vua'] <= cor['phiVca'] and cor['Vub'] <= cor['phiVcb']
    hmin = max(90.0, lb * 1000 * (0.8 + fy / 1400) / (36 + 9 * lb / la))
    r = {'m': m, 'pesoPropio': pp, 'qDu': qDu, 'qLu': qLu, 'qu': qu, 'coeficientes': c, 'momentos': mom, 'dA': dA, 'dB': dB,
         'AsMin': asmin, 'sMax': smax, 'armado': arm, 'cortante': cor,
         'cargaVigaLarga': c['qa'] * qu * la / 2, 'cargaVigaCorta': max(c['qb'] * qu * lb / 2, qu * la / 3),
         'hMinimo': hmin, 'cumpleEspesor': h >= hmin}
    esq = r['esquinas'] = esquinas(caso, la, lb, MaPos, MbPos, dA, dB, arm, h, fc, fy, diam, asmin, smax)
    r['cumple'] = r['cumpleEspesor'] and cor['cumple'] and all(f['cumple'] for f in arm.values() if f) and (esq is None or esq['cumple'])
    return r


# ---------------------------------------------------------------- método directo, losa sin vigas (§3, §8)
EXTREMO = {'noRestringido': (0.75, 0.63, 0.0), 'sinVigaDeBorde': (0.70, 0.52, 0.26),
           'conVigaDeBorde': (0.70, 0.50, 0.30), 'restringido': (0.65, 0.35, 0.65)}


def directo(d):
    qu, l1, l2, ln = d['qu'], d['l1'], d['l2'], d['ln']
    vano, borde, bt = d.get('vano', 'interior'), d.get('bordeExterior', 'sinVigaDeBorde'), d.get('betaT', 0)
    exige(qu > 0 and l1 > 0 and l2 > 0 and ln > 0, 'los datos deben ser positivos')
    exige(ln <= l1, 'la luz libre no puede superar la luz entre ejes')
    exige(0.5 <= l2 / l1 <= 2, 'la relación entre luces debe estar entre 0,5 y 2 (C.13.6.1.2)')
    exige(vano in ('interior', 'extremo') and borde in EXTREMO and bt >= 0, 'opción no válida')
    lne = max(ln, 0.65 * l1)
    Mo = qu * l2 * lne ** 2 / 8
    ni, po, ne = (0.65, 0.35, None) if vano == 'interior' else EXTREMO[borde]
    tot = {'negInterior': ni * Mo, 'positivo': po * Mo, 'negExterior': None if ne is None else ne * Mo}
    pct = {'negInterior': 0.75, 'positivo': 0.60, 'negExterior': 1.0 - 0.25 * min(bt, 2.5) / 2.5}
    col = {k: None if v is None else pct[k] * v for k, v in tot.items()}
    cen = {k: None if v is None else v - col[k] for k, v in tot.items()}
    ancho = 2 * 0.25 * min(l1, l2)
    return {'lnEfectiva': lne, 'Mo': Mo, 'momentos': tot, 'anchoFranjaColumna': ancho, 'anchoFranjaCentral': l2 - ancho,
            'franjaColumna': col, 'franjaCentral': cen}


FUNCS = {'panel': panel, 'directo': directo}


def referencia(caso):
    try:
        return FUNCS[caso['tipo']](caso['datos'])
    except Invalido:
        return None


# ---------------------------------------------------------------- casos
def casos():
    rnd = random.Random(108)
    base = {'la': 4.0, 'lb': 5.0, 'caso': 2, 'h': 150, 'fc': 25, 'cargaMuerta': 1.5, 'cargaViva': 3.0}
    cs = [{'id': 'pan-base', 'tipo': 'panel', 'datos': base},
          {'id': 'pan-cuadrado', 'tipo': 'panel', 'datos': dict(base, la=5.0, caso=1)},
          {'id': 'pan-limite', 'tipo': 'panel', 'datos': dict(base, la=3.0, lb=6.0, caso=4)},
          {'id': 'pan-delgada', 'tipo': 'panel', 'datos': dict(base, h=100)},
          {'id': 'pan-pesada', 'tipo': 'panel', 'datos': dict(base, la=6.0, lb=7.0, h=120, cargaViva=25, caso=1)},
          {'id': 'pan-una-direccion', 'tipo': 'panel', 'datos': dict(base, la=2.0)},
          {'id': 'pan-luces-cambiadas', 'tipo': 'panel', 'datos': dict(base, la=6.0)},
          {'id': 'pan-caso-mal', 'tipo': 'panel', 'datos': dict(base, caso=10)},
          {'id': 'pan-carga-mal', 'tipo': 'panel', 'datos': dict(base, cargaViva=-1)},
          {'id': 'dir-interior', 'tipo': 'directo', 'datos': {'qu': 14, 'l1': 5.0, 'l2': 5.0, 'ln': 4.6}},
          {'id': 'dir-extremo', 'tipo': 'directo', 'datos': {'qu': 12, 'l1': 6.0, 'l2': 5.0, 'ln': 5.5, 'vano': 'extremo'}},
          {'id': 'dir-ln-corta', 'tipo': 'directo', 'datos': {'qu': 12, 'l1': 6.0, 'l2': 5.0, 'ln': 3.0}},
          {'id': 'dir-relacion', 'tipo': 'directo', 'datos': {'qu': 12, 'l1': 3.0, 'l2': 7.0, 'ln': 2.6}},
          {'id': 'dir-borde-mal', 'tipo': 'directo', 'datos': {'qu': 12, 'l1': 6, 'l2': 5, 'ln': 5.5, 'vano': 'extremo',
                                                               'bordeExterior': 'otro'}}]
    for caso in range(1, 10):
        for k in range(8):
            lb = round(rnd.uniform(3.0, 8.0), 2)
            la = lb if k == 0 else round(lb * rnd.uniform(0.5, 1.0) + 0.005, 2)
            la = min(la, lb)
            cs.append({'id': 'pan-c%d-%d' % (caso, k), 'tipo': 'panel', 'datos': {
                'la': la, 'lb': lb, 'caso': caso, 'h': rnd.choice([120, 150, 180, 200, 250]),
                'fc': rnd.choice([21, 25, 28]), 'fy': rnd.choice([420, 420, 500, 280]),
                'diametro': rnd.choice([8, 10, 12]), 'cargaMuerta': round(rnd.uniform(0, 3), 1),
                'cargaViva': round(rnd.uniform(1.5, 10), 1)}})
    for k in range(30):
        l1 = round(rnd.uniform(4, 8), 1)
        d = {'qu': round(rnd.uniform(8, 20), 1), 'l1': l1, 'l2': round(l1 * rnd.uniform(0.55, 1.9), 1),
             'ln': round(l1 - rnd.uniform(0.3, 0.6), 2), 'vano': rnd.choice(['interior', 'extremo', 'extremo'])}
        if d['vano'] == 'extremo':
            d['bordeExterior'] = rnd.choice(sorted(EXTREMO))
            d['betaT'] = rnd.choice([0, 0, 1.0, 2.5, 4.0])
        cs.append({'id': 'dir-%02d' % k, 'tipo': 'directo', 'datos': d})
    return cs


def autoprueba():
    """Caso de regresión de la ficha §6 y controles de las tablas."""
    ok = True

    def igual(nombre, v, esp, rel=1e-6):
        nonlocal ok
        if not cerca(v, esp, rel, 1e-6):
            ok = False
            falla('autoprueba %s: %.5f, se esperaba %.5f' % (nombre, v, esp))
    # Panel caso 2 de 4 × 5 m con qDu = 6 y qLu = 8 kN/m²: se arma con factores 1 y sin peso propio.
    r = panel({'la': 4.0, 'lb': 5.0, 'caso': 2, 'h': 150, 'pesoHormigon': 1e-9, 'cargaMuerta': 6.0, 'cargaViva': 8.0,
               'factorMuerta': 1, 'factorViva': 1})
    for k, esp in (('MaNeg', 14.56), ('MbNeg', 9.45), ('MaPos', 7.744), ('MbPos', 5.050)):
        igual(k, r['momentos'][k], esp)
    igual('carga en a', r['coeficientes']['qa'] * r['qu'], 9.94)
    igual('carga en b', r['coeficientes']['qb'] * r['qu'], 4.06)
    igual('h (C.9-13)', r['hMinimo'], 116.4, 5e-4)
    igual('Mo', directo({'qu': 14, 'l1': 5.0, 'l2': 5.0, 'ln': 4.6})['Mo'], 185.15)
    igual('interpolación', coef('C.13.9-1', 0.825, 'a', 2), 0.0625)
    for m10 in range(10, 21):
        for caso in range(1, 10):
            m = m10 / 20
            igual('qa + qb', coef('C.13.9-4', m, 'a', caso) + coef('C.13.9-4', m, 'b', caso), 1.0)
            if (coef('C.13.9-1', m, 'a', caso) is not None) != (CONTINUOS[caso][0] > 0) or \
               (coef('C.13.9-1', m, 'b', caso) is not None) != (CONTINUOS[caso][1] > 0):
                ok = False
                falla('autoprueba: bordes continuos del caso %d' % caso)
    return ok


CAMPOS_FRANJA = ['M', 'd', 'AsReq', 'As', 'sCalculo', 'AsProvisto', 'phiMn']


def casi(a, b):
    return abs(a - b) <= 0.005 * max(abs(b), 1e-9)


def comparar_dic(pid, nombre, app, ref, claves=None):
    app = app or {}
    for k in claves or ref:
        if k not in ref or isinstance(ref[k], (bool, dict)):
            continue
        if ref[k] is None:
            if app.get(k) is not None:
                falla('%s: %s.%s debe ser null' % (pid, nombre, k))
        elif not cerca(app.get(k), ref[k], 0.005, 1e-4):
            falla('%s: %s.%s = %s, esperado %.6g' % (pid, nombre, k, app.get(k), ref[k]))


def comparar(caso, app, ref):
    pid = caso['id']
    if caso['tipo'] == 'directo':
        comparar_dic(pid, 'resultado', app, ref)
        for k in ('momentos', 'franjaColumna', 'franjaCentral'):
            comparar_dic(pid, k, app.get(k), ref[k])
        return
    comparar_dic(pid, 'resultado', app, ref)
    for k in ('coeficientes', 'momentos'):
        comparar_dic(pid, k, app.get(k), ref[k])
    limite = casi(caso['datos']['h'], ref['hMinimo'])
    if not limite and app.get('cumpleEspesor') != ref['cumpleEspesor']:
        falla('%s: cumpleEspesor = %s' % (pid, app.get('cumpleEspesor')))
    cor, cor_app = ref['cortante'], app.get('cortante') or {}
    comparar_dic(pid, 'cortante', cor_app, cor)
    if casi(cor['Vua'], cor['phiVca']) or casi(cor['Vub'], cor['phiVcb']):
        limite = True
    elif cor_app.get('cumple') != cor['cumple']:
        falla('%s: cortante.cumple = %s' % (pid, cor_app.get('cumple')))
    esq, esq_app = ref['esquinas'], app.get('esquinas')
    pares = [('armado.' + k, f, (app.get('armado') or {}).get(k)) for k, f in ref['armado'].items()]
    if esq is not None:
        if not isinstance(esq_app, dict):
            falla('%s: falta esquinas' % pid)
            return
        if sorted(esq_app.get('cuales') or []) != esq['cuales']:
            falla('%s: esquinas.cuales = %s, esperado %s' % (pid, esq_app.get('cuales'), esq['cuales']))
        comparar_dic(pid, 'esquinas', esq_app, esq, ['lado', 'M'])
        pares += [('esquinas.' + k, esq[k], esq_app.get(k)) for k in CAPAS]
    antes = len(fallas)
    for clave, f, fa in pares:
        if f is None:
            if fa is not None:
                falla('%s: %s debe ser null' % (pid, clave))
            continue
        if not isinstance(fa, dict):
            falla('%s: falta %s' % (pid, clave))
            continue
        comparar_dic(pid, clave, fa, f, CAMPOS_FRANJA + ['AsPanel', 'AsAdicional'])
        if f.get('s') is None:
            if fa.get('s') is not None:
                falla('%s: %s.s debe ser null' % (pid, clave))
        else:
            x = min(f['sCalculo'], ref['sMax']) / 10
            if abs(x - round(x)) > 1e-3 and fa.get('s') != f['s']:
                falla('%s: %s.s = %s, esperado %d' % (pid, clave, fa.get('s'), f['s']))
        junto = f.get('phiMn') is not None and (casi(f['phiMn'], f['M']) or casi(f['et'], 0.004))
        limite = limite or junto
        if not junto and fa.get('cumple') != f['cumple']:
            falla('%s: %s.cumple = %s' % (pid, clave, fa.get('cumple')))
    if esq is not None and not limite and len(fallas) == antes and esq_app.get('cumple') != esq['cumple']:
        falla('%s: esquinas.cumple = %s' % (pid, esq_app.get('cumple')))
    if not limite and app.get('cumple') != ref['cumple']:
        falla('%s: cumple = %s, esperado %s' % (pid, app.get('cumple'), ref['cumple']))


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
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_losa.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_losa.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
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
