#!/usr/bin/env python3
"""Validador independiente de la zapata medianera con viga de enlace (tarea 207).
Lo escribe Claude; Codex no lo modifica. Fuente: `codex/fuentes/zapata-medianera.md`.

Revisa el cálculo (`tools/casos_zapata.js`, tipo 'medianera'), las cantidades del costo (tipo 'costos-diseno',
origen 'medianera'), la planilla y la lámina (`tools/planos_zapata.js`) y las memorias (`tools/memorias_zapata.js`).
Mientras `src/calc/medianera.js` no exista, solo corre la autoprueba.
Unidades: kN, kN·m, m, kPa; f'c y fy en MPa; barras y recubrimientos en mm.
Uso: python3 tools/validar_zapata_medianera.py → termina con «N fallas».
"""
import csv
import importlib.util
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_zapata as v1  # noqa: E402
import validar_zapata_v2 as v2  # noqa: E402

_spec = importlib.util.spec_from_file_location('validar_viga', os.path.join(APP, '..', 'frava-viga', 'tools', 'validar_viga.py'))
viga = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(viga)
exige, falla, fallas = v1.exige, v1.falla, v1.fallas
DIVISOR = {'DES': 20, 'DMO': 30, 'DMI': 40}


def gancho(disp, db, fc, fy, cc, alto):
    """C.15.13.2 y C.12.5: desarrolla fy completa; no se reduce por acero en exceso."""
    ldh = max(150.0, 8 * db, 0.24 * fy / v1.raiz(fc) * db * (0.7 if cc >= 65 else 1.0))
    cabe = (16 if db <= 25 else 17) * db <= alto
    return dict(disponible=disp, ldh=ldh, cabe=cabe, cumple=disp >= ldh and cabe)


def medianera(d):
    B1, L1, h1, a1, B2, L2, h2, s, bv, hv = (d[k] for k in ('B1', 'L1', 'h1', 'a1', 'B2', 'L2', 'h2', 's', 'bv', 'hv'))
    c1x, c1y, c2x, c2y = d['c1x'], d['c1y'], d['c2x'], d['c2y']
    PD1, PL1, PD2, PL2, qadm = d['PD1'], d.get('PL1', 0), d['PD2'], d.get('PL2', 0), d['qadm']
    Df, gs, gc = d.get('Df', hv), d.get('gammaSuelo', 18), d.get('gammaHormigon', 24)
    for v in (B1, L1, h1, a1, B2, L2, h2, s, bv, hv, c1x, c1y, c2x, c2y, PD1, PD2, qadm, gs, gc):
        exige(v > 0, 'datos positivos')
    fc, fy, rec, db = v2.materiales(d, h1)
    fcc = d.get('fcColumna', fc)
    recv, est, dbv = d.get('recubrimientoViga', 60), d.get('estribo', 10), d.get('diametroViga', 20)
    exige(fcc > 0 and recv > 0 and est > 0 and 10 <= dbv <= 32, 'viga fuera de rango')
    clase = d.get('disipacion', 'DES')
    exige(clase in DIVISOR, 'disipación desconocida')
    exige(PL1 >= 0 and PL2 >= 0 and Df >= hv, 'cargas vivas no negativas; Df cubre la viga')
    exige(hv >= max(h1, h2) - 1e-9, 'la viga es al menos tan alta como las zapatas')
    exige(a1 >= c1x / 2 - 1e-9 and a1 + c1x / 2 < B1, 'columna 1 dentro de la zapata')
    exige(c1y <= bv + 1e-9 and bv < L1 and bv < L2, 'la viga recibe la columna 1 y cabe en las zapatas')
    e = B1 / 2 - a1
    exige(e > 1e-9, 'sin excentricidad: no es medianera')
    Lc = s + a1 - B1 - B2 / 2
    exige(Lc > 1e-9, 'las zapatas se tocan: use la combinada')
    d1, dsec = h1 * 1000 - rec - db / 2, h1 * 1000 - rec - 1.5 * db
    exige(dsec > 0, 'la altura no alcanza')
    Wv = gc * bv * hv * Lc
    W1 = gc * (B1 * L1 * h1 + bv * (hv - h1) * B1) + gs * (B1 * (L1 - bv) * (Df - h1) + bv * B1 * (Df - hv))
    f = s / (s - e)
    Ps = PD1 + PL1
    R1 = Ps * f
    q1 = (R1 + Wv / 2 + W1) / (B1 * L1)
    r = dict(e=e, Lc=Lc, Wv=Wv, W1=W1, R1=R1, DeltaR=R1 - Ps, R2=PD2 + PL2 - (R1 - Ps), q1=q1, cumplePresion1=q1 <= qadm,
             rigidez=dict(minimo=s / DIVISOR[clase], provisto=max(bv, hv), cumple=max(bv, hv) >= s / DIVISOR[clase] - 1e-9))
    sup = dict(b=bv * 1000, h=hv * 1000, fc=fc, fy=fy, recubrimiento=recv, estribo=est, diametro=dbv)
    inf = dict(sup, recubrimiento=rec + db)                     # el acero de la zapata exterior pasa por debajo
    dv = viga.seccion(sup)[-1]
    viga.seccion(inf)
    Ms = Mi = Vu = quz = dRu = Pu1 = 0.0
    cara = a1 + c1x / 2
    for _, fd, fl in v2.COMBOS:
        P = fd * PD1 + fl * PL1
        R = P * f
        w = R / B1
        xm = max(P / w, cara)
        Ms = max(Ms, P * (xm - a1) - w * xm ** 2 / 2)
        Mi = max(Mi, w * (a1 - c1x / 2) ** 2 / 2, fd * Wv * Lc / 8)
        V = [R - P + fd * Wv / 2]
        for x in (cara + dv / 1000, a1 - c1x / 2 - dv / 1000):
            if 0 < x <= B1:
                V.append(abs(w * x - (P if x > a1 else 0)))
        Vu = max(Vu, *V)
        quz = max(quz, (R + fd * Wv / 2) / (B1 * L1))
        dRu, Pu1 = max(dRu, R - P), max(Pu1, P)
    r['levantamiento'] = dict(demanda=dRu, disponible=0.9 * PD2, cumple=dRu <= 0.9 * PD2)
    claves = ('d', 'AsMin', 'AsReq', 'As', 'barras', 'AsProvisto', 'et', 'phiMn', 'separacion', 'cumple')

    def flex(datos, Mu):
        x = viga.flexion(dict(datos, Mu=Mu))
        if x.get('barras') and not x['cumpleFisuracion'] and x['sMaxFisuracion'] > 0:   # C.10.6.4: más barras, no más área
            util = x['separacion'] * (x['barras'] - 1)
            x = viga.flexion(dict(datos, Mu=Mu, barras=v1.techo(util / x['sMaxFisuracion']) + 1))
        return dict({k: x[k] for k in claves if k in x}, Mu=Mu)
    c = viga.cortante(dict(sup, Vu=Vu))
    tope = math.floor(min(bv * 500, hv * 500, 300) / 10 + 1e-9) * 10
    sep = min(tope, c['s'] or tope)
    exige(sep >= 10, 'estribos')
    cc = recv + est
    alto = hv * 1000 - 2 * cc
    vg = dict(superior=flex(sup, Ms), inferior=flex(inf, Mi),
              cortante=dict(Vu=Vu, phiVc=c['phiVc'], Vs=c['Vs'], sAmarre=tope, s=sep, cumple=c['cumple']),
              anclajeExterior=gancho(cara * 1000 - cc, dbv, fc, fy, cc, alto),
              anclajeInterior=gancho(c2x * 1000 - cc, dbv, fc, fy, cc, alto))
    r['viga'] = vg
    a = (L1 - bv) / 2
    pv = 0.75 * v1.vc_una_direccion(fc, B1 * 1000, d1)
    vz = quz * B1 * max(0.0, a - d1 / 1000)
    fl1 = v2.armado(quz * B1 * a ** 2 / 2, B1, d1, h1, fc, fy, rec, db)
    sec = v2.armado(0, L1, dsec, h1, fc, fy, rec, db)
    z = dict(qu=quz, vuelo=a, d=d1, cortante=dict(Vu=vz, phiVc=pv, cumple=vz <= pv), flexion=fl1,
             secundario={k: sec[k] for k in ('AsMin', 'As', 'barras', 'separacion')},
             anclaje=v1.anclaje(fl1['AsReq'], fl1['barras'], a * 1000 - rec, db, h1, rec, fc, fy),
             aplastamiento=v1.aplastamiento(Pu1, c1x, c1y, hv, fc, fcc, 2 * min(a1, B1 - a1) / c1x, bv / c1y),
             pasadores=v1.pasadores(d, 0.005 * c1x * c1y * 1e6, hv * 1000 - rec, max(db, dbv), fc, fcc, fy),
             cumpleAltura=dsec >= 150)
    r['zapata1'] = z
    sobre = (gc - gs) * bv * (hv - h2) * (B2 - c2x) / 2          # la viga reemplaza relleno sobre la zapata interior
    comunes = {k: d[k] for k in ('qadm', 'fc', 'fy', 'fcColumna', 'recubrimiento', 'diametro', 'diametroPasador',
                                 'gammaSuelo', 'gammaHormigon') if k in d}
    r['interior'] = v1.zapata(dict(comunes, B=B2, L=L2, h=h2, cx=c2x, cy=c2y, Df=Df, PD=PD2 + Wv / 2 + sobre, PL=PL2))
    r['cumple'] = all([r['cumplePresion1'], r['rigidez']['cumple'], r['levantamiento']['cumple'], r['interior']['cumple'],
                       z['cumpleAltura']] + [z[k]['cumple'] for k in ('cortante', 'flexion', 'anclaje', 'aplastamiento', 'pasadores')]
                      + [vg[k]['cumple'] for k in ('superior', 'inferior', 'cortante', 'anclajeExterior', 'anclajeInterior')])
    return r


def referencia(d):
    try:
        return medianera(d)
    except (v1.Invalido, viga.Invalido, KeyError, TypeError, ZeroDivisionError):
        return None


BASE = dict(B1=1.6, L1=3.0, h1=0.5, a1=0.2, c1x=0.4, c1y=0.4, B2=2.6, L2=2.6, h2=0.6, c2x=0.5, c2y=0.5, s=5.0, bv=0.5, hv=0.9,
            PD1=500, PL1=250, PD2=800, PL2=450, qadm=230, Df=1.5, fc=25, fy=420, recubrimiento=75, diametro=16,
            recubrimientoViga=60, diametroViga=20, estribo=10, diametroPasador=16, disipacion='DES')


def casos():
    c = []

    def add(i, **k):
        d = dict(BASE, **k)
        c.append(dict(id=i, tipo='medianera', datos={q: v for q, v in d.items() if v is not None}))
    add('med-base')
    add('med-minimos', Df=None, recubrimiento=None, diametro=None, recubrimientoViga=None, diametroViga=None, estribo=None,
        diametroPasador=None, disipacion=None)
    for i, k in (('volada', dict(a1=0.5)), ('levanta', dict(PD2=60, PL2=40, B1=2.2)), ('flexible', dict(hv=0.6, s=8.0)),
                 ('dmo', dict(hv=0.6, s=8.0, disipacion='DMO')), ('dmi', dict(hv=0.6, s=8.0, disipacion='DMI')),
                 ('presion', dict(qadm=150)), ('corta', dict(s=3.2)), ('fy280', dict(fy=280)), ('fy500', dict(fy=500)),
                 ('alta', dict(hv=1.2)), ('gancho', dict(diametroViga=25, c1x=0.3, a1=0.15)), ('lateral65', dict(recubrimientoViga=50)),
                 ('delgada', dict(h1=0.3)), ('esbelta', dict(h1=0.25, h2=0.35)), ('columnaFuerte', dict(fcColumna=35)),
                 ('columnaDebil', dict(fcColumna=17)), ('sinViva', dict(PL1=0, PL2=0)), ('estribo', dict(PD1=1100, PL1=600, L1=5.0)),
                 ('insuficiente', dict(PD1=2500, PL1=1500, hv=0.6, bv=0.4)), ('mal-toca', dict(s=2.6)), ('mal-eje', dict(a1=0.8)),
                 ('mal-lindero', dict(a1=0.1)), ('mal-viga', dict(bv=0.3)), ('mal-altura', dict(hv=0.4)), ('mal-df', dict(Df=0.7)),
                 ('mal-clase', dict(disipacion='X')), ('mal-viva', dict(PL1=-1)), ('mal-fc', dict(fc=14)), ('mal-barra', dict(diametroViga=36))):
        add('med-' + i, **k)
    rnd = random.Random(207)
    for i in range(70):
        c1, c2 = rnd.choice([0.3, 0.4, 0.5]), rnd.choice([0.4, 0.5, 0.6])
        P1, P2, q = rnd.choice([250, 400, 600]), rnd.choice([500, 800, 1100]), rnd.choice([150, 200, 300])
        B1 = rnd.choice([1.2, 1.5, 1.8, 2.2])
        lado = round(math.sqrt(1.6 * P2 / q) * rnd.choice([1.1, 1.2]) + 0.05, 1)
        add('az-med-%02d' % i, c1x=c1, c1y=c1, a1=c1 / 2 + rnd.choice([0, 0, 0.05]), c2x=c2, c2y=c2, B1=B1,
            L1=round(1.5 * P1 * rnd.choice([1.25, 1.5]) / q / B1 + 0.05, 1), h1=rnd.choice([0.4, 0.5, 0.6]), B2=lado, L2=lado,
            h2=rnd.choice([0.5, 0.6, 0.7]), s=rnd.choice([4.0, 5.0, 6.0, 7.0]), bv=rnd.choice([0.5, 0.6]),
            hv=rnd.choice([0.7, 0.9, 1.0]), PD1=P1, PL1=P1 / 2, PD2=P2, PL2=0.6 * P2, qadm=q, fc=rnd.choice([21, 25, 28]),
            diametro=rnd.choice([12, 16, 20]), diametroViga=rnd.choice([16, 20, 25]), Df=rnd.choice([1.2, 1.5, 2.0]))
    return c


def casi(a, b):
    return a is not None and b is not None and abs(a - b) <= 0.005 * max(abs(a), abs(b), 1e-9)


def al_limite(r):
    if any(casi(r.get(a), r.get(b)) for a, b in (('Vu', 'phiVc'), ('Mu', 'phiMn'), ('disponible', 'ldh'), ('disponible', 'ld'),
                                                 ('disponible', 'ldc'), ('demanda', 'disponible'))):
        return True
    return any(al_limite(v) for v in r.values() if isinstance(v, dict))


def comparar(etq, a, r, limite):
    if not isinstance(a, dict):
        return falla('%s: falta el bloque' % etq)
    for k, v in r.items():
        w, n = a.get(k), '%s.%s' % (etq, k)
        if isinstance(v, dict):
            comparar(n, w, v, limite)
        elif v is None:
            if w is not None:
                falla(n + ' debe ser null')
        elif isinstance(v, bool):
            if not limite and w is not v:
                falla('%s = %s, esperado %s' % (n, w, v))
        elif isinstance(v, str):
            if w != v and not limite:
                falla('%s = «%s», esperado «%s»' % (n, w, v))
        elif not v1.cerca(w, v, 0.005, 0.002):
            falla('%s = %s, esperado %.6g' % (n, w, v))


def autoprueba():
    def igual(n, a, b):
        if abs(a - b) > 1e-6 * max(1, abs(b)):
            falla('autoprueba %s: %.6g, esperado %.6g' % (n, a, b))
    r = medianera(BASE)
    # a mano: e = 0.6; R1 = 750·5/4.4 = 852.27; ΔR = 102.27; Lc = 5 + 0.2 − 1.6 − 1.3 = 2.3; Wv = 24·0.5·0.9·2.3 = 24.84
    igual('e', r['e'], 0.6)
    igual('R1', r['R1'], 750 * 5 / 4.4)
    igual('Lc', r['Lc'], 2.3)
    igual('Wv', r['Wv'], 24.84)
    # equilibrio vertical y momento nulo en el eje de la columna 2, integrando el diagrama de la viga
    igual('fuerzas', r['R1'] + r['R2'], 750 + 1250)
    P, w, n = 1000.0, 1000 * 5 / 4.4 / 1.6, 200000
    V = [(w * min(x, 1.6) - (P if x > 0.2 else 0)) for x in ((i + .5) * 5.2 / n for i in range(n))]
    M, pico = 0.0, 0.0
    for v in V:
        M -= v * 5.2 / n
        pico = max(pico, M)
    igual('cierre', round(M, 1), 0)
    Mu = r['viga']['superior']['Mu']                              # 1.2·500 + 1.6·250 = 1000 kN
    if abs(pico - Mu) > 0.5:
        falla('autoprueba momento: %.2f, integrado %.2f' % (Mu, pico))


def node(guion, *args):
    return subprocess.run(['node', os.path.join(AQUI, guion), *args], capture_output=True, text=True, cwd=APP)


def cantidades(d):
    B1, L1, h1, B2, L2, h2, bv, hv = (d[k] for k in ('B1', 'L1', 'h1', 'B2', 'L2', 'h2', 'bv', 'hv'))
    Lc = d['s'] + d['a1'] - B1 - B2 / 2
    lateral = hv * Lc + (hv - h1) * B1 + (hv - h2) * (B2 + d['c2x']) / 2
    return dict(hormigon=B1 * L1 * h1 + B2 * L2 * h2 + bv * lateral,
                encofrado=2 * (B1 + L1) * h1 + 2 * (B2 + L2) * h2 + 2 * lateral,
                excavacion=(B1 * L1 + B2 * L2 + bv * Lc) * d.get('Df', hv))


def documentos(tmp, refs, cs):
    pedidos = ['med-base', 'med-dmi', 'med-presion']
    lista = [dict(c, proyecto='Edificio de prueba') for c in cs if c['id'] in pedidos]
    ent, carpeta = os.path.join(tmp, 'planos.json'), os.path.join(tmp, 'planos')
    json.dump(lista, open(ent, 'w'))
    p = node('planos_zapata.js', ent, carpeta)
    if p.returncode:
        return falla('planos_zapata.js: ' + (p.stderr or p.stdout)[-300:])
    import validar_planos_zapata as p1
    import ezdxf
    for c in lista:
        d, ref, i = c['datos'], refs[c['id']], c['id']
        filas = list(csv.reader(open(os.path.join(carpeta, i + '-aceros.csv'), encoding='utf-8-sig')))
        por = {f[0]: f for f in filas[1:]}
        cc = d['recubrimientoViga'] + d['estribo']
        luz = d['a1'] + d['s'] + d['c2x'] / 2
        z = ref['zapata1']
        esperadas = [('Viga superior', d['diametroViga'], ref['viga']['superior']['barras'], p1.largo_barra(luz, cc, d['diametroViga'], 'gancho', 'gancho')),
                     ('Viga inferior', d['diametroViga'], ref['viga']['inferior']['barras'], p1.largo_barra(luz, cc, d['diametroViga'], 'gancho', 'gancho')),
                     ('Zapata 1 · transversal', d['diametro'], z['flexion']['barras'],
                      p1.largo_barra(d['L1'], d['recubrimiento'], d['diametro'], z['anclaje']['tipo'], z['anclaje']['tipo'])),
                     ('Zapata 1 · longitudinal', d['diametro'], z['secundario']['barras'],
                      p1.largo_barra(d['B1'], d['recubrimiento'], d['diametro'], None, None))]
        for pos, db, n, lg in esperadas:
            f = por.get(pos)
            if f is None:
                falla('%s: falta en la planilla «%s»' % (i, pos))
                continue
            v = [float(x.replace(',', '.')) for x in f[1:] if re.fullmatch(r'-?\d+([.,]\d+)?', x)]
            if not any(abs(x - db) < 1e-6 for x in v) or not any(abs(x - n) < 1e-6 for x in v) or not any(abs(x - lg) < 0.011 for x in v):
                falla('%s: «%s» debe ser %d Ø%g de %.2f m; dice %s' % (i, pos, n, db, lg, f))
        for pos in ('Estribos', 'Zapata 2 · X', 'Zapata 2 · Y', 'Pasadores C1', 'Pasadores C2'):
            if pos not in por:
                falla('%s: falta en la planilla «%s»' % (i, pos))
        doc = ezdxf.readfile(os.path.join(carpeta, i + '-zapata.dxf'))
        if doc.audit().errors:
            falla(i + ': el DXF tiene errores de auditoría')
        tx = ' | '.join(e.dxf.text if e.dxftype() == 'TEXT' else e.text for e in doc.modelspace() if e.dxftype() in ('TEXT', 'MTEXT'))
        for t in ('PLANTA', 'CORTE A-A', 'VISTA ISOMÉTRICA', 'LINDERO', 'Cumple' if ref['cumple'] else 'No cumple',
                  '%.2f' % d['s'], '%.2f' % d['hv'], 'c/%g cm' % (ref['viga']['cortante']['s'] / 10)):
            if t.lower() not in tx.lower() and t.replace('c/', 'c/ ') not in tx:
                falla('%s: falta en la lámina «%s»' % (i, t))
    p = node('memorias_zapata.js')
    if p.returncode:
        return falla('memorias_zapata.js: ' + (p.stderr or p.stdout)[-300:])
    ruta = os.path.join(AQUI, 'salida', 'memorias_zapata')
    hay = sorted(x[:-5] for x in os.listdir(ruta) if x.startswith('medianera') and x.endswith('.html'))
    if len(hay) < 3:
        falla('se esperan al menos tres memorias medianera-*')
    for i in hay:
        html = open(os.path.join(ruta, i + '.html'), encoding='utf-8').read()
        caso = json.load(open(os.path.join(ruta, i + '.json'), encoding='utf-8'))
        ref = referencia(caso['entrada'])
        if ref is None:
            falla(i + ': la referencia rechaza los datos')
            continue
        comparar(i, caso['resultado'], ref, al_limite(ref))
        for t in ('C.15.10', 'C.15.13.2', 'C.15.13.3.1', 'C.15.13.4', 'C.15.13.1', 'hipótesis', 'lindero', 'levantamiento', 'FRAVA Zapata v'):
            if t.lower() not in html.lower():
                falla('%s: falta en la memoria «%s»' % (i, t))
        for v in (ref['R1'], ref['viga']['superior']['Mu'], ref['viga']['cortante']['Vu'], ref['q1']):
            if not any('%.*f' % (k, v) in html for k in (0, 1, 2)):
                falla('%s: falta en la memoria el valor %.2f' % (i, v))
        for t in (caso['resultado'].get('notas') or ['—sin notas—']) + (caso['resultado'].get('avisos') or []):
            if t not in html:
                falla('%s: falta en la memoria «%s»' % (i, t[:60]))


def main():
    autoprueba()
    cs = casos()
    refs = {c['id']: referencia(c['datos']) for c in cs}
    buenos = [c for c in cs if refs[c['id']]]
    print('%d casos (%d válidos); cumplen %d' % (len(cs), len(buenos), sum(refs[c['id']]['cumple'] for c in buenos)))
    for c in cs:
        if 'mal-' in c['id'] and refs[c['id']]:
            falla(c['id'] + ': la referencia debía rechazarlo')
    if os.path.exists(os.path.join(APP, 'src', 'calc', 'medianera.js')):
        costos = [dict(id='costo-' + c['id'], tipo='costos-diseno', datos=dict(origen='medianera', datos=c['datos'])) for c in buenos[:12]]
        with tempfile.TemporaryDirectory() as tmp:
            ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
            json.dump(cs + costos, open(ent, 'w'))
            p = node('casos_zapata.js', ent, sal)
            if p.returncode or not os.path.exists(sal):
                falla('casos_zapata.js: ' + (p.stderr or p.stdout)[-300:])
            else:
                salida = {x['id']: x for x in json.load(open(sal))}
                for c in cs:
                    x, ref = salida.get(c['id'], {}), refs[c['id']]
                    if ref is None:
                        if x.get('ok') or not x.get('errores'):
                            falla(c['id'] + ': la app debe rechazar el caso con un mensaje')
                    elif not x.get('ok'):
                        falla('%s: la app lo rechaza: %s' % (c['id'], x.get('errores')))
                    else:
                        comparar(c['id'], x['resultado'], ref, al_limite(ref))
                for c in costos:
                    x = salida.get(c['id'], {})
                    if not x.get('ok'):
                        falla('%s: %s' % (c['id'], x.get('errores')))
                        continue
                    partidas = {q['clave']: q['cantidad'] for q in x['resultado']['partidas']}
                    for k, v in cantidades(c['datos']['datos']).items():
                        if not v1.cerca(partidas.get(k), v, 0.001, 0.001):
                            falla('%s.%s = %s, esperado %.4f' % (c['id'], k, partidas.get(k), v))
                documentos(tmp, refs, cs)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
