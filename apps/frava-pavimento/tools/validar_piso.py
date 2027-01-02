#!/usr/bin/env python3
"""Validador independiente (Claude) de pisos industriales con macrofibra (TR34 según BarChip). Codex no lo modifica.
Fuente: codex/fuentes/pisos-fibra-tr34.md. Entradas: mm, MPa, k en MN/m³, kN, kN/m, kN/m². Resultados en kN y mm."""
import os
import json, math, re, subprocess, sys, tempfile
from html import unescape
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
GAMMA = {'estanteria': 1.2, 'otra': 1.5, 'dinamica': 1.6}


class Mal(Exception):
    pass


def num(d, k, lo, hi, defecto=None):
    v = d.get(k, defecto)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not lo <= v <= hi:
        raise Mal(k)
    return float(v)


def op(d, k, ops, defecto=None):
    v = d.get(k, defecto)
    if isinstance(v, bool) or v not in ops:
        raise Mal(k)
    return v


def leer(d):
    c = {'fck': num(d, 'fck', 20, 50), 'k': num(d, 'k', 10, 300), 'fR1': num(d, 'fR1', 0.3, 10), 'fR4': num(d, 'fR4', 0.3, 10),
         'modo': op(d, 'modo', ('verificar', 'dimensionar'), 'verificar')}
    c['h'] = num(d, 'h', 150, 400) if c['modo'] == 'verificar' else None
    j = d.get('junta')
    c['junta'] = None
    if j is not None:
        if not isinstance(j, dict):
            raise Mal('junta')
        c['junta'] = {'tipo': op(j, 'tipo', ('serrada', 'dilatacion')), 'd': None if j.get('pasador') is None else num(j, 'pasador', 10, 40),
                      's': num(j, 'separacion', 150, 600, 300), 'e': num(j, 'e', 0.5, 30, 5)}
        if c['junta']['tipo'] == 'dilatacion' and c['junta']['d'] is None:
            raise Mal('pasador')
    q = d.get('cargas')
    if not isinstance(q, list) or not 1 <= len(q) <= 20:
        raise Mal('cargas')
    c['cargas'] = []
    for e in q:
        if not isinstance(e, dict):
            raise Mal('carga')
        x = {'nombre': e.get('nombre'), 'tipo': op(e, 'tipo', ('puntual', 'lineal', 'uniforme')), 'g': GAMMA[op(e, 'clase', GAMMA, 'otra')]}
        x['u'] = 'interior' if x['tipo'] == 'uniforme' else op(e, 'ubicacion', ('interior', 'borde', 'esquina', 'junta'), 'interior')
        x['P'] = num(e, 'valor', 0.1, 5000)
        if x['u'] == 'junta' and c['junta'] is None:
            raise Mal('junta')
        if x['tipo'] == 'lineal' and x['u'] == 'esquina':
            raise Mal('ubicacion')
        if x['tipo'] == 'puntual':
            x['n'] = op(e, 'apoyos', (1, 2, 4), 1)
            x['b'] = num(e, 'lado', 50, 1000, 100) + 4 * num(e, 'placa', 0, 50, 0)
            if x['n'] > 1 and x['u'] == 'esquina' or x['n'] == 4 and x['u'] != 'interior':
                raise Mal('ubicacion')
            x['x'] = num(e, 'x', x['b'], 10000) if x['n'] > 1 else None
            x['y'] = num(e, 'y', x['b'], 10000) if x['n'] == 4 else None
        c['cargas'].append(x)
    s = d.get('retraccion')
    c['retraccion'] = None
    if s is not None:
        if not isinstance(s, dict):
            raise Mal('retraccion')
        c['retraccion'] = (num(s, 'L', 1, 60), num(s, 'fy', 200, 600, 500), num(s, 'f', 0.5, 3, 1.5))
    return c


def losa(c, h):
    fck, k = c['fck'], c['k'] / 1000
    fctm, Ecm = 0.3 * fck ** (2 / 3), 22000 * ((fck + 8) / 10) ** 0.3
    ft = fctm * (1.6 - h / 1000) / 1.5
    return {'h': h, 'fctm': fctm, 'Ecm': Ecm, 'fctdfl': ft, 'l': (Ecm * h ** 3 / (12 * 0.96 * k)) ** 0.25, 'lambda': (3 * k / (Ecm * h ** 3)) ** 0.25 * 1000,
            'Mn': ft * h * h / 6000, 'Mp': h * h / 1.5 * (0.29 * 0.37 * c['fR4'] + 0.16 * 0.45 * c['fR1']) / 1000}


def simple(s, a, u):
    M, Mn, r = s['Mp'] + s['Mn'], s['Mn'], a / s['l']
    if u == 'interior':
        p0, p2 = 2 * math.pi * M, 4 * math.pi * M / (1 - r / 3)
    elif u == 'borde':
        p0, p2 = math.pi * M / 2 + 2 * Mn, (math.pi * M + 4 * Mn) / (1 - 2 * r / 3)
    else:
        p0, p2 = 2 * Mn, 4 * Mn / (1 - r)
    return p0 + (p2 - p0) * min(r / 0.2, 1)


def varias(s, a, x):
    M, r = s['Mp'] + s['Mn'], a / s['l']
    p0 = (2 * math.pi + 1.8 * x / s['l']) * M
    p2 = (4 * math.pi / (1 - r / 3) + 1.8 * x / (s['l'] - a / 2)) * M
    return p0 + (p2 - p0) * min(r / 0.2, 1)


def pasador(c, h):
    j = c['junta']
    if j is None or j['d'] is None:
        return None
    d, fcd, fyd = j['d'], c['fck'] / 1.5, 500 / 1.15
    al = 3 * j['e'] * math.sqrt(fcd / fyd) / d
    ks = min(2, 1 + math.sqrt(200 / (h / 2)))
    r = {'corte': 0.6 * fyd * 0.9 * math.pi * d * d / 4 / 1000, 'aplastamiento': d * d * math.sqrt(fcd * fyd) * (math.sqrt(1 + al * al) - al) / 1000,
         'estallido': 0.035 * ks ** 1.5 * math.sqrt(c['fck']) * (8 * d + 0.5 * math.pi * h) * h / 2 / 1000}
    r['capacidad'] = min(r.values())
    return r


def flexion(c, s, x):
    """Capacidad del grupo y carga sobre él, ambas en kN."""
    a, h, l = x['b'] / math.sqrt(math.pi), s['h'], s['l']
    n = x['n']
    if n > 1 and min(x['x'], x['y'] or math.inf) <= 2 * h:
        if n == 4:
            raise Mal('apoyos muy juntos')
        a, n = math.sqrt((math.pi * a * a + 2 * a * x['x']) / math.pi), 1
    if a >= l:
        raise Mal('área cargada muy grande')
    pi, pb = simple(s, a, 'interior'), simple(s, a, 'borde')
    if n == 1:
        inte, borde, esq = pi, pb, simple(s, a, 'esquina')
    elif n == 2:
        inte = min(varias(s, a, x['x']), 2 * pi)
        borde, esq = inte * min(1, pb / pi), None
    else:
        dos = min(varias(s, a, min(x['x'], x['y'])), 2 * pi)
        inte, borde, esq = min(varias(s, a, x['x'] + x['y']), 4 * pi, 2 * dos), None, None
    if x['u'] == 'junta':
        j, y = c['junta'], pasador(c, h)
        y = y['capacidad'] if y else 0.0
        cap = borde / 0.85 + y if j['tipo'] == 'serrada' else borde + y * 1.8 * l / j['s']
        return min(cap, inte, 2 * borde), a
    return {'interior': inte, 'borde': borde, 'esquina': esq}[x['u']], a


def punzon(c, s, x, P):
    d, b, l = 0.75 * s['h'], x['b'], s['l']
    a = b / math.sqrt(math.pi)
    u = 'borde' if x['u'] == 'junta' else x['u']
    m, t = {'interior': (4, 4), 'borde': (3, 2), 'esquina': (2, 1)}[u]
    ks = min(2, 1 + math.sqrt(200 / d))
    cara = 0.3 * c['fck'] / 1.5 * (1 - c['fck'] / 250) * m * b * d / 1000
    per = 0.035 * ks ** 1.5 * math.sqrt(c['fck']) * (m * b + t * math.pi * d) * d / 1000
    k1, k2, mm = {'interior': (1.4, 0.47, 2), 'borde': (2.4, 0.8, 3), 'esquina': (0, 0, 0)}[u]
    R = k1 * (d / l) ** 2 * P + (k2 * mm * b * d * P / l ** 2 if a / l < 0.2 else 0)
    return {'cara': cara, 'perimetro': per, 'reaccion': R, 'relacion': max(P / cara, (P - R) / per)}


def analizar(c, h):
    s = losa(c, h)
    ver = []
    for x in c['cargas']:
        P = x['g'] * x['P']
        r = {'nombre': x['nombre'], 'tipo': x['tipo'], 'ubicacion': x['u'], 'gamma': x['g'], 'solicitacion': P, 'punzonamiento': None, 'radio': None}
        if x['tipo'] == 'uniforme':
            r['capacidad'] = 5.95 * s['lambda'] ** 2 * s['Mn']
        elif x['tipo'] == 'lineal':
            r['capacidad'] = (4 if x['u'] == 'interior' else 3) * s['lambda'] * s['Mn']
        else:
            r['capacidad'], r['radio'] = flexion(c, s, x)
            r['solicitacion'] = P * x['n']
            r['punzonamiento'] = punzon(c, s, x, P)
        r['relacion'] = r['solicitacion'] / r['capacidad']
        r['cumple'] = r['relacion'] <= 1 and (r['punzonamiento'] is None or r['punzonamiento']['relacion'] <= 1)
        ver.append(r)
    mx = max(max(r['relacion'], r['punzonamiento']['relacion'] if r['punzonamiento'] else 0) for r in ver)
    return {**s, 'pasador': pasador(c, h), 'cargas': ver, 'relacionMaxima': mx, 'cumple': all(r['cumple'] for r in ver)}


def piso(d):
    c = leer(d)
    curva = []
    for h in range(150, 401, 10):
        try:
            a = analizar(c, h)
            curva.append({'h': h, 'relacion': a['relacionMaxima'], 'cumple': a['cumple']})
        except Mal:
            curva.append({'h': h, 'relacion': None, 'cumple': False})
    if c['modo'] == 'dimensionar':
        c['h'] = next((x['h'] for x in curva if x['cumple']), None)
        if c['h'] is None:
            return {'h': None, 'cumple': False, 'curva': curva}
    r = analizar(c, c['h'])
    r['curva'] = curva
    r['aceroRetraccion'] = None if c['retraccion'] is None else c['retraccion'][2] * 22.5 * c['h'] / 1000 * c['retraccion'][0] / 2 / (0.75 * c['retraccion'][1]) * 1000
    return r


BASE = dict(h=180, fck=30, k=50, fR1=2.0, fR4=2.2, junta={'tipo': 'serrada', 'pasador': 16, 'separacion': 300, 'e': 5}, retraccion={'L': 6, 'fy': 500},
            cargas=[{'nombre': 'Estantería espalda con espalda', 'tipo': 'puntual', 'apoyos': 2, 'x': 400, 'lado': 100, 'placa': 10, 'valor': 70, 'clase': 'estanteria', 'ubicacion': 'interior'},
                    {'nombre': 'Pata junto a junta', 'tipo': 'puntual', 'lado': 100, 'placa': 10, 'valor': 70, 'clase': 'estanteria', 'ubicacion': 'junta'},
                    {'nombre': 'Rueda de montacargas', 'tipo': 'puntual', 'lado': 180, 'valor': 30, 'clase': 'dinamica', 'ubicacion': 'borde'},
                    {'nombre': 'Bloques apilados', 'tipo': 'uniforme', 'valor': 40},
                    {'nombre': 'Muro divisorio', 'tipo': 'lineal', 'valor': 12, 'ubicacion': 'interior'}])
DIM = {**BASE, 'h': None, 'modo': 'dimensionar', 'k': 30, 'junta': {'tipo': 'dilatacion', 'pasador': 20, 'separacion': 300, 'e': 10}}
CUAD = {**BASE, 'h': 200, 'cargas': [{'nombre': 'Cuatro patas', 'tipo': 'puntual', 'apoyos': 4, 'x': 1000, 'y': 2500, 'lado': 100, 'valor': 60, 'clase': 'estanteria'},
                                     {'nombre': 'Esquina libre', 'tipo': 'puntual', 'lado': 150, 'valor': 25, 'clase': 'otra', 'ubicacion': 'esquina'}]}


def casos():
    out = []

    def a(id_, b, **k):
        out.append({'id': id_, 'tipo': 'piso', 'datos': {x: y for x, y in {**b, **k}.items() if y != '—'}})
    for n, b in (('base', BASE), ('dim', DIM), ('cuad', CUAD)):
        a(n, b)
        for h in (150, 200, 260, 400):
            a(f'{n}-h{h}', b, h=h, modo='verificar')
        for f in (20, 25, 40, 50):
            a(f'{n}-f{f}', b, fck=f, modo='dimensionar')
        for k in (10, 25, 80, 150, 300):
            a(f'{n}-k{k}', b, k=k, h=210, modo='verificar')
        for r in ((1, .8), (3.5, 3), (0.5, 0.4)):
            a(f'{n}-fr{r}', b, fR1=r[0], fR4=r[1], h=180, modo='verificar')
        for t in ('serrada', 'dilatacion'):
            for p in (12, 16, 25, 40):
                for e in (1, 20):
                    a(f'{n}-{t}-{p}-{e}', b, junta={'tipo': t, 'pasador': p, 'separacion': 250, 'e': e}, h=170, modo='verificar')
        a(f'{n}-sin-pasador', b, junta={'tipo': 'serrada'}, h=180, modo='verificar')
        a(f'{n}-dil-sin', b, junta={'tipo': 'dilatacion'}, h=180, modo='verificar')
        for i, (k, v) in enumerate((('fck', 60), ('fck', '30'), ('k', 0), ('fR1', None), ('fR4', -1), ('cargas', []), ('cargas', 'x'), ('modo', 'x'), ('junta', 'x'),
                                    ('junta', {'tipo': 'x'}), ('retraccion', {'L': 0}), ('cargas', [{'tipo': 'x', 'valor': 3}]), ('cargas', [{'tipo': 'puntual', 'valor': 0}]))):
            a(f'{n}-mal-{i}', b, **{k: v})
        a(f'{n}-h-mala', b, h=140, modo='verificar')
        a(f'{n}-imposible', b, modo='dimensionar', cargas=[{'tipo': 'puntual', 'valor': 2000}])
        a(f'{n}-sin-retraccion', b, retraccion='—')
    for u in ('interior', 'borde', 'esquina', 'junta'):
        for lado in (50, 100, 300, 600, 1000):
            for np_ in (1, 2, 4):
                for x in (300, 700, 2500):
                    e = {'tipo': 'puntual', 'apoyos': np_, 'x': x, 'y': 1100, 'lado': lado, 'placa': 5, 'valor': 40, 'ubicacion': u}
                    a(f'p-{u}-{lado}-{np_}-{x}', BASE, cargas=[e])
        a(f'lin-{u}', BASE, cargas=[{'tipo': 'lineal', 'valor': 20, 'ubicacion': u}])
        a(f'jnull-{u}', BASE, junta='—', cargas=[{'tipo': 'puntual', 'valor': 20, 'ubicacion': u}])
    return out


def autoprueba():
    f = []

    def cerca(n, a, b, t=.012):
        if abs(a - b) > t * abs(b):
            f.append(f'autoprueba {n}: {a} ≠ {b}')
    p = lambda **k: {'tipo': 'puntual', 'lado': 100, 'valor': 30, **k}
    J = {'tipo': 'serrada', 'pasador': 16, 'e': 5}
    q = dict(h=150, fck=32, k=50, fR1=2.0, fR4=2.2, junta=J, cargas=[p(), p(ubicacion='borde'), p(ubicacion='esquina'), p(apoyos=2, x=400), p(apoyos=2, x=400, ubicacion='borde'),
             p(apoyos=4, x=1000, y=2500), p(ubicacion='junta'), {'tipo': 'lineal', 'valor': 9}, {'tipo': 'lineal', 'valor': 9, 'ubicacion': 'borde'}, {'tipo': 'uniforme', 'valor': 9}])
    r = piso(q)
    cerca('l', r['l'], 665.7); cerca('Mp', r['Mp'], 5.7); cerca('Mn', r['Mn'], 10.9)
    g = r['cargas']
    for i, v in ((0, 151.2), (1, 70.7), (3, 169.5), (4, 79.7), (5, 311.3), (6, 98.4), (7, 46.7), (8, 35.0), (9, 74.3)):
        cerca(f'capacidad {i}', g[i]['capacidad'], v, .015)
    for i, v in ((0, 114.3), (1, 63.4), (2, 34.8)):
        cerca(f'punzonamiento {i}', g[i]['punzonamiento']['perimetro'], v)
    cerca('cara', g[0]['punzonamiento']['cara'], 252)
    for k, v in (('corte', 47.2), ('aplastamiento', 20.1), ('estallido', 15.3)):
        cerca(k, r['pasador'][k], v)
    s = losa(leer(q), 150)
    for u, k1 in (('interior', 1.9), ('borde', 3.91)):
        cerca('reacción ' + u, punzon(leer(q), s, {'b': 100, 'u': u}, 30)['reaccion'], k1, .03)
    t = piso({**q, 'junta': {**J, 'tipo': 'dilatacion'}, 'cargas': [p(ubicacion='junta')]})
    cerca('dilatación 132,9', t['cargas'][0]['capacidad'], 132.9)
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


MEMORIAS = {'piso-almacen': BASE, 'piso-dimensionado': DIM, 'piso-cuatro-patas': CUAD, 'piso-no-cumple': {**BASE, 'h': 150, 'k': 20, 'fR1': 1.0, 'fR4': 0.8}}
CITAS = ['TR34', 'BarChip', 'EN 14651', 'punzonamiento', 'módulo de reacción', 'líneas de rotura', 'fR1', 'fR4']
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
        esp = piso(datos)
        comparar(esp, meta['resultado'], id_, fallas)
        fallas += [f'{id_}: falta «{x}»' for x in CITAS if x.lower() not in t.lower()]
        fallas += [f'{id_}: no debe decir «{x}»' for x in PROHIBIDAS if re.search(r'\b' + x + r'\b', t, re.I)]
        for k, dec in (('Mn', 1), ('Mp', 1), ('l', 0)):
            if not any(x in t for x in variantes(esp[k], dec)):
                fallas.append(f'{id_}: no aparece {k} = {esp[k]:.{dec}f}')
        for r in esp['cargas']:
            if r['nombre'] not in t or not any(x in t for x in variantes(r['capacidad'], 1)):
                fallas.append(f'{id_}: falta la carga {r["nombre"]} o su capacidad {r["capacidad"]:.1f}')
        if ('No cumple' in t) != (not esp['cumple']):
            fallas.append(f'{id_}: el veredicto escrito no coincide (cumple={esp["cumple"]})')
        if 'FRAVA Pavimento v' not in t or crudo.count('<svg') < 2:
            fallas.append(f'{id_}: falta la versión o los dos dibujos (planta con las cargas y curva)')


def main():
    fallas = autoprueba()
    lista, esperado = casos(), {}
    for c in lista:
        try:
            esperado[c['id']] = piso(c['datos'])
        except Mal:
            esperado[c['id']] = None
    val = [r for r in esperado.values() if r]
    print(f'{len(lista)} casos, {len(val)} válidos, {sum(r["cumple"] for r in val)} cumplen')
    if '--solo-referencia' in sys.argv:
        for k, v in MEMORIAS.items():
            r = piso(v)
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
