#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Agua (tarea 202). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades de aducción, red y colectores,
sumadas otra vez desde los tramos, el cumplimiento, el origen y la comparación de las condiciones de diseño.
Uso: python3 tools/validar_costos_agua.py   → termina con «N fallas».
"""
import importlib.util
import json
import math
import os
import subprocess
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ruta = os.path.join(RAIZ, '..', 'frava-pavimento', 'tools', 'validar_costos.py')
spec = importlib.util.spec_from_file_location('costos_pavimento', ruta)
ref = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ref)
falla, fallas = ref.falla, ref.fallas
MAT = {'pvc': 'PVC', 'aceroGalv': 'Acero galvanizado', 'hfDuctil': 'Hierro dúctil revestido'}


def nodo(js):
    return json.loads(subprocess.run(['node', '-e', js], cwd=RAIZ, check=True, capture_output=True, text=True).stdout)


def correr(casos):
    with tempfile.TemporaryDirectory() as t:
        e, s = os.path.join(t, 'e.json'), os.path.join(t, 's.json')
        json.dump(casos, open(e, 'w'))
        subprocess.run(['node', 'tools/casos_costos_agua.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


C = nodo("""const c=require('./tools/casos_agua.js');console.log(JSON.stringify({a:c.casosAduccionTabla,r:c.casosRed,
  s:c.casosColectorTabla,p:c.casoPluvialTabla,rt:c.casoRedTabla}))""")
ADU = {'perfil': C['a']['largo']['perfil'], 'Q': 4.5}
DOS, RED, SAN, PLU = C['a']['diametros'], C['rt'], C['s']['colector_largo'], C['p']
IDS = [t['id'] for t in RED['tramos']]
ELEGIDA = {**RED, 'automatico': False, 'diametrosPorTramo': {i: 0.1016 for i in IDS}}
AUTO = 'Ø automático'
CASOS = [  # (caso, tipo, datos, ancho, nombre, cumple)
    ('aducción', 'aduccion', ADU, .6, f'Aducción · PVC · 90 m.c.a. · {AUTO}', None),
    ('aducción con otro caudal', 'aduccion', {**ADU, 'Q': 3}, .6, f'Aducción · PVC · 90 m.c.a. · {AUTO}', None),
    ('aducción de acero', 'aduccion', {**ADU, 'material': 'aceroGalv'}, .6, f'Aducción · Acero galvanizado · 90 m.c.a. · {AUTO}', None),
    ('aducción más profunda', 'aduccion', {**ADU, 'recubrimiento': 1}, None, f'Aducción · PVC · 90 m.c.a. · {AUTO}', None),
    ('aducción de dos diámetros', 'aduccion', DOS, .7, 'Aducción · PVC · 90 m.c.a. · Ø 101.6 / 76.2 mm', None),
    ('aducción de un diámetro', 'aduccion', {**ADU, 'D': .1524}, .6, 'Aducción · PVC · 90 m.c.a. · Ø 152.4 mm', None),
    ('red cerrada', 'red', RED, None, f'Red cerrada · PVC · {AUTO}', True),
    ('red con más población', 'red', {**RED, 'Pf': 2600}, None, f'Red cerrada · PVC · {AUTO}', True),
    ('red elegida', 'red', ELEGIDA, None, 'Red cerrada · PVC · Ø elegidos', None),
    ('colector', 'sanitario', SAN, .8, f'Colector sanitario · {AUTO}', True),
    ('colector con otra dotación', 'sanitario', {**SAN, 'Dot': SAN['Dot'] * 1.1}, .8, f'Colector sanitario · {AUTO}', True),
    ('colector con caídas', 'sanitario', C['s']['colector_caidas'], .8, f'Colector sanitario · {AUTO}', True),
    ('colector de 200', 'sanitario', {**SAN, 'Dmin': 200}, None, f'Colector sanitario · {AUTO}', True),
    ('pluvial', 'pluvial', PLU, .9, f'Colector pluvial · {AUTO}', True),
    ('pluvial con otro período', 'pluvial', {**PLU, 'f': 10}, .9, f'Colector pluvial · {AUTO}', None),
    ('pluvial elegido', 'pluvial', {**PLU, 'diametrosPorTramo': {t['id']: 400 for t in PLU['tramos']}}, .9, 'Colector pluvial · Ø elegidos', None),
]
IGUALES = [('aducción', 'aducción con otro caudal'), ('red cerrada', 'red con más población'), ('colector', 'colector con otra dotación'), ('pluvial', 'pluvial con otro período')]
DISTINTOS = [('aducción', 'aducción de acero'), ('aducción', 'aducción más profunda'), ('aducción', 'aducción de un diámetro'), ('red cerrada', 'red elegida'),
             ('colector', 'colector de 200'), ('pluvial', 'pluvial elegido')]
mm = lambda D: f'{round(D * 1000, 2):g}'  # noqa: E731


def motores():
    return nodo("""const M={aduccion:require('./src/calc/aduccion').calcularAduccion,red:require('./src/calc/red').calcularRed,
      sanitario:require('./src/calc/sanitario').calcularSanitario,pluvial:require('./src/calc/pluvial').calcularPluvial};
      console.log(JSON.stringify(""" + json.dumps([c[1:3] for c in CASOS]) + ".map(([t,d])=>M[t](d))))")


def esperado(tipo, r, ancho):
    filas, metros, corte = [], {}, 0
    terreno = {c['id']: c['terreno'] for c in r.get('camaras', []) if 'id' in c}
    if tipo == 'aduccion':
        for p, q in zip(r['puntos'], r['puntos'][1:]):
            medio = (p['x'] + q['x']) / 2
            t = next(t for t in r['tramos'] if t['desde'] <= medio <= t['hasta'])
            metros[t['D']] = metros.get(t['D'], 0) + math.hypot(q['x'] - p['x'], q['tubo'] - p['tubo'])
            corte += (q['x'] - p['x']) * (p['terreno'] - p['tubo'] + q['terreno'] - q['tubo']) / 2
        filas = [(f'Tubería {MAT[r["entrada"]["material"]]} Ø {mm(D)} mm · {r["entrada"]["presionTrabajo"]:g} m.c.a.', L, 'm') for D, L in metros.items()]
        filas += [('Cámara rompe-presión', len(r['camaras']), 'ud'), ('Ventosa', len(r['valvulasAire']), 'ud'), ('Purga', len(r['purgas']), 'ud')]
    else:
        for t in r['tramos']:
            metros[t['D']] = metros.get(t['D'], 0) + t['Lincl']
            if tipo != 'red':
                corte += t['L'] * (terreno[t['a']] - t['fondoA'] + terreno[t['b']] - t['fondoB']) / 2
        filas = [(('Tubería PVC' if tipo == 'red' else 'Tubería') + f' Ø {mm(D)} mm', metros[D], 'm') for D in sorted(metros, reverse=True)]
        if tipo != 'red':
            caidas = [k['tipoCaida'] for c in r['camaras'] for k in c['caidas'] if k['caida'] > 1e-6]
            filas += [('Cámara de inspección: base y tapa', len(r['camaras']), 'ud'), ('Cuerpo de cámara', sum(c['profundidad'] for c in r['camaras']), 'm'),
                      *((f'Caída en cámara · {x}', caidas.count(x), 'ud') for x in dict.fromkeys(caidas))]
    if ancho and tipo != 'red':
        filas.append(('Excavación', corte * ancho, 'm³'))
    return [f for f in filas if f[1]]


def condiciones(tipo, d, r):
    if tipo == 'aduccion':
        return {'caudal': d['Q'], 'desnivel': r['entrada']['inicial'] - r['entrada']['llegada']}
    if tipo == 'red':
        return {'caudal': r['Qdemanda']}
    if tipo == 'sanitario':
        return {'poblacion': d['P']}
    return {'area': sum(t['area_ha'] for t in r['tramos']), 'retorno': r['entrada']['f']}


def transferencia():
    llevados, origen = correr([{'id': c, 'tipo': 'costos-diseno', 'datos': {'tipo': t, 'datos': d, 'anchoZanja': a}} for c, t, d, a, *_ in CASOS]), {}
    for (cid, tipo, d, ancho, nombre, cumple), m, s in zip(CASOS, motores(), llevados):
        if not m['ok']:
            falla(f'{cid}: el caso de prueba ya no sirve: {m["errores"]}')
            continue
        r = s.get('resultado')
        if not s['ok'] or not r:
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        bien = all(v['ok'] for v in m.get('verificaciones', []))
        if cumple is not None and bien is not cumple:
            falla(f'{cid}: el caso de prueba ya no sirve')
        origen[cid] = str(r.get('origen'))
        if r.get('cumple') is not bien or not origen[cid].startswith(tipo + '-') or r.get('nombre') != nombre:
            falla(f'{cid}: «{r.get("nombre")}», {origen[cid]}, cumple = {r.get("cumple")}; se esperaba «{nombre}», {tipo}-…, {bien}')
        quiere, ps = esperado(tipo, m, ancho), r.get('partidas') or []
        if [(p.get('concepto'), p.get('unidad')) for p in ps] != [(c, u) for c, _, u in quiere]:
            falla(f'{cid}: partidas {[(p.get("concepto"), p.get("unidad")) for p in ps]}, se esperaban {[(c, u) for c, _, u in quiere]}')
            continue
        for p, (c, v, u) in zip(ps, quiere):
            if not ref.cerca(p.get('cantidad'), v, ab=1e-6):
                falla(f'{cid}: {c} = {p.get("cantidad")} {u}, se esperaba {v}')
            if p.get('precio') not in (None, ''):
                falla(f'{cid}: {c} trae un precio que nadie escribió: {p.get("precio")}')
        k, cond = r.get('condiciones') or {}, condiciones(tipo, d, m)
        for a, v in cond.items():
            if not ref.cerca(k.get(a), v, ab=1e-9):
                falla(f'{cid}: condiciones.{a} = {k.get(a)}, se esperaba {v}')
        if set(k) - set(cond):
            falla(f'{cid}: condiciones de más: {set(k) - set(cond)}')
    for pares, igual in ((IGUALES, True), (DISTINTOS, False)):
        for a, b in pares:
            if a in origen and b in origen and (origen[a] == origen[b]) is not igual:
                falla(f'«{a}» y «{b}» deben tener {"el mismo origen" if igual else "orígenes distintos"}: {origen[a]}, {origen[b]}')
    malo = correr([{'id': 'x', 'tipo': 'costos-diseno', 'datos': {'tipo': 'sanitario', 'datos': SAN, 'anchoZanja': -1}}])[0]
    if malo['ok']:
        falla('acepta un ancho de zanja negativo')


def motor():
    base = {'caudal': 5, 'desnivel': 25}
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, 'condiciones': {**base, **c}}  # noqa: E731
    caso = lambda *a: {**ref.BASE, 'periodo': 20, 'alternativas': list(a)}  # noqa: E731
    pruebas = {'demandas distintas': (caso(alt('A', 900), alt('B', 700, caudal=6), alt('C', 800, desnivel=30)), ('Caudal', 'Desnivel', '«C»')),
               'iguales': (caso(alt('A', 900), alt('B', 700)), ()), 'fhwa': (ref.FHWA, ())}
    for (n, (d, textos)), s in zip(pruebas.items(), correr([{'id': n, 'tipo': 'costos', 'datos': d} for n, (d, _) in pruebas.items()])):
        if not s['ok']:
            falla(f'{n}: rechazado: {s["errores"]}')
            continue
        ref.comparar(n, d, s['resultado'])
        avisos = [x for x in s['resultado']['avisos'] if 'condiciones de diseño' in x.lower()]
        if bool(avisos) != bool(textos) or any(t not in ' '.join(avisos) for t in textos):
            falla(f'{n}: avisos de condiciones: {avisos}')
        if any('35 años' in x or 'rehabilitación' in x for x in s['resultado']['avisos']):
            falla(f'{n}: los avisos de pavimentos no valen aquí')
    p = [{'concepto': 'Tubería', 'cantidad': 1, 'unidad': 'm', 'precio': 1}]
    mezcla = caso(*({'nombre': n, 'origen': o, 'cumple': True, 'condiciones': {}, 'partidas': p} for n, o in (('A', 'red-x'), ('B', 'sanitario-x'))))
    s = correr([{'id': 'm', 'tipo': 'costos', 'datos': mezcla}])[0]
    junto = ' '.join((s.get('resultado') or {}).get('avisos', []))
    for t in ('obras de distinto tipo', 'La excavación no está incluida en', 'sumideros y las conexiones domiciliarias'):
        if t not in junto:
            falla(f'mezcla de obras: falta el aviso «{t}»')


def memorias():
    subprocess.run(['node', 'tools/memorias_costos_agua.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_costos_agua', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Agua'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'Espesor (cm)', 'compactación', 'm² de losa', 'metro de canal', 'FRAVA Losa', 'pilotes'):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de otra app')
        if cid == 'costos-disenos':
            if len({a.get('origen') for a in d['alternativas']}) != 3 or not all(str(a.get('origen')).startswith('aduccion-') for a in d['alternativas']):
                falla(f'{cid}: debe comparar la misma aducción en tres materiales')
            for t in ('obra completa', 'un solo ancho de zanja', 'Hierro dúctil revestido'):
                if t not in plano:
                    falla(f'{cid}: falta «{t}»')


if __name__ == '__main__':
    transferencia()
    motor()
    memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
