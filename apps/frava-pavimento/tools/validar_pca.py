#!/usr/bin/env python3
"""Validador independiente (Claude) del método PCA 1984. Codex no lo modifica. Fuente: codex/fuentes/pca84.md.
Entradas: h mm, k MN/m³, MR MPa, cargas kN. Las tablas se leen de codex/fuentes/pca84-tablas.json."""
import os
import json, math, re, subprocess, sys, tempfile
from html import unescape
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
T = json.loads((RAIZ.parent.parent / 'codex/fuentes/pca84-tablas.json').read_text(encoding='utf8'))
KIP, PCI, PSI, PLG = 4.4482216, 0.2713, 0.00689476, 25.4
P0 = {'simple': 18, 'tandem': 36, 'tridem': 54}


class Mal(Exception):
    pass


def num(d, k, lo, hi, defecto=None):
    v = d.get(k, defecto)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not lo <= v <= hi:
        raise Mal(k)
    return float(v)


def tramo(xs, x):
    for i in range(1, len(xs)):
        if x <= xs[i] + 1e-9:
            return i - 1, (x - xs[i - 1]) / (xs[i] - xs[i - 1])
    raise Mal('fuera de tabla')


def bil(xs, ys, m, x, y):
    if x < xs[0] - 1e-9 or y < ys[0] - 1e-9:
        raise Mal('fuera de tabla')
    i, a = tramo(xs, x)
    j, b = tramo(ys, y)
    q = [(m[i][j], (1 - a) * (1 - b)), (m[i][j + 1], (1 - a) * b), (m[i + 1][j], a * (1 - b)), (m[i + 1][j + 1], a * b)]
    if any(v is None for v, _ in q):
        raise Mal('fuera de tabla')
    return sum(v * w for v, w in q)


def nfat(sr):
    if sr >= 0.55:
        return 10 ** (11.737 - 12.077 * sr)
    return (4.2577 / (sr - 0.4325)) ** 3.268 if sr > 0.45 else None


def nero(ef, rel, c2):
    x = rel ** 2 * 10 ** ef / 41.35 - 9
    return None if x <= 0 else 10 ** (14.524 - 6.777 * x ** 0.103) / c2


def leer(d):
    c = {'MR': num(d, 'MR', 2.5, 7), 'LSF': num(d, 'LSF', 1, 1.5, 1.1), 'k': num(d, 'k', 5, 200)}
    for k, ops, om in (('juntas', ('pasadores', 'trabazon'), 'pasadores'), ('berma', (True, False), False), ('modo', ('verificar', 'dimensionar'), 'verificar')):
        c[k] = d.get(k, om)
        if c[k] not in ops or isinstance(c[k], int) != isinstance(ops[0], bool):
            raise Mal(k)
    s = d.get('subbase')
    c['subbase'] = None
    if s is not None:
        if not isinstance(s, dict) or s.get('tipo') not in ('granular', 'cemento'):
            raise Mal('subbase')
        t = T['subbase'][s['tipo']]
        c['subbase'] = {'tipo': s['tipo'], 'espesor': num(s, 'espesor', 100, 310)}
        e = max(c['subbase']['espesor'] / PLG, t['espesores'][0]) if c['subbase']['espesor'] >= 100 else 0   # 100 mm se toma como 4 plg
        c['kDiseno'] = bil(t['k'], t['espesores'], t['valores'], c['k'] / PCI, e) * PCI
    else:
        c['kDiseno'] = c['k']
    if not 50 - 1e-9 <= c['kDiseno'] / PCI <= 700 + 1e-9:
        raise Mal('k')
    tr = d.get('transito')
    if not isinstance(tr, dict):
        raise Mal('transito')
    if tr.get('camiones') is not None:
        c['camiones'] = num(tr, 'camiones', 1, 1e9)
    else:
        a = num(tr, 'anios', 1, 40, 20)
        g = (1 + num(tr, 'crecimiento', 0, 15, 0) / 100) ** (a / 2)
        c['camiones'] = num(tr, 'tpdc', 0.1, 50000) * g * num(tr, 'direccion', 0.3, 1, 0.5) * num(tr, 'carril', 0.3, 1, 1) * 365 * a
    ej = d.get('ejes')
    if not isinstance(ej, list) or not 1 <= len(ej) <= 60:
        raise Mal('ejes')
    c['ejes'] = []
    for e in ej:
        if not isinstance(e, dict) or e.get('tipo') not in P0:
            raise Mal('eje')
        c['ejes'].append((e['tipo'], num(e, 'carga', 5, 900), num(e, 'por1000', 0, 5000)))
    c['h'] = num(d, 'h', 101.6, 355.6) if c['modo'] == 'verificar' else None
    return c


def analizar(c, h):
    b = 'conBerma' if c['berma'] else 'sinBerma'
    kp, hp = c['kDiseno'] / PCI, h / PLG
    sig = {t: bil(T['espesores'], T['k']['esfuerzo'], T['esfuerzo'][b][t], hp, kp) for t in P0}
    ef = {t: bil(T['espesores'], T['k']['erosion'], T['erosion'][c['juntas']][b][t], hp, kp) for t in P0}
    df = de = 0.0
    filas = []
    for t, p, n1000 in c['ejes']:
        rel = p * c['LSF'] / KIP / P0[t]
        n = n1000 * c['camiones'] / 1000
        sr = sig[t] * PSI / c['MR'] * rel ** 0.94
        nf, ne = nfat(sr), nero(ef[t], rel, 0.94 if c['berma'] else 0.06)
        f, e = (0.0 if nf is None else 100 * n / nf), (0.0 if ne is None else 100 * n / ne)
        df, de = df + f, de + e
        filas.append({'tipo': t, 'carga': p, 'repeticiones': n, 'relacion': sr, 'Nfatiga': nf, 'Nerosion': ne, 'fatiga': f, 'erosion': e})
    return {'h': h, 'esfuerzo': {t: v * PSI for t, v in sig.items()}, 'factorErosion': ef, 'filas': filas, 'fatiga': df, 'erosion': de,
            'cumple': df <= 100 and de <= 100, 'rige': 'fatiga' if df >= de else 'erosion'}


def pca(d):
    c = leer(d)
    curva = []
    for h in range(110, 356, 10):
        a = analizar(c, h)
        curva.append({'h': h, 'fatiga': a['fatiga'], 'erosion': a['erosion'], 'cumple': a['cumple']})
    if c['modo'] == 'dimensionar':
        c['h'] = next((x['h'] for x in curva if x['cumple']), None)
        if c['h'] is None:
            return {'kDiseno': c['kDiseno'], 'camiones': c['camiones'], 'h': None, 'cumple': False, 'curva': curva}
    r = analizar(c, c['h'])
    r.update(kDiseno=c['kDiseno'], camiones=c['camiones'], curva=curva)
    return r


def ejes(s, t):
    return [{'tipo': 'simple', 'carga': round(p * KIP, 3), 'por1000': n} for p, n in s] + [{'tipo': 'tandem', 'carga': round(p * KIP, 3), 'por1000': n} for p, n in t]


# «Diseño 1A» del curso: repeticiones de la hoja divididas por 10,88 millones de camiones.
S = [(30, 6310), (28, 14690), (26, 30140), (24, 64410), (22, 106900), (20, 235800), (18, 307200), (16, 422500)]
D = [(52, 21320), (48, 42890), (44, 124900), (40, 372900), (36, 885800), (32, 930700), (28, 1656000)]
E1A = ejes([(p, round(n / 10880, 5)) for p, n in S], [(p, round(n / 10880, 5)) for p, n in D])
BASE = dict(h=241.3, k=round(130 * PCI, 4), MR=round(650 * PSI, 5), LSF=1.2, juntas='pasadores', berma=False, transito={'camiones': 10880000}, ejes=E1A)
CALLE = dict(modo='dimensionar', k=35, MR=4.2, LSF=1.1, juntas='trabazon', berma=True, transito={'tpdc': 120, 'crecimiento': 3, 'anios': 20},
             ejes=[{'tipo': 'simple', 'carga': 60, 'por1000': 900}, {'tipo': 'simple', 'carga': 110, 'por1000': 800}, {'tipo': 'tandem', 'carga': 180, 'por1000': 250}, {'tipo': 'tridem', 'carga': 250, 'por1000': 60}])
SUB = {**CALLE, 'k': 27.13, 'subbase': {'tipo': 'granular', 'espesor': 150}, 'juntas': 'pasadores', 'berma': False}


def casos():
    out = []

    def a(id_, b, **k):
        out.append({'id': id_, 'tipo': 'pca', 'datos': {x: y for x, y in {**b, **k}.items() if y != '—'}})
    for n, b in (('1a', BASE), ('calle', CALLE), ('sub', SUB)):
        a(n, b)
        for j in ('pasadores', 'trabazon'):
            for w in (True, False):
                for h in (101.6, 150, 200, 263, 355.6):
                    a(f'{n}-{j}-{w}-{h}', b, juntas=j, berma=w, h=h, modo='verificar')
                a(f'{n}-{j}-{w}-dim', b, juntas=j, berma=w, modo='dimensionar')
        for k in (10, 13.6, 25, 60, 120, 190):
            a(f'{n}-k{k}', b, k=k, subbase=None)
        for t, e in (('granular', 100), ('granular', 200), ('granular', 300), ('granular', 310), ('cemento', 100), ('cemento', 180), ('cemento', 250), ('cemento', 260)):
            for k in (13.6, 40, 60, 100):
                a(f'{n}-{t}-{e}-{k}', b, k=k, subbase={'tipo': t, 'espesor': e})
        for k, v in (('MR', 1), ('MR', '4'), ('LSF', 2), ('juntas', 'x'), ('berma', 1), ('ejes', []), ('ejes', [{'tipo': 'cuad', 'carga': 80, 'por1000': 1}]),
                     ('transito', {}), ('transito', {'tpdc': -1}), ('transito', None), ('subbase', {'tipo': 'x', 'espesor': 150}), ('modo', 'z'), ('k', None)):
            a(f'{n}-mal-{len(out)}', b, **{k: v})
        a(f'{n}-omision', b, LSF='—', juntas='—', berma='—')
        for g, y in ((0, 20), (4, 20), (6, 40), (2.5, 10)):
            a(f'{n}-g{g}-{y}', b, transito={'tpdc': 500, 'crecimiento': g, 'anios': y, 'direccion': 0.5, 'carril': 0.8})
        a(f'{n}-h-mala', b, modo='verificar', h=400)
        a(f'{n}-imposible', b, modo='dimensionar', MR=2.6, transito={'camiones': 9e8})
        a(f'{n}-cero', b, ejes=[{'tipo': 'simple', 'carga': 80, 'por1000': 0}], h=200)
    return out


def autoprueba():
    f = []

    def cerca(n, a, b, t):
        if a is None or abs(a - b) > t * abs(b):
            f.append(f'autoprueba {n}: {a} ≠ {b}')
    r = pca(BASE)
    cerca('esfuerzo simple 206', r['esfuerzo']['simple'] / PSI, 206, .003)
    cerca('esfuerzo tándem 192', r['esfuerzo']['tandem'] / PSI, 192, .003)
    cerca('FE simple 2,59', r['factorErosion']['simple'], 2.59, .002)
    cerca('FE tándem 2,79', r['factorErosion']['tandem'], 2.79, .002)
    # Lecturas de las figuras: ±15 %, tolerancia de lectura de un nomograma.
    for fila, (nf, ne) in zip(r['filas'], [(27e3, 1.5e6), (77e3, 2.2e6), (230e3, 3.5e6), (1.2e6, 5.9e6), (None, 11e6), (None, 23e6), (None, 64e6)]):
        if nf:
            cerca('fatiga figura 5', fila['Nfatiga'], nf, .15)
        cerca('erosión figura 6a', fila['Nerosion'], ne, .15)
    cerca('erosión total 38,8 %', r['erosion'], 38.8, .06)
    cerca('fatiga total 62,9 %', r['fatiga'], 62.9, .15)
    if not r['cumple']:
        f.append('autoprueba: el diseño 1A cumple con 9,5 plg')
    if pca({**BASE, 'h': 228.6})['cumple']:
        f.append('autoprueba: con 9,0 plg no debe cumplir (el libro da 142 %)')
    return f


def comparar(esp, obt, ruta, fallas):
    if isinstance(esp, dict):
        if not isinstance(obt, dict):
            fallas.append(f'{ruta}: falta'); return
        for k, v in esp.items():
            if k not in obt:
                fallas.append(f'{ruta}.{k}: falta')
            else:
                comparar(v, obt[k], f'{ruta}.{k}', fallas)
    elif isinstance(esp, list):
        if not isinstance(obt, list) or len(obt) != len(esp):
            fallas.append(f'{ruta}: lista distinta'); return
        for i, v in enumerate(esp):
            comparar(v, obt[i], f'{ruta}[{i}]', fallas)
    elif isinstance(esp, (bool, str)) or esp is None:
        if obt != esp or isinstance(obt, bool) != isinstance(esp, bool):
            fallas.append(f'{ruta}: esperado {esp}, obtenido {obt}')
    elif isinstance(obt, bool) or not isinstance(obt, (int, float)) or abs(obt - esp) > 1e-6 * max(1, abs(esp)):
        fallas.append(f'{ruta}: esperado {esp:.6g}, obtenido {obt}')


MEMORIAS = {'pca-autopista': BASE, 'pca-calle': CALLE, 'pca-subbase': SUB, 'pca-no-cumple': {**BASE, 'h': 200}}
CITAS = ['PCA', '1984', 'Packard', 'fatiga', 'erosión', 'Vásquez Varela', 'módulo de rotura', '100 %']
PROHIBIDAS = ['preliminar', 'undefined', 'NaN', 'Infinity', 'null']


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def variantes(v, dec):
    dec = cifras_de(v, dec)
    # Punto decimal: codex/ESTANDAR-ENTREGABLES.md, §1. Los miles, sin separador o con espacio.
    s = f'{v:,.{dec}f}'
    return {s.replace(',', c) for c in ('', ' ')}


def documentos(fallas):
    p = subprocess.run(['node', 'tools/memorias_pavimento.js'], cwd=RAIZ, capture_output=True, text=True)
    if p.returncode:
        fallas.append('memorias_pavimento.js: ' + p.stderr[-600:]); return
    carpeta = RAIZ / 'tools/salida/memorias_pavimento'
    for id_, datos in MEMORIAS.items():
        if not (carpeta / f'{id_}.html').exists():
            fallas.append(f'{id_}.html: falta'); continue
        crudo = (carpeta / f'{id_}.html').read_text(encoding='utf8')
        t = re.sub(r'<(style|script)[^>]*>.*?</\1>', ' ', crudo, flags=re.S)
        t = re.sub(r'\s+', ' ', unescape(re.sub(r'<[^>]+>', ' ', t))).replace('\u202f', ' ').replace('\xa0', ' ')
        meta = json.loads((carpeta / f'{id_}.json').read_text(encoding='utf8'))
        for k, v in datos.items():
            if meta['entrada'].get(k) != v:
                fallas.append(f'{id_}: el caso debe usar {k}={v}')
        esp = pca(datos)
        comparar(esp, meta['resultado'], id_, fallas)
        fallas += [f'{id_}: falta «{x}»' for x in CITAS if x.lower() not in t.lower()]
        fallas += [f'{id_}: no debe decir «{x}»' for x in PROHIBIDAS if re.search(r'\b' + x + r'\b', t, re.I)]
        for k in ('fatiga', 'erosion', 'kDiseno'):
            if not any(x in t for x in variantes(esp[k], 1)):
                fallas.append(f'{id_}: no aparece {k} = {esp[k]:.1f}')
        if any(f['Nfatiga'] is None for f in esp['filas']) and 'ilimitad' not in t.lower():
            fallas.append(f'{id_}: falta «ilimitado»')
        if ('No cumple' in t) != (not esp['cumple']):
            fallas.append(f'{id_}: el veredicto escrito no coincide (cumple={esp["cumple"]})')
        if 'FRAVA Pavimento v' not in t or crudo.count('<svg') < 2:
            fallas.append(f'{id_}: falta la versión o los dos dibujos (sección y curva de daño)')


def main():
    fallas = autoprueba()
    lista, esperado = casos(), {}
    for c in lista:
        try:
            esperado[c['id']] = pca(c['datos'])
        except Mal:
            esperado[c['id']] = None
    val = [r for r in esperado.values() if r]
    print(f'{len(lista)} casos, {len(val)} válidos, {sum(r["cumple"] for r in val)} cumplen')
    if '--solo-referencia' in sys.argv:
        for k, v in MEMORIAS.items():
            r = pca(v)
            print(k, {x: (round(y, 2) if isinstance(y, float) else y) for x, y in r.items() if x not in ('filas', 'curva')})
    else:
        with tempfile.TemporaryDirectory() as tmp:
            e, s = Path(tmp, 'e.json'), Path(tmp, 's.json')
            e.write_text(json.dumps(lista))
            p = subprocess.run(['node', 'tools/casos_pavimento.js', str(e), str(s)], cwd=RAIZ, capture_output=True, text=True)
            if p.returncode or not s.exists():
                fallas.append('casos_pavimento.js: ' + p.stderr[-600:])
            else:
                sal = {x['id']: x for x in json.loads(s.read_text())}
                for id_, r in esperado.items():
                    o = sal.get(id_)
                    if o is None:
                        fallas.append(f'{id_}: sin salida')
                    elif r is None:
                        if o['ok'] or o['resultado'] is not None or not o['errores']:
                            fallas.append(f'{id_}: debía rechazarse')
                    elif not o['ok']:
                        fallas.append(f'{id_}: rechazado, {o["errores"]}')
                    else:
                        comparar(r, o['resultado'], id_, fallas)
        documentos(fallas)
    for x in fallas[:60]:
        print('FALLA', x)
    print(f'{len(fallas)} fallas')
    sys.exit(bool(fallas))


main()
