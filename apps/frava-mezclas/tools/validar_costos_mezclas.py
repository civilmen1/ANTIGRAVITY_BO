#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Mezclas (tarea 204). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades de materiales por m³ de mezcla,
calculadas otra vez, el cumplimiento que se transfiere, el origen y la comparación de las condiciones.
Uso: python3 tools/validar_costos_mezclas.py   → termina con «N fallas».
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
        subprocess.run(['node', 'tools/casos_costos_mezclas.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


GRAVA = {'pesoEspecifico': 2680, 'pesoCompactado': 1580, 'humedad': 2, 'absorcion': .8, 'pesoSuelto': 1480}
ARENA = {'pesoEspecifico': 2640, 'humedad': 4, 'absorcion': 1.2, 'pesoSuelto': 1500}
MEZCLA = {'fc': 21, 'uso': 'estructural', 'regla': 'aci', 'ejecucion': 'buenas', 'tmn': 19, 'asentamiento': '75-100', 'aireIncorporado': None,
          'formaGrava': 'triturada', 'reduccionAgua': 0, 'moduloFinura': 2.7, 'metodoArena': 'volumen', 'grava': GRAVA, 'arena': ARENA,
          'volumen': 1, 'desperdicio': 0, 'exposicion': {'F': 'F0', 'S': 'S0', 'P': 'P0', 'C': 'C0'}}
ASFALTO = nodo("const a=require('./src/ui/datosAsfalto');console.log(JSON.stringify(a.entradaAsfalto(a.ejemploAsfalto)))")
DOS = {**ASFALTO, 'aridos': [{**ASFALTO['aridos'][0], 'nombre': 'Grava', 'proporcion': 60}, {**ASFALTO['aridos'][0], 'nombre': 'Arena', 'proporcion': 40}]}
REGLAS = {'aci': 'ACI 318-08', 'apnb': 'APNB 1225001', 'cbh': 'CBH-87'}


def hormigon(**k):
    return {'tipo': 'hormigon', 'datos': {**MEZCLA, **k}}


def asfalto(d=ASFALTO, **k):
    return {'tipo': 'asfalto', 'datos': {**d, **k}}


def sin(arido, *claves):
    return {k: v for k, v in arido.items() if k not in claves}


H19 = 'Hormigón · ACI 318-08 · TMN 19 mm'
CASOS = [  # (caso, datos, nombre o None si sale del cálculo, cumple)
    ('h21', hormigon(), H19, True), ('h28', hormigon(fc=28, asentamiento='25-50', volumen=40), H19, True),
    ('h21 cbh', hormigon(regla='cbh'), 'Hormigón · CBH-87 · TMN 19 mm', True), ('h21 apnb', hormigon(regla='apnb'), 'Hormigón · APNB 1225001 · TMN 19 mm', True),
    ('tmn 37.5', hormigon(tmn=37.5), 'Hormigón · ACI 318-08 · TMN 37.5 mm', True), ('aditivo', hormigon(reduccionAgua=10), H19 + ' · −10 % de agua', True),
    ('desperdicio', hormigon(desperdicio=5), H19, True), ('más húmeda', hormigon(arena={**ARENA, 'humedad': 6}), H19, True),
    ('sin peso suelto', hormigon(arena=sin(ARENA, 'pesoSuelto'), grava=sin(GRAVA, 'pesoSuelto')), H19, True),
    ('arena sin peso suelto', hormigon(arena=sin(ARENA, 'pesoSuelto')), H19, True), ('cemento mínimo', hormigon(cementoMinimo=420), H19, True),
    ('otra grava', hormigon(grava={**GRAVA, 'pesoEspecifico': 2600}), H19, True), ('sulfatos', hormigon(exposicion={'S': 'S2'}), H19, False),
    ('asfalto', asfalto(), None, True), ('asfalto liviano', asfalto(transito='liviano'), None, None), ('dos áridos', asfalto(DOS), None, True),
    ('asfalto con desperdicio', asfalto(area=1000, espesor=5, desperdicio=3), None, True), ('asfalto invías', asfalto(criterio='invias'), None, None),
]
IGUALES = [('h21', 'h28'), ('h21', 'desperdicio'), ('h21', 'más húmeda'), ('h21', 'sulfatos'), ('asfalto', 'asfalto liviano'), ('asfalto', 'asfalto con desperdicio')]
DISTINTOS = [('h21', 'h21 cbh'), ('h21', 'h21 apnb'), ('h21', 'tmn 37.5'), ('h21', 'aditivo'), ('h21', 'cemento mínimo'), ('h21', 'otra grava'),
             ('asfalto', 'dos áridos'), ('asfalto', 'asfalto invías')]
CONDICIONES = {'fc': 21, 'asentamiento': 100, 'F': 0, 'S': 0, 'P': 0, 'C': 0}
CAMBIOS = [('fc', 28, 'Resistencia'), ('asentamiento', 50, 'Asentamiento máximo'), ('F', 3, 'Exposición F'), ('S', 2, 'Exposición S'), ('P', 1, 'Exposición P'), ('C', 2, 'Exposición C')]
SOLO, VIDA, MIXTO = 'solo de materiales', 'Si una mezcla dura menos', 'Hay mezclas de hormigón y asfálticas'
CRITERIO = 'se verificaron con criterios distintos'
MENSAJES = [(('hormigon-a', 'hormigon-b'), (SOLO, VIDA), (MIXTO, CRITERIO)), (('asfalto-ms2-a', 'asfalto-ms2-b'), (SOLO, VIDA), (MIXTO, CRITERIO)),
            (('asfalto-ms2-a', 'asfalto-invias-a'), (SOLO, VIDA, CRITERIO), (MIXTO,)), (('hormigon-a', 'asfalto-ms2-b'), (SOLO, VIDA, MIXTO), (CRITERIO,))]
AJENOS = ('metro de obra', 'obra completa')
DISENOS, TEXTOS = 3, ('por m³ de mezcla', 'TMN 19 mm', 'TMN 37.5 mm', 'Cemento (bolsa de 50 kg)', 'aditivo reductor de agua', 'probetas')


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
    return nodo("""const H=require('./src/calc/mezcla').calcularMezcla,A=require('./src/calc/asfalto').calcularAsfalto;
      console.log(JSON.stringify(""" + json.dumps([c[1] for c in CASOS]) + ".map(({tipo,datos})=>(tipo==='asfalto'?A:H)(datos))))")


def esperado(d, r):
    q, mas = d['datos'], 1 + (d['datos'].get('desperdicio') or 0) / 100
    if d['tipo'] == 'asfalto':
        capa, pb = q['capa'], f'{r["diseno"]["pb"]:.2f}'.rstrip('0').rstrip('.')
        total = r['diseno']['densidad']
        partes = [('Asfalto', r['diseno']['pb'])] + [(a['nombre'], (100 - r['diseno']['pb']) * a['proporcion'] / 100) for a in q['aridos']]
        return f'Asfáltica · {capa} · {pb} % de asfalto', [(c, total * p / 1e5 * mas, 't') for c, p in partes], {'transito': ['liviano', 'medio', 'pesado'].index(q['transito']) + 1}
    m = r['dosificaciones'][q['regla']]
    filas = [('Cemento (bolsa de 50 kg)', m['cemento'] / 50 * mas, 'bolsa')]
    for c, k in (('Arena', 'arena'), ('Grava', 'grava')):
        suelto = q[k].get('pesoSuelto')
        filas.append((c, m[k + 'Seca'] / suelto * mas, 'm³') if suelto else (c, m[k + 'Seca'] * (1 + q[k]['humedad'] / 100) * mas, 'kg'))
    filas.append(('Agua', m['aguaCorregida'] / 1000 * mas, 'm³'))
    return None, filas, {'fc': q['fc'], 'asentamiento': float(q['asentamiento'].split('-')[1]), **{k: int((q['exposicion'].get(k) or k + '0')[1]) for k in 'FSPC'}}


def transferencia():
    crudos = motores()
    hay = os.path.exists(os.path.join(RAIZ, 'tools', 'casos_costos_mezclas.js'))
    if not hay:
        falla('falta tools/casos_costos_mezclas.js')
    llevados = correr([{'id': c, 'tipo': 'costos-diseno', 'datos': d} for c, d, *_ in CASOS]) if hay else [None] * len(CASOS)
    origen = {}
    for (cid, d, nombre, cumple), m, s in zip(CASOS, crudos, llevados):
        if not m['ok'] or (cumple is not None and m['resultado']['cumple'] is not cumple):
            falla(f'{cid}: el caso de prueba ya no sirve: {m["errores"]} {(m["resultado"] or {}).get("cumple")}')
            continue
        titulo, filas, cond = esperado(d, m['resultado'])
        if s is None:
            continue
        if not s['ok'] or not s.get('resultado'):
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        origen[cid] = str(s['resultado'].get('origen'))
        revisar(cid, s['resultado'], d['tipo'] + '-' + (d['datos']['criterio'] + '-' if d['tipo'] == 'asfalto' else ''), nombre or titulo, m['resultado']['cumple'], filas, cond)
    parejas(origen)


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
    subprocess.run(['node', 'tools/memorias_costos_mezclas.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_costos_mezclas', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Mezclas'):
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
        print('0 fallas · la obra llega con la tarea 204')
        raise SystemExit(0)
    transferencia()
    if os.path.exists(os.path.join(RAIZ, 'tools', 'casos_costos_mezclas.js')):
        motor()
        memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
