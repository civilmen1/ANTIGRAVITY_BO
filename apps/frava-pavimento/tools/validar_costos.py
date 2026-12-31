#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Pavimento (tarea 194). Codex no lo modifica.

Fuente: FHWA-SA-98-079 (codex/fuentes/costo-ciclo-vida.md). Corre tools/casos_pavimento.js (tipo «costos») y
tools/memorias_pavimento.js (costos-fhwa, costos-partidas, costos-cambio) y los compara con su propio cálculo.
Uso: python3 tools/validar_costos.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import random
import re
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_pavimento')
fallas = []


def falla(m):
    fallas.append(m)
    print('FALLA:', m)


def cerca(a, b, rel=1e-6, ab=1e-4):
    return a is not None and b is not None and abs(a - b) <= max(ab, rel * abs(b))


# ---------------------------------------------------------------- referencia
def inversion(alt, area):
    if alt.get('inversion') is not None:
        return alt['inversion']
    return sum((area * p['espesor'] / 100 if p.get('espesor') is not None else p['cantidad']) * p['precio'] for p in alt['partidas'])


def residual(alt, n):
    con = [x for x in sorted(alt.get('intervenciones', []), key=lambda x: x['anio']) if x.get('vida') is not None]
    if not con:
        return 0
    u = con[-1]
    return u['costo'] * max(0, min(u['vida'], u['anio'] + u['vida'] - n)) / u['vida']


def vp(alt, d, tasa):
    """(entidad, usuario) en valor presente."""
    n, i = d['periodo'], tasa / 100
    f = lambda k: 1 / (1 + i) ** k  # noqa: E731
    ent = inversion(alt, d.get('area')) - residual(alt, n) * f(n)
    ent += alt.get('mantenimiento', 0) * sum(f(k) for k in range(1, n + 1))
    usu = alt.get('usuarioInicial', 0)
    for x in alt.get('intervenciones', []):
        ent += x['costo'] * f(x['anio'])
        usu += x.get('usuario', 0) * f(x['anio'])
    return ent, usu


def caue(v, n, tasa):
    i = tasa / 100
    return v / n if i == 0 else v * i * (1 + i) ** n / ((1 + i) ** n - 1)


def mejor(d, tasa, total):
    vs = [(sum(vp(a, d, tasa)) if total else vp(a, d, tasa)[0], k) for k, a in enumerate(d['alternativas']) if a['cumple']]
    return min(vs)[1] if vs else None


def intervalo(d):
    return d.get('tasaMin', max(0, d['tasa'] - 3)), d.get('tasaMax', d['tasa'] + 3)


def cambios(d, total):
    lo, hi = intervalo(d)
    out, paso, N = [], (hi - lo) / 4000, 4000
    ant = mejor(d, lo, total)
    for k in range(1, N + 1):
        t = lo + k * paso
        m = mejor(d, t, total)
        if m != ant:
            a, b = t - paso, t
            for _ in range(50):
                c = (a + b) / 2
                if mejor(d, c, total) == ant:
                    a = c
                else:
                    b = c
            out.append((a, ant, m))
            ant = m
    return out


# ---------------------------------------------------------------- casos
BASE = {'periodo': 35, 'tasa': 4, 'tasaMin': 2, 'tasaMax': 6, 'fuenteTasa': 'FHWA-SA-98-079 p. 7',
        'precios': {'moneda': 'miles de USD', 'fecha': '1998-09', 'fuente': 'FHWA-SA-98-079 tabla 2.17'}}


def iv(anio, costo, usuario, vida):
    return {'concepto': 'Rehabilitación', 'anio': anio, 'costo': costo, 'usuario': usuario, 'vida': vida}


FHWA = {**BASE, 'alternativas': [
    {'nombre': 'Alternativa 1', 'cumple': True, 'inversion': 975, 'usuarioInicial': 200,
     'intervenciones': [iv(10, 200, 269, 10), iv(20, 200, 361, 10), iv(30, 200, 485, 10)]},
    {'nombre': 'Alternativa 2', 'cumple': True, 'inversion': 1100, 'usuarioInicial': 300,
     'intervenciones': [iv(15, 325, 269, 15), iv(30, 325, 361, 15)]}]}
PUBLICADO = {2: (2266, 2112), 3: (2081, 1987), 4: (1934, 1886), 5: (1815, 1805), 6: (1718, 1739)}


def al_azar(g):
    n = g.randint(20, 50)
    alts = []
    for k in range(g.randint(2, 5)):
        a = {'nombre': f'Opción {k + 1}', 'cumple': g.random() < 0.8, 'mantenimiento': round(g.uniform(0, 5), 2), 'intervenciones': []}
        if g.random() < 0.5:
            a['inversion'] = round(g.uniform(100, 400), 2)
        else:
            a['partidas'] = [{'concepto': 'Capa', 'espesor': g.randint(5, 30), 'precio': round(g.uniform(1, 9), 2)},
                             {'concepto': 'Obra', 'cantidad': g.randint(1, 9), 'unidad': 'glb', 'precio': round(g.uniform(1, 9), 2)}]
        for anio in sorted(g.sample(range(1, n), g.randint(0, 4))):
            x = {'concepto': 'Refuerzo', 'anio': anio, 'costo': round(g.uniform(5, 150), 2)}
            if g.random() < 0.6:
                x['vida'] = g.randint(3, 25)
            if g.random() < 0.5:
                x['usuario'] = round(g.uniform(1, 90), 2)
            a['intervenciones'].append(x)
        g.shuffle(a['intervenciones'])
        alts.append(a)
    d = {**BASE, 'periodo': n, 'tasa': round(g.uniform(0, 15), 2), 'area': 100, 'alternativas': alts}
    del d['tasaMin'], d['tasaMax']
    return d


def correr(casos):
    with tempfile.TemporaryDirectory() as t:
        e, s = os.path.join(t, 'e.json'), os.path.join(t, 's.json')
        json.dump(casos, open(e, 'w'))
        subprocess.run(['node', 'tools/casos_pavimento.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


def comparar(cid, d, r):
    n = d['periodo']
    if len(r.get('alternativas', [])) != len(d['alternativas']):
        return falla(f'{cid}: el resultado no trae todas las alternativas')
    for a, x in zip(d['alternativas'], r['alternativas']):
        ent, usu = vp(a, d, d['tasa'])
        esperado = {'inversion': inversion(a, d.get('area')), 'residual': residual(a, n), 'VP': ent, 'CAUE': caue(ent, n, d['tasa']),
                    'VPusuario': usu, 'VPtotal': ent + usu}
        for k, v in esperado.items():
            if not cerca(x.get(k), v):
                falla(f'{cid} · {a["nombre"]}: {k} = {x.get(k)}, se esperaba {v:.6f}')
        if x.get('cumple') is not a['cumple'] or x.get('nombre') != a['nombre']:
            falla(f'{cid} · {a["nombre"]}: nombre o cumple no coinciden')
    orden = sorted((k for k, a in enumerate(d['alternativas']) if a['cumple']), key=lambda k: vp(d['alternativas'][k], d, d['tasa'])[0])
    if r.get('orden') != orden:
        falla(f'{cid}: orden {r.get("orden")}, se esperaba {orden}')
    if r.get('elegida') != (orden[0] if orden else None):
        falla(f'{cid}: elegida {r.get("elegida")}, se esperaba {orden[:1]}')
    if r.get('elegidaTotal') != mejor(d, d['tasa'], True):
        falla(f'{cid}: elegidaTotal {r.get("elegidaTotal")}')
    lo, hi = intervalo(d)
    s = r.get('sensibilidad') or []
    if len(s) != 5 or not cerca(s[0]['tasa'], lo) or not cerca(s[-1]['tasa'], hi):
        return falla(f'{cid}: la sensibilidad lleva 5 tasas iguales entre {lo} y {hi}')
    for f in s:
        for a, v, t in zip(d['alternativas'], f['VP'], f['VPtotal']):
            ent, usu = vp(a, d, f['tasa'])
            if not cerca(v, ent) or not cerca(t, ent + usu):
                falla(f'{cid}: sensibilidad a {f["tasa"]} % de {a["nombre"]}: {v} y {t}, se esperaba {ent:.4f} y {ent + usu:.4f}')
        if f.get('elegida') != mejor(d, f['tasa'], False):
            falla(f'{cid}: sensibilidad a {f["tasa"]} %: elegida {f.get("elegida")}')
    for clave, total in (('cambios', False), ('cambiosTotal', True)):
        ref, got = cambios(d, total), r.get(clave)
        if got is None or len(got) != len(ref) or any(abs(g['tasa'] - t) > 0.005 or g['de'] != de or g['a'] != a for g, (t, de, a) in zip(got, ref)):
            falla(f'{cid}: {clave} = {got}, se esperaba {[(round(t, 3), de, a) for t, de, a in ref]}')


def cambiar(d, ruta, v):
    d = json.loads(json.dumps(d))
    p = d
    for k in ruta[:-1]:
        p = p[k]
    if v is None:
        p.pop(ruta[-1], None)
    else:
        p[ruta[-1]] = v
    return d


MALOS = [  # (nombre, ruta, valor o None para borrar, texto que debe llevar algún error)
    ('una sola alternativa', ['alternativas'], FHWA['alternativas'][:1], 'dos alternativas'),
    ('sin tasa', ['tasa'], None, 'no realizada'), ('tasa negativa', ['tasa'], -1, ''), ('sin fuente de la tasa', ['fuenteTasa'], '', 'no realizada'),
    ('sin moneda', ['precios', 'moneda'], '', 'no realizada'), ('sin fecha', ['precios', 'fecha'], '', 'no realizada'),
    ('sin fuente de precios', ['precios', 'fuente'], '', 'no realizada'),
    ('sin inversión', ['alternativas', 0, 'inversion'], None, 'no realizada'), ('sin cumple', ['alternativas', 0, 'cumple'], None, 'cumple'),
    ('periodo con decimales', ['periodo'], 30.5, ''), ('intervención al final', ['alternativas', 0, 'intervenciones', 0, 'anio'], 35, 'año'),
    ('intervención en el año 0', ['alternativas', 0, 'intervenciones', 0, 'anio'], 0, 'año'),
    ('costo negativo', ['alternativas', 1, 'intervenciones', 0, 'costo'], -5, ''), ('vida nula', ['alternativas', 1, 'intervenciones', 0, 'vida'], 0, 'vida'),
    ('sin costo de la intervención', ['alternativas', 1, 'intervenciones', 0, 'costo'], None, 'no realizada'),
    ('capa sin área', ['alternativas', 0], {'nombre': 'C', 'cumple': True, 'partidas': [{'concepto': 'Capa', 'espesor': 10, 'precio': 5}]}, 'área'),
    ('nombres repetidos', ['alternativas', 1, 'nombre'], 'Alternativa 1', 'nombre'),
    ('sensibilidad sin la tasa', ['tasaMin'], 5, 'sensibilidad'),
]


def motor():
    g = random.Random(194)
    ninguna = cambiar(cambiar(FHWA, ['alternativas', 0, 'cumple'], False), ['alternativas', 1, 'cumple'], False)
    una = cambiar(FHWA, ['alternativas', 1, 'cumple'], False)
    buenos = [('fhwa', FHWA), ('ninguna', ninguna), ('una', una), ('tasa cero', {**FHWA, 'tasa': 0, 'tasaMin': 0}),
              ('corto', cambiar(cambiar(FHWA, ['periodo'], 34), ['tasa'], 3))] + [(f'azar {k}', al_azar(g)) for k in range(60)]
    casos = [{'id': i, 'tipo': 'costos', 'datos': d} for i, d in buenos] + \
            [{'id': m[0], 'tipo': 'costos', 'datos': cambiar(FHWA, m[1], m[2])} for m in MALOS]
    for (i, d), s in zip(buenos, casos_ := correr(casos)):
        if not s['ok']:
            falla(f'{i}: rechazado: {s["errores"]}')
            continue
        comparar(i, d, s['resultado'])
    for m, s in zip(MALOS, casos_[len(buenos):]):
        if s['ok'] or not s['errores']:
            falla(f'{m[0]}: debía rechazarse')
        elif m[3] and not any(m[3].lower() in e.lower() for e in s['errores']):
            falla(f'{m[0]}: el error debe mencionar «{m[3]}»: {s["errores"]}')
    # Tablas 2.18 a 2.20 de la fuente, con ±1.
    f = casos_[0]['resultado']
    if f:
        for x in f['sensibilidad']:
            for v, p in zip(x['VPtotal'], PUBLICADO[round(x['tasa'])]):
                if abs(v - p) > 1:
                    falla(f'FHWA a {x["tasa"]} %: {v:.1f}, publicado {p}')
        if not f['cambiosTotal'] or abs(f['cambiosTotal'][0]['tasa'] - 5.29) > 0.01:
            falla(f'FHWA: la tasa de cambio con costos del usuario es 5.29 %, salió {f["cambiosTotal"]}')


# ---------------------------------------------------------------- memorias
def texto(x):
    return re.sub(r'\s+', ' ', htmlmod.unescape(re.sub(r'<[^>]+>', ' ', x))).strip()


def tablas(doc):
    out = []
    for t in re.findall(r'<table[^>]*>(.*?)</table>', doc, re.S):
        filas = [[texto(c) for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', f, re.S)] for f in re.findall(r'<tr[^>]*>(.*?)</tr>', t, re.S)]
        out.append([f for f in filas if f])
    return out


CABEZA = ['Alternativa', 'Cumple', 'Inversión', 'Valor presente', 'Costo anual', 'Costo del usuario']
FLUJO = ['Año', 'Concepto', 'Entidad', 'Usuario', 'Factor', 'Valor presente']
CONDICION = {
    'costos-fhwa': lambda d: d['periodo'] == 35 and d['tasa'] == 4 and len(d['alternativas']) == 2,
    'costos-partidas': lambda d: any(a.get('partidas') for a in d['alternativas']) and any(a.get('mantenimiento') for a in d['alternativas'])
    and any(not a['cumple'] for a in d['alternativas']) and len(d['alternativas']) >= 3,
    'costos-cambio': lambda d: bool(cambios(d, False)),
}


def dos(v):
    return f'{v:.2f}'


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def igual(txt, v, dec=2):
    dec = cifras_de(v, dec)
    try:
        return re.fullmatch(rf'-?\d+\.\d{{{dec}}}', txt.replace('−', '-')) and abs(float(txt.replace('−', '-')) - v) <= 0.6 * 10 ** -dec
    except ValueError:
        return False


def memorias():
    subprocess.run(['node', 'tools/memorias_pavimento.js'], cwd=RAIZ, check=True)
    for cid, cond in CONDICION.items():
        h, j = (os.path.join(SALIDA, cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        if datos['tipo'] != 'costos' or not cond(d):
            falla(f'{cid}: la entrada no cumple lo que pide el caso')
            continue
        comparar(cid, d, r)
        plano = texto(doc)
        h2 = [texto(x) for x in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not h2 or 'Datos de entrada' not in h2[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        if not any('Comparación económica' in x for x in h2):
            falla(f'{cid}: falta la sección «Comparación económica»')
        if not re.search(r'counter\(page\)', doc):
            falla(f'{cid}: sin numeración de páginas')
        tt = tablas(doc)
        comp = next((t for t in tt if t[0] == CABEZA), None)
        if not comp:
            falla(f'{cid}: falta la tabla {CABEZA}')
        else:
            for a, f in zip(d['alternativas'], comp[1:]):
                ent, usu = vp(a, d, d['tasa'])
                if f[0] != a['nombre'] or f[1] != ('Sí' if a['cumple'] else 'No') or not all(
                        igual(c, v) for c, v in zip(f[2:], (inversion(a, d.get('area')), ent, caue(ent, d['periodo'], d['tasa']), usu))):
                    falla(f'{cid}: fila {f}; se esperaba VP {dos(ent)}')
        flujos = [t for t in tt if t[0] == FLUJO]
        if len(flujos) != len(d['alternativas']):
            falla(f'{cid}: {len(flujos)} tablas de flujo {FLUJO}; va una por alternativa')
        for a, t in zip(d['alternativas'], flujos):
            i, n = d['tasa'] / 100, d['periodo']
            esperadas = {str(x['anio']) for x in a.get('intervenciones', [])} | {'0'} | ({f'1 a {n}'} if a.get('mantenimiento') else set())
            if residual(a, n):
                esperadas.add(str(n))
            if not esperadas <= {f[0] for f in t[1:]}:
                falla(f'{cid} · {a["nombre"]}: el flujo muestra los años {[f[0] for f in t[1:]]}, faltan {esperadas - {f[0] for f in t[1:]}}')
            if not igual(t[-1][-1], vp(a, d, d['tasa'])[0]) or t[-1][0] != 'Total':
                falla(f'{cid} · {a["nombre"]}: la última fila es «Total» con el valor presente de la entidad: {t[-1]}')
            for f in t[1:-1]:
                if f[0].isdigit() and not igual(f[4], 1 / (1 + i) ** int(f[0]), 4):
                    falla(f'{cid} · {a["nombre"]}: factor del año {f[0]} = {f[4]} (4 decimales)')
        sens = next((t for t in tt if t[0][0] == 'Tasa (%)'), None)
        if not sens or len(sens) != 6 or sens[0][1:-1] != [a['nombre'] for a in d['alternativas']] or sens[0][-1] != 'Elegida':
            falla(f'{cid}: falta la tabla de sensibilidad «Tasa (%) | alternativas | Elegida» con 5 tasas')
        else:
            for f, x in zip(sens[1:], r['sensibilidad']):
                if not all(igual(c, v) for c, v in zip(f[1:-1], x['VP'])) or f[-1] != d['alternativas'][x['elegida']]['nombre']:
                    falla(f'{cid}: sensibilidad {f}')
        nombre = d['alternativas'][r['elegida']]['nombre']
        frases = ['FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{nombre}»', d['fuenteTasa'], d['precios']['moneda'],
                  d['precios']['fecha'], d['precios']['fuente'], 'precios constantes']
        if r['cambios']:
            frases.append(f'{r["cambios"][0]["tasa"]:.2f} %')
        if r['elegida'] != r['elegidaTotal']:
            frases.append(f'Con los costos del usuario se elegiría «{d["alternativas"][r["elegidaTotal"]]["nombre"]}»')
        for f in frases:
            if f not in plano:
                falla(f'{cid}: la memoria no dice «{f}»')
        for p in ('p. 4', 'p. 13'):
            if p not in plano:
                falla(f'{cid}: falta la cita de la {p} de la fuente')
        if re.search(r'\d,\d', plano) or re.search(r'preliminar|NaN|undefined|Infinity', plano):
            falla(f'{cid}: coma decimal o texto indebido')


if __name__ == '__main__':
    if '--referencia' in sys.argv:   # comprueba la referencia contra la fuente, sin la app
        for t, p in PUBLICADO.items():
            for a, v in zip(FHWA['alternativas'], p):
                assert abs(sum(vp(a, FHWA, t)) - v) <= 1, (t, v)
        print('total', cambios(FHWA, True), '· entidad', cambios(FHWA, False), [vp(a, FHWA, 4) for a in FHWA['alternativas']])
        sys.exit()
    motor()
    memorias()
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)
