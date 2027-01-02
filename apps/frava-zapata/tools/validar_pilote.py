#!/usr/bin/env python3
"""Validador independiente (Claude) de la capacidad geotécnica del pilote y del grupo. Codex no lo modifica.
Fuente: codex/fuentes/pilotes-capacidad.md. Unidades: m, kN, kPa, kN/m³, MPa para f’c, grados."""
import os
import json, math, re, subprocess, sys, tempfile
from html import unescape
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FI = [26, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]
NQ = {'hincado': [10, 15, 21, 24, 29, 35, 42, 50, 62, 77, 86, 120, 145], 'excavado': [5, 8, 10, 12, 14, 17, 21, 25, 30, 38, 43, 60, 72]}
CU = [0, 12, 24, 48, 96, 192]
ALFA = {'acero': [0, 1, .92, .70, .36, .19], 'otro': [0, 1, .96, .75, .48, .33]}


class Mal(Exception):
    pass


def num(d, k, lo, hi, defecto=None, abierto=False):
    v = d.get(k, defecto)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or v > hi or v < lo or (abierto and v == lo):
        raise Mal(k)
    return float(v)


def opcional(d, k, lo, hi):
    return None if d.get(k) is None else num(d, k, lo, hi)


def op(d, k, ops, defecto=None):
    v = d.get(k, defecto)
    if v not in ops:
        raise Mal(k)
    return v


def lineal(xs, ys, x):
    for i in range(1, len(xs)):
        if x <= xs[i]:
            return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1])
    return ys[-1]


def leer(d):
    c = {'inst': op(d, 'instalacion', ('excavado', 'hincado')), 'mat': op(d, 'material', ('hormigon', 'acero', 'madera'), 'hormigon'),
         'sec': op(d, 'seccion', ('circular', 'cuadrada'), 'circular'), 'd': num(d, 'd', 0.15, 2.5), 'L': num(d, 'L', 1, 60),
         'cab': num(d, 'cabeza', 0, 10, 0), 'nf': opcional(d, 'nf', 0, 100), 'N': num(d, 'N', 0, 200000, abierto=True),
         'fs': num(d, 'fsGlobal', 2, 4, 2.5), 'kdc': opcional(d, 'kdc', 1, 40), 'fc': num(d, 'fc', 15, 60, 21),
         'limPunta': d.get('limitarPunta', True)}
    if not isinstance(c['limPunta'], bool) or (c['inst'] == 'excavado' and c['mat'] != 'hormigon'):
        raise Mal('material')
    est = d.get('estratos')
    if not isinstance(est, list) or not 1 <= len(est) <= 12:
        raise Mal('estratos')
    z, out, puede = 0.0, [], True
    for e in est:
        if not isinstance(e, dict):
            raise Mal('estrato')
        t = op(e, 'tipo', ('cohesivo', 'granular'))
        x = {'nombre': e.get('nombre'), 'tipo': t, 'z1': z, 'esp': num(e, 'espesor', 0.1, 100), 'g': num(e, 'gamma', 10, 25),
             'neg': e.get('negativa', False)}
        x['gs'] = num(e, 'gammaSat', x['g'], 26, max(x['g'], 0) if e.get('gammaSat') is None else None)
        z += x['esp']
        x['z2'] = z
        if not isinstance(x['neg'], bool):
            raise Mal('negativa')
        if t == 'cohesivo':
            x['cu'] = num(e, 'cu', 5, 1000)
            x['alfa'] = opcional(e, 'alfa', 0.05, 1)
            x['cr'] = num(e, 'cuResidual', 0, x['cu'], x['cu'])
        else:
            x['phi'] = num(e, 'phi', 20, 45)
            x['K'], x['delta'], x['Nq'] = opcional(e, 'K', 0.2, 3), opcional(e, 'delta', 5, 45), opcional(e, 'Nq', 3, 200)
        if x['neg'] and (t != 'cohesivo' or not puede):   # solo arcilla, desde arriba y sin huecos
            raise Mal('negativa')
        puede = puede and x['neg']
        out.append(x)
    c['est'], c['total'] = out, z
    if c['cab'] + c['L'] >= z - 1e-9:
        raise Mal('la exploración no pasa de la punta')
    if c['L'] / c['d'] < 4:
        raise Mal('L/d')
    return c


def sigma(c, z):
    s = 0.0
    for e in c['est']:
        a, b = e['z1'], min(e['z2'], z)
        if b <= a:
            break
        seco = max(0.0, min(b, c['nf'] if c['nf'] is not None else b) - a)
        s += seco * e['g'] + (b - a - seco) * (e['gs'] - 9.81)
    return s


def zc(c, e):
    k = c['kdc'] if c['kdc'] is not None else (10 if e['phi'] < 30 else 15 if e['phi'] <= 36 else 20)
    return k * c['d']


def capacidad(c, L):
    d = c['d']
    per, ab = (math.pi * d, math.pi * d * d / 4) if c['sec'] == 'circular' else (4 * d, d * d)
    z0, zp = c['cab'], c['cab'] + L
    qs = fn = 0.0
    capas = []
    for e in c['est']:
        a, b = max(e['z1'], z0), min(e['z2'], zp)
        if b - a <= 1e-9:
            continue
        h = b - a
        r = {'nombre': e['nombre'], 'tipo': e['tipo'], 'desde': a, 'hasta': b, 'negativa': e['neg']}
        if e['neg']:
            f = 0.45 * h * (e['cu'] + e['cr']) * per
            fn += f
            r.update(alfa=1.0, friccion=None, aporte=-f)
        elif e['tipo'] == 'cohesivo':
            al = e['alfa']
            if al is None:
                if c['inst'] == 'excavado':
                    al = 0.45
                elif e['cu'] <= 192:
                    al = lineal(CU, ALFA['acero' if c['mat'] == 'acero' else 'otro'], e['cu'])
                else:
                    raise Mal('alfa')
            f = al * e['cu']
            if c['inst'] == 'excavado':
                f = min(f, 100.0)
            r.update(alfa=al, friccion=f, aporte=f * h * per)
        else:
            k = e['K']
            if k is None:
                if c['inst'] == 'excavado':
                    if d >= 0.70:
                        raise Mal('K')
                    k = 0.7
                else:
                    k = 0.5 if c['mat'] == 'acero' else 1.0
            de = e['delta'] if e['delta'] is not None else (20.0 if c['mat'] == 'acero' else 0.75 * e['phi'])
            zcr = zc(c, e)
            cortes = sorted({a, b} | {x for x in (zcr, c['nf']) if x is not None and a < x < b})
            area = sum((min(sigma(c, x), sigma(c, zcr)) + min(sigma(c, y), sigma(c, zcr))) / 2 * (y - x) for x, y in zip(cortes, cortes[1:]))
            f = k * math.tan(math.radians(de)) * area / h
            r.update(K=k, delta=de, zCritica=zcr, friccion=f, aporte=f * h * per)
        if not e['neg']:
            qs += r['aporte']
        capas.append(r)
    pt = next(e for e in c['est'] if e['z2'] > zp + 1e-9)
    if pt['neg']:
        raise Mal('punta en estrato con fricción negativa')
    if pt['tipo'] == 'cohesivo':
        nf, base = 9.0, pt['cu']
    else:
        nf = pt['Nq']
        if nf is None:
            if pt['phi'] < 26:
                raise Mal('Nq')
            nf = lineal(FI, NQ[c['inst']], min(pt['phi'], 40))
        base = sigma(c, min(zp, zc(c, pt)) if c['limPunta'] else zp)
    qb = nf * base * ab
    glob, par = (qs + qb) / c['fs'], qs / 1.5 + qb / 3
    return {'perimetro': per, 'areaPunta': ab, 'capas': capas, 'Qs': qs, 'Qb': qb, 'Qu': qs + qb, 'friccionNegativa': fn,
            'punta': {'tipo': pt['tipo'], 'nombre': pt['nombre'], 'factor': nf, 'esfuerzo': base},
            'QadmGlobal': glob, 'QadmParcial': par, 'Qadm': min(glob, par)}


def pilote(d):
    c = leer(d)
    r = capacidad(c, c['L'])
    r['pesoPilote'] = r['areaPunta'] * c['L'] * (24 if c['mat'] == 'hormigon' else 77 if c['mat'] == 'acero' else 9)
    r['limiteEstructural'] = 0.25 * c['fc'] * 1000 * r['areaPunta'] if c['mat'] == 'hormigon' else None
    g = d.get('grupo')
    n, rg = 1, None
    disp = r['Qadm']
    if g is not None:
        if not isinstance(g, dict):
            raise Mal('grupo')
        for k in ('nx', 'ny'):
            if isinstance(g.get(k), bool) or not isinstance(g.get(k), int) or not 1 <= g[k] <= 20:
                raise Mal(k)
        nx, ny, s = g['nx'], g['ny'], num(g, 's', c['d'], 20, abierto=True)
        n = nx * ny
        if n < 2:
            raise Mal('grupo')
        eta = 1 - math.degrees(math.atan(c['d'] / s)) * ((nx - 1) * ny + (ny - 1) * nx) / (90 * nx * ny)
        coh = r['punta']['tipo'] == 'cohesivo' and all(k['tipo'] == 'cohesivo' for k in r['capas'])
        rg = {'pilotes': n, 'metodo': 'bloque' if coh else 'eficiencia', 'eficiencia': None if coh else eta, 'bloque': None,
              'separacionRelativa': s / c['d'], 'cumpleSeparacion': c['inst'] == 'hincado' or s >= 3 * c['d'] - 1e-9}
        if coh:
            bx, by = sorted(((nx - 1) * s + c['d'], (ny - 1) * s + c['d']))
            util = [(k['hasta'] - k['desde'], e['cu']) for k in r['capas'] if not k['negativa'] for e in c['est'] if e['z1'] <= k['desde'] + 1e-9 < e['z2'] - 1e-9]
            lu = sum(h for h, _ in util)
            cus = sum(h * q for h, q in util) / lu if lu else 0.0
            ncg = 5 * (1 + .2 * bx / by) * (1 + .2 * c['L'] / bx) if c['L'] / bx <= 2.5 else 7.5 * (1 + .2 * bx / by)
            cub = r['punta']['esfuerzo']
            blo = 2 * lu * (bx + by) * cus + ncg * cub * bx * by
            rg['bloque'] = {'bx': bx, 'by': by, 'cuFuste': cus, 'cuPunta': cub, 'Ncg': ncg, 'Rg': blo}
            rg['Qadm'] = min(n * r['Qadm'], blo / c['fs'])
        else:
            rg['Qadm'] = eta * n * r['Qadm']
        disp = rg['Qadm'] / n
    r['grupo'] = rg
    r['QadmPorPilote'] = disp
    r['cargaPorPilote'] = c['N'] / n + r['friccionNegativa']
    r['relacion'] = r['cargaPorPilote'] / disp
    r['cumpleGeotecnia'] = r['cargaPorPilote'] <= disp
    r['cumpleEstructura'] = r['limiteEstructural'] is None or r['cargaPorPilote'] <= r['limiteEstructural']
    r['cumple'] = r['cumpleGeotecnia'] and r['cumpleEstructura'] and (rg is None or rg['cumpleSeparacion'])
    curva = []
    for L in range(math.ceil(max(1.0, 4 * c['d']) - 1e-9), 61):
        if c['cab'] + L >= c['total'] - 1e-9:
            break
        try:
            k = capacidad(c, L)
            curva.append({'L': L, 'Qs': k['Qs'], 'Qb': k['Qb'], 'Qadm': k['Qadm']})
        except Mal:
            curva.append({'L': L, 'Qs': None, 'Qb': None, 'Qadm': None})
    r['curva'] = curva
    return r


ARC = {'nombre': 'Arcilla media', 'tipo': 'cohesivo', 'espesor': 6, 'gamma': 18, 'gammaSat': 19, 'cu': 40}
FIR = {'nombre': 'Arcilla firme', 'tipo': 'cohesivo', 'espesor': 14, 'gamma': 19, 'gammaSat': 20, 'cu': 90}
ARE = {'nombre': 'Arena densa', 'tipo': 'granular', 'espesor': 12, 'gamma': 18, 'gammaSat': 20, 'phi': 34}
REL = {'nombre': 'Relleno blando', 'tipo': 'cohesivo', 'espesor': 4, 'gamma': 16, 'gammaSat': 17, 'cu': 15, 'negativa': True}
BASE = dict(instalacion='excavado', material='hormigon', seccion='circular', d=0.6, L=12, cabeza=1.5, nf=4, N=500, fc=21, estratos=[ARC, ARE])
GRUPO = {**BASE, 'N': 1700, 'grupo': {'nx': 2, 'ny': 2, 's': 1.8}}
COH = {**BASE, 'N': 1400, 'estratos': [ARC, FIR], 'grupo': {'nx': 3, 'ny': 2, 's': 1.8}}
HIN = {**BASE, 'instalacion': 'hincado', 'seccion': 'cuadrada', 'd': 0.35, 'L': 10, 'N': 350}
NEG = {**BASE, 'N': 350, 'L': 14, 'estratos': [REL, ARC, ARE]}
M13 = dict(instalacion='excavado', d=1.0, L=12, N=1450, kdc=1, limitarPunta=False, estratos=[
    {'nombre': 'CS', 'tipo': 'cohesivo', 'espesor': 6, 'gamma': 18.5, 'cu': 50, 'alfa': 0.6},
    {'nombre': 'S-F', 'tipo': 'granular', 'espesor': 20, 'gamma': 17.5, 'phi': 29.5, 'K': 1.2628, 'Nq': 10}])


def casos():
    out = []

    def a(id_, base, **k):
        d = {x: y for x, y in {**base, **k}.items() if y != '—'}
        out.append({'id': id_, 'tipo': 'pilote', 'datos': d})
    for n, b in (('base', BASE), ('grupo', GRUPO), ('coh', COH), ('hin', HIN), ('neg', NEG), ('m13', M13)):
        a(n, b)
        a(n + '-sin-nf', b, nf='—')
        a(n + '-nf0', b, nf=0)
        a(n + '-carga', b, N=6000)
        a(n + '-fs3', b, fsGlobal=3)
        for L in (3, 5, 8, 10, 15, 17):
            a(f'{n}-L{L}', b, L=L)
        for k, v in (('N', 0), ('d', 0), ('L', 1), ('L', 55), ('estratos', []), ('instalacion', 'x'), ('N', '5'), ('fsGlobal', 1), ('limitarPunta', 1)):
            a(f'{n}-mal-{k}-{v}', b, **{k: v})
        a(f'{n}-sin-d', b, d='—')
    for f in (22, 25.9, 26, 29.9, 30, 33.5, 36, 36.1, 39.5, 43):
        for i in ('excavado', 'hincado'):
            a(f'phi-{i}-{f}', BASE, instalacion=i, estratos=[ARC, {**ARE, 'phi': f}])
    for q in (8, 12, 30, 48, 70, 96, 150, 192, 200, 400):
        for i, m in (('excavado', 'hormigon'), ('hincado', 'hormigon'), ('hincado', 'acero'), ('hincado', 'madera')):
            a(f'cu-{i}-{m}-{q}', BASE, instalacion=i, material=m, estratos=[{**ARC, 'cu': q}, {**FIR, 'cu': q}])
    a('phi-22-Nq', BASE, estratos=[ARC, {**ARE, 'phi': 22, 'Nq': 4}])
    a('grande-sin-K', BASE, d=1.0)
    a('grande-con-K', BASE, d=1.0, estratos=[ARC, {**ARE, 'K': 0.6}])
    a('delta', BASE, estratos=[ARC, {**ARE, 'delta': 20}])
    a('kdc', BASE, kdc=8)
    a('kdc-sin-punta', BASE, kdc=8, limitarPunta=False)
    a('punta-en-frontera', BASE, cabeza=0, L=6)
    a('acero-excavado', BASE, material='acero')
    a('neg-residual', NEG, estratos=[{**REL, 'cuResidual': 8}, ARC, ARE])
    a('neg-abajo', NEG, estratos=[ARC, REL, ARE])
    a('neg-arena', NEG, estratos=[{**ARE, 'negativa': True}, ARC, ARE])
    a('neg-punta', NEG, estratos=[{**REL, 'espesor': 30}])
    a('grupo-junto', GRUPO, grupo={'nx': 2, 'ny': 2, 's': 1.5})
    a('grupo-hincado-junto', {**HIN, 'N': 1200}, grupo={'nx': 3, 'ny': 3, 's': 0.8})
    a('grupo-coh-ancho', COH, grupo={'nx': 8, 'ny': 8, 's': 1.8}, N=12000)
    a('grupo-coh-neg', COH, estratos=[REL, ARC, FIR])
    for g in ({'nx': 1, 'ny': 1, 's': 2}, {'nx': 2.5, 'ny': 2, 's': 2}, {'nx': 2, 'ny': 2, 's': 0.6}, 'x', {'nx': 2, 'ny': 2}):
        a(f'grupo-mal-{len(out)}', GRUPO, grupo=g)
    a('estrato-sin-cu', BASE, estratos=[{**ARC, 'cu': None}, ARE])
    a('gammaSat-menor', BASE, estratos=[{**ARC, 'gammaSat': 15}, ARE])
    return out


def autoprueba():
    f = []

    def cerca(n, a, b, t):
        if abs(a - b) > t:
            f.append(f'autoprueba {n}: {a} ≠ {b}')
    fi = math.radians(29.5)
    k = (math.tan(math.pi / 4 - fi / 2) ** 2 + math.tan(math.pi / 4 + fi / 2) ** 2 + 1 - math.sin(fi)) / 3
    cerca('K de FINE', k, 1.2628, 2e-4)
    r = pilote(M13)
    cerca('manual 13 fuste', r['Qs'] / 1.1, 676.82, .15)
    cerca('manual 13 punta', r['Qb'] / 1.1, 1542.24, .15)
    g = 1 - math.degrees(math.atan(1 / 3.9)) * 4 / 360
    cerca('manual 17 eficiencia', g, .84, .005)
    return f


def comparar(esp, obt, ruta, fallas):
    if isinstance(esp, dict):
        if not isinstance(obt, dict):
            fallas.append(f'{ruta}: falta'); return
        for k, v in esp.items():
            if k not in obt and v is not None:
                fallas.append(f'{ruta}.{k}: falta')
            else:
                comparar(v, obt.get(k), f'{ruta}.{k}', fallas)
    elif isinstance(esp, list):
        if not isinstance(obt, list) or len(obt) != len(esp):
            fallas.append(f'{ruta}: lista distinta'); return
        for i, v in enumerate(esp):
            comparar(v, obt[i], f'{ruta}[{i}]', fallas)
    elif isinstance(esp, bool) or esp is None or isinstance(esp, str):
        if obt != esp or isinstance(obt, bool) != isinstance(esp, bool):
            fallas.append(f'{ruta}: esperado {esp}, obtenido {obt}')
    elif isinstance(obt, bool) or not isinstance(obt, (int, float)) or abs(obt - esp) > 1e-6 * max(1, abs(esp)):
        fallas.append(f'{ruta}: esperado {esp:.6g}, obtenido {obt}')


MEMORIAS = {'pilote-excavado': BASE, 'pilote-hincado': HIN, 'pilote-grupo': GRUPO, 'pilote-grupo-arcilla': COH, 'pilote-friccion-negativa': NEG,
            'pilote-no-cumple': {**BASE, 'N': 2500}}
CITAS = ['Alva Hurtado', 'NAVFAC DM 7.2', 'GEO5', 'C.15.11.3', 'profundidad crítica', 'asentamiento', 'ensayo de carga']
PROHIBIDAS = ['preliminar', 'undefined', 'NaN', '318-19']


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def variantes(v, dec):
    dec = cifras_de(v, dec)
    # Punto decimal: codex/ESTANDAR-ENTREGABLES.md, §1. Los miles, sin separador o con espacio.
    s = f'{v:,.{dec}f}'
    return {s.replace(',', c) for c in ('', ' ')}


def documentos(fallas):
    p = subprocess.run(['node', 'tools/memorias_zapata.js'], cwd=RAIZ, capture_output=True, text=True)
    if p.returncode:
        fallas.append('memorias_zapata.js: ' + p.stderr[-600:]); return
    carpeta = RAIZ / 'tools/salida/memorias_zapata'
    for id_, datos in MEMORIAS.items():
        ruta = carpeta / f'{id_}.html'
        if not ruta.exists():
            fallas.append(f'{id_}.html: falta'); continue
        crudo = ruta.read_text(encoding='utf8')
        t = re.sub(r'<(style|script)[^>]*>.*?</\1>', ' ', crudo, flags=re.S)
        t = re.sub(r'\s+', ' ', unescape(re.sub(r'<[^>]+>', ' ', t))).replace('\u202f', ' ').replace('\xa0', ' ')
        meta = json.loads((carpeta / f'{id_}.json').read_text(encoding='utf8'))
        for k, v in datos.items():
            if meta['entrada'].get(k) != v:
                fallas.append(f'{id_}: el caso debe usar {k}={v}')
        esp = pilote(datos)
        comparar(esp, meta['resultado'], id_, fallas)
        for x in CITAS:
            if x.lower() not in t.lower():
                fallas.append(f'{id_}: falta «{x}»')
        for x in PROHIBIDAS:
            if x.lower() in t.lower():
                fallas.append(f'{id_}: no debe decir «{x}»')
        for k in ('Qs', 'Qb', 'Qadm', 'cargaPorPilote'):
            if not any(x in t for x in variantes(esp[k], 1)):
                fallas.append(f'{id_}: no aparece {k} = {esp[k]:.1f}')
        for capa in esp['capas']:
            if capa['nombre'] not in t:
                fallas.append(f'{id_}: falta el estrato {capa["nombre"]}')
        if ('No cumple' in t) != (not esp['cumple']):
            fallas.append(f'{id_}: el veredicto escrito no coincide (cumple={esp["cumple"]})')
        if 'FRAVA Zapata v' not in t or crudo.count('<svg') < 2:
            fallas.append(f'{id_}: falta la versión o los dos dibujos (perfil y curva)')


def main():
    fallas = autoprueba()
    lista, esperado = casos(), {}
    for c in lista:
        try:
            esperado[c['id']] = pilote(c['datos'])
        except Mal:
            esperado[c['id']] = None
    val = [r for r in esperado.values() if r]
    print(f'{len(lista)} casos, {len(val)} válidos, {sum(r["cumple"] for r in val)} cumplen')
    if '--solo-referencia' in sys.argv:
        for i in ('base', 'grupo', 'coh', 'hin', 'neg', 'm13'):
            r = esperado[i]
            print(i, {k: (round(v, 1) if isinstance(v, float) else v) for k, v in r.items() if k not in ('capas', 'curva')})
    else:
        with tempfile.TemporaryDirectory() as tmp:
            e, s = Path(tmp, 'e.json'), Path(tmp, 's.json')
            e.write_text(json.dumps(lista))
            p = subprocess.run(['node', 'tools/casos_zapata.js', str(e), str(s)], cwd=RAIZ, capture_output=True, text=True)
            if p.returncode or not s.exists():
                fallas.append('casos_zapata.js: ' + p.stderr[-600:])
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


if __name__ == "__main__":
    main()
