#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Vial (tarea 203). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades del cajón y de la cuneta por metro,
calculadas otra vez, el cumplimiento que se transfiere, el origen y la comparación de las condiciones.
Uso: python3 tools/validar_costos_vial.py   → termina con «N fallas».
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


def nodo(js):
    return json.loads(subprocess.run(['node', '-e', js], cwd=RAIZ, check=True, capture_output=True, text=True).stdout)


def correr(casos):
    with tempfile.TemporaryDirectory() as t:
        e, s = os.path.join(t, 'e.json'), os.path.join(t, 's.json')
        json.dump(casos, open(e, 'w'))
        subprocess.run(['node', 'tools/casos_costos_vial.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


HID = {'Q': 5, 'B': 1.5, 'D': 1.5, 'nCeldas': 1, 'L': 20, 'S': .01, 'n': .013, 'entrada': '8-2', 'TW': .8, 'cotaEntrada': 100, 'fClima': 1}
EST = {'luz': 1.5, 'altura': 1.5, 'celdas': 1, 'espesorLosaSuperior': .25, 'espesorLosaInferior': .25, 'espesorMuro': .25,
       'relleno': 2.5, 'gammaSuelo': 21.6, 'phiSuelo': 29, 'fc': 21, 'fy': 420}
CUN = {'Q': .05, 'z1': 4, 'z2': 25, 'SL': .01, 'n': .016, 'h': .3, 'fClima': 1}


def cajon(h=None, **e):
    est = {**EST, **e}
    return {'tipo': 'cajon', 'hidraulica': {**HID, 'B': est['luz'], 'D': est['altura'], 'nCeldas': est['celdas'], **(h or {})}, 'estructura': est}


def cuneta(**k):
    return {'tipo': 'cuneta', 'datos': {**CUN, **k}}


CASOS = [  # (caso, datos, nombre, cumple)
    ('cajón', cajon(), 'Cajón 1 celda · 1.5 × 1.5 m', True),
    ('cajón con otro caudal', cajon({'Q': 6, 'S': .02, 'L': 30, 'fClima': 1.1}), 'Cajón 1 celda · 1.5 × 1.5 m', True),
    ('cajón con más relleno', cajon(relleno=3, phiSuelo=30), 'Cajón 1 celda · 1.5 × 1.5 m', None),
    ('dos celdas', cajon(celdas=2), 'Cajón 2 celdas · 1.5 × 1.5 m', True),
    ('tres celdas desiguales', cajon(celdas=3, luz=2, altura=1.5, espesorLosaSuperior=.3, espesorLosaInferior=.35, espesorMuro=.2), 'Cajón 3 celdas · 2 × 1.5 m', None),
    ('muro más grueso', cajon(espesorMuro=.3), 'Cajón 1 celda · 1.5 × 1.5 m', None),
    ('hormigón de 28', cajon(fc=28), 'Cajón 1 celda · 1.5 × 1.5 m', None),
    ('suelo débil', cajon(qadm=20), 'Cajón 1 celda · 1.5 × 1.5 m', False),
    ('losa delgada', cajon(luz=3, altura=2, espesorLosaSuperior=.15, relleno=4), 'Cajón 1 celda · 3 × 2 m', False),
    ('cuneta', cuneta(), 'Cuneta · n 0.016 · z 4 / 25 · h 0.3 m', True),
    ('cuneta con otro caudal', cuneta(Q=.08, SL=.02), 'Cuneta · n 0.016 · z 4 / 25 · h 0.3 m', True),
    ('cuneta de concreto', cuneta(revestimiento='concreto', n=.014), 'Cuneta · Concreto · z 4 / 25 · h 0.3 m', True),
    ('cuneta con lluvia', {'tipo': 'cuneta', 'datos': {**{k: v for k, v in CUN.items() if k != 'Q'}, 'C': .8, 'i': 90, 'anchoTributario': 10, 'longitud': 500}},
     'Cuneta · n 0.016 · z 4 / 25 · h 0.3 m', True),
    ('cuneta de tierra rápida', cuneta(revestimiento='tierra', n=.025, z1=2, z2=2, Q=.3, SL=.04, h=.5), 'Cuneta · Tierra (sin revestir) · z 2 / 2 · h 0.5 m', False),
    ('cuneta de tierra lenta', cuneta(revestimiento='tierra', n=.025, z1=2, z2=2, Q=.02, SL=.005, h=.5), 'Cuneta · Tierra (sin revestir) · z 2 / 2 · h 0.5 m', True),
    ('cuneta que desborda', cuneta(h=.03), 'Cuneta · n 0.016 · z 4 / 25 · h 0.03 m', False),
]
IGUALES = [('cajón', 'cajón con otro caudal'), ('cajón', 'cajón con más relleno'), ('cajón', 'suelo débil'), ('cuneta', 'cuneta con otro caudal'),
           ('cuneta', 'cuneta con lluvia'), ('cuneta de tierra rápida', 'cuneta de tierra lenta')]
DISTINTOS = [('cajón', 'dos celdas'), ('cajón', 'muro más grueso'), ('cajón', 'hormigón de 28'), ('cuneta', 'cuneta de concreto'), ('cuneta', 'cuneta que desborda')]
CONDICIONES = {'caudal': 5, 'pendiente': 1, 'relleno': 2.5, 'longitud': 20}
CAMBIOS = [('caudal', 6, 'Caudal de diseño'), ('pendiente', 2, 'Pendiente'), ('relleno', 3, 'Relleno'), ('longitud', 30, 'Longitud')]
TRAMO, MIXTO, LADO = 'aletas y protección de la salida', 'obras de distinto tipo', 'también el del lado de la calzada'
MENSAJES = [(('cajon-a', 'cajon-b'), (TRAMO,), (MIXTO, LADO)), (('cuneta-a', 'cuneta-b'), (LADO,), (MIXTO, TRAMO)), (('cajon-a', 'cuneta-b'), (TRAMO, LADO, MIXTO), ())]
AJENOS = ('compactación', 'obra completa')
DISENOS, TEXTOS = 2, ('por metro de obra', 'Cajón 1 celda', 'Cajón 2 celdas', 'aletas', 'socavación')


def revisar(cid, r, prefijo, nombre, cumple, quiere, cond):
    """La alternativa transferida contra lo que se calculó aquí. Una cantidad None debe llegar vacía."""
    if r.get('cumple') is not cumple or not str(r.get('origen')).startswith(prefijo) or r.get('nombre') != nombre:
        falla(f'{cid}: «{r.get("nombre")}», {r.get("origen")}, cumple = {r.get("cumple")}; se esperaba «{nombre}», {prefijo}…, {cumple}')
    ps = r.get('partidas') or []
    if [(p.get('concepto'), p.get('unidad')) for p in ps] != [(c, u) for c, _, u in quiere]:
        falla(f'{cid}: partidas {[(p.get("concepto"), p.get("unidad")) for p in ps]}, se esperaban {[(c, u) for c, _, u in quiere]}')
        return
    for p, (c, v, u) in zip(ps, quiere):
        if (v is None and p.get('cantidad') is not None) or (v is not None and not ref.cerca(p.get('cantidad'), v, ab=1e-6)):
            falla(f'{cid}: {c} = {p.get("cantidad")} {u}, se esperaba {v}')
        if p.get('precio') not in (None, ''):
            falla(f'{cid}: {c} trae un precio que nadie escribió: {p.get("precio")}')
    k = r.get('condiciones') or {}
    for a, v in cond.items():
        if not ref.cerca(k.get(a), v, ab=1e-9):
            falla(f'{cid}: condiciones.{a} = {k.get(a)}, se esperaba {v}')
    if set(k) - set(cond):
        falla(f'{cid}: condiciones de más: {set(k) - set(cond)}')


def parejas(origen):
    for pares, igual in ((IGUALES, True), (DISTINTOS, False)):
        for a, b in pares:
            if a in origen and b in origen and (origen[a] == origen[b]) is not igual:
                falla(f'«{a}» y «{b}» deben tener {"el mismo origen" if igual else "orígenes distintos"}: {origen[a]}, {origen[b]}')


def motores():
    return nodo("""const H=require('./src/calc/cajonHidraulica').calcularCajonHidraulica,E=require('./src/calc/cajonEstructura').calcularCajonEstructura,
      C=require('./src/calc/cuneta').calcularCuneta,R=require('../frava-canal/src/calc/canal').REVESTIMIENTOS;
      console.log(JSON.stringify(""" + json.dumps([c[1] for c in CASOS]) + """.map(d=>d.tipo==='cajon'?{h:H(d.hidraulica),e:E(d.estructura)}
        :{c:C(d.datos),m:R[d.datos.revestimiento]&&{nombre:R[d.datos.revestimiento].nombre,vMax:R[d.datos.revestimiento].vMax}})))""")


def esperado(d, m):
    if d['tipo'] == 'cuneta':
        q, r, mat = d['datos'], m['c']['resultado'], m.get('m')
        h, z1, z2 = q['h'], q['z1'], q['z2']
        filas = [('Excavación', h * h * (z1 + z2) / 2, 'm³')]
        if q.get('revestimiento') != 'tierra':
            filas.insert(0, ('Revestimiento' + (': ' + mat['nombre'] if mat else ''), h * (math.hypot(1, z1) + math.hypot(1, z2)), 'm²'))
        return r['cumple'] and (not mat or r['V'] <= mat['vMax']), filas, {'caudal': r['Qd'], 'pendiente': q['SL'] * 100}
    e, h, r = d['estructura'], d['hidraulica'], m['e']['resultado']
    n, s, H, tm = e['celdas'], e['luz'], e['altura'], e['espesorMuro']
    bc, ht = n * s + (n + 1) * tm, H + e['espesorLosaSuperior'] + e['espesorLosaInferior']
    acero = 0
    for nombre, largo in (('losaSuperior', bc), ('losaInferior', bc), ('muroExterior', 2 * ht), ('muroInterior', (n - 1) * ht)):
        g = r['elementos'].get(nombre)
        if largo and acero is not None:
            areas = [c.get('As') for c in g['caras'].values()]
            acero = None if None in areas else acero + 7850e-6 * largo * (sum(areas) + 2 * g['AsTemp'])
    filas = [(f'Hormigón f′c = {e["fc"]} MPa', bc * ht - n * s * H, 'm³'), (f'Acero de refuerzo fy = {e["fy"]} MPa', acero, 'kg'),
             ('Encofrado', n * (s + 2 * H) + 2 * ht, 'm²')]
    return m['h']['resultado']['cumple'] and r['cumple'], filas, {'caudal': h['Q'] * h['fClima'], 'pendiente': h['S'] * 100, 'relleno': e['relleno'], 'longitud': h['L']}


def transferencia():
    crudos = motores()
    hay = os.path.exists(os.path.join(RAIZ, 'tools', 'casos_costos_vial.js'))
    if not hay:
        falla('falta tools/casos_costos_vial.js')
    llevados = correr([{'id': c, 'tipo': 'costos-diseno', 'datos': d} for c, d, *_ in CASOS]) if hay else [None] * len(CASOS)
    origen = {}
    for (cid, d, nombre, cumple), m, s in zip(CASOS, crudos, llevados):
        malos = [x['errores'] for k, x in m.items() if k != 'm' and x and not x['ok']]
        if malos:
            falla(f'{cid}: el caso de prueba ya no sirve: {malos}')
            continue
        bien, filas, cond = esperado(d, m)
        if cumple is not None and bien is not cumple:
            falla(f'{cid}: el caso de prueba ya no sirve: cumple = {bien}')
        if s is None:
            continue
        if not s['ok'] or not s.get('resultado'):
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        origen[cid] = str(s['resultado'].get('origen'))
        revisar(cid, s['resultado'], d['tipo'] + '-', nombre, bien, filas, cond)
    parejas(origen)
    if hay:
        otro = cajon()
        otro['hidraulica']['B'] = 2
        s = correr([{'id': 'x', 'tipo': 'costos-diseno', 'datos': otro}])[0]
        if s['ok'] or 'coincidir' not in ' '.join(s['errores']):
            falla(f'acepta una hidráulica de otra geometría: {s["errores"]}')


def avisos_de(alternativas):
    s = correr([{'id': 'm', 'tipo': 'costos', 'datos': {**ref.BASE, 'periodo': 20, 'alternativas': alternativas}}])[0]
    return ' '.join((s.get('resultado') or {}).get('avisos', []))


def motor():
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, 'condiciones': {**CONDICIONES, **c}}  # noqa: E731
    caso = lambda *a: {**ref.BASE, 'periodo': 20, 'alternativas': list(a)}  # noqa: E731
    pruebas = {'iguales': (caso(alt('A', 900), alt('B', 700)), ()), 'fhwa': (ref.FHWA, ()),
               **{f'{k} distinta': (caso(alt('A', 900), alt('B', 700, **{k: v})), (texto, '«B»')) for k, v, texto in CAMBIOS}}
    for (n, (d, textos)), s in zip(pruebas.items(), correr([{'id': n, 'tipo': 'costos', 'datos': d} for n, (d, _) in pruebas.items()])):
        if not s['ok']:
            falla(f'{n}: rechazado: {s["errores"]}')
            continue
        ref.comparar(n, d, s['resultado'])
        avisos = [x for x in s['resultado']['avisos'] if 'condiciones de diseño' in x.lower()]
        if bool(avisos) != bool(textos) or any(t not in ' '.join(avisos) for t in textos):
            falla(f'{n}: avisos de condiciones: {avisos}')
        if any('35 años' in x or 'no incluye rehabilitación' in x.lower() for x in s['resultado']['avisos']):
            falla(f'{n}: los avisos de pavimentos no valen aquí')
    p = [{'concepto': 'Partida', 'cantidad': 1, 'unidad': 'm³', 'precio': 1}]
    for origenes, estan, faltan in MENSAJES:
        junto = avisos_de([{'nombre': f'Alt {i}', 'origen': o, 'cumple': True, 'condiciones': {}, 'partidas': p} for i, o in enumerate(origenes)])
        for t in estan:
            if t not in junto:
                falla(f'{origenes}: falta el aviso «{t}»')
        for t in faltan:
            if t in junto:
                falla(f'{origenes}: sobra el aviso «{t}»')


def memorias():
    subprocess.run(['node', 'tools/memorias_costos_vial.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_costos_vial', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Vial'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'Espesor (cm)', 'm² de losa', 'metro de canal', 'FRAVA Losa', 'FRAVA Canal', 'pilotes', *AJENOS):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de otra app')
        if cid == 'costos-disenos':
            if len({a.get('origen') for a in d['alternativas']}) != DISENOS:
                falla(f'{cid}: debe comparar {DISENOS} diseños distintos')
            for t in TEXTOS:
                if t not in plano:
                    falla(f'{cid}: falta «{t}»')


if __name__ == '__main__':
    if not nodo("console.log(require('./src/ui/menu').OBRAS.some(o => o.id === 'costos'))"):
        print('0 fallas · la obra llega con la tarea 203')
        raise SystemExit(0)
    transferencia()
    if os.path.exists(os.path.join(RAIZ, 'tools', 'casos_costos_vial.js')):
        motor()
        memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
