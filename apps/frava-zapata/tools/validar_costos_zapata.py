#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Zapata (tarea 197). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades por cimentación completa,
el cumplimiento que se transfiere y la comparación de las condiciones de diseño.
Uso: python3 tools/validar_costos_zapata.py   → termina con «N fallas».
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


def correr(casos):
    with tempfile.TemporaryDirectory() as t:
        e, s = os.path.join(t, 'e.json'), os.path.join(t, 's.json')
        json.dump(casos, open(e, 'w'))
        subprocess.run(['node', 'tools/casos_zapata.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


def nodo(js):
    return json.loads(subprocess.run(['node', '-e', js], cwd=RAIZ, check=True, capture_output=True, text=True).stdout)


INICIAL = nodo("console.log(JSON.stringify(require('./src/ui/datos').inicial))")


def con(tipo, **k):
    return {**INICIAL[tipo], **k}


CASOS = [  # (caso, tipo, datos, cumple)
    ('aislada inicial', 'verificar', con('verificar'), True), ('aislada con momento', 'verificar', con('verificar', B=2.6, L=3, h=.6, MxD=40, MyL=20, Df=2), None),
    ('aislada delgada', 'verificar', con('verificar', h=.3), False), ('aislada pequeña', 'verificar', con('verificar', B=1.5, L=1.5), False),
    ('dimensionada', 'dimensionar', con('dimensionar'), True), ('dimensionada alargada', 'dimensionar', con('dimensionar', relacion=1.5, PD=500), None),
    ('combinada inicial', 'combinada', con('combinada'), True), ('combinada profunda', 'combinada', con('combinada', Df=1.6), None),
    ('combinada delgada', 'combinada', con('combinada', h=.5), False),
    ('cabezal inicial', 'cabezal', con('cabezal'), True), ('cabezal de seis', 'cabezal', con('cabezal', nx=3), True),
    ('cabezal sin capacidad', 'cabezal', con('cabezal', Radm=400), False),
]


def aceros():
    """kg de la misma planilla CSV que recibe el usuario, sumados aquí."""
    js = f"""const {{calcular}}=require('./src/ui/datos'),{{acerosZapataCsv}}=require('./src/draw/acerosZapata');
      console.log(JSON.stringify({json.dumps([(t, d) for _, t, d, _ in CASOS])}.map(([t,d])=>acerosZapataCsv(calcular(t,d)))))"""
    out = []
    for csv in nodo(js):
        filas = [f.split(',') for f in csv.strip().split('\n')[1:-1]]
        out.append((float(csv.strip().split(',')[-1]), sum(int(n) * float(lg) * math.pi * (float(db) / 1000) ** 2 / 4 * 7850 for _, db, n, lg, _ in filas)))
    return out


def transferencia():
    motor = {'verificar': 'zapata'}
    crudos = correr([{'id': i, 'tipo': motor.get(t, t), 'datos': d} for i, t, d, _ in CASOS])
    llevados = correr([{'id': i, 'tipo': 'costos-diseno', 'datos': {'origen': t, 'datos': d}} for i, t, d, _ in CASOS])
    for (cid, tipo, d, cumple), m, s, (kg, propio) in zip(CASOS, crudos, llevados, aceros()):
        z, r = m['resultado'], s.get('resultado')
        if not m['ok'] or (cumple is not None and z['cumple'] is not cumple):
            falla(f'{cid}: el caso de prueba ya no sirve')
            continue
        if not s['ok'] or not r:
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        if r.get('cumple') is not z['cumple'] or r.get('origen') != tipo:
            falla(f'{cid}: cumple = {r.get("cumple")} y origen = {r.get("origen")}, se esperaba {z["cumple"]} y {tipo}')
        B, L, h = z.get('B') or d['B'], z.get('L') or d['L'], z.get('h') or d['h']
        esperado = [(B * L * h, 'm³'), (kg, 'kg'), (2 * (B + L) * h, 'm²')]
        esperado += [(None, 'm³'), (d['nx'] * d['ny'], 'und')] if tipo == 'cabezal' else [(B * L * max(d.get('Df', h), h), 'm³')]
        ps = r.get('partidas') or []
        if [p.get('unidad') for p in ps] != [u for _, u in esperado]:
            falla(f'{cid}: partidas en {[p.get("unidad") for p in ps]}, se esperaban {[u for _, u in esperado]}')
            continue
        for p, (v, u) in zip(ps, esperado):
            c = p.get('cantidad')
            if v is None:
                if c not in (None, ''):
                    falla(f'{cid}: la excavación del cabezal no se conoce y trae {c}')
            elif not ref.cerca(c, v, ab=0.051 if u == 'kg' else 1e-6):
                falla(f'{cid}: {p.get("concepto")} = {c} {u}, se esperaba {v}')
            if p.get('precio') not in (None, ''):
                falla(f'{cid}: {p.get("concepto")} trae un precio que nadie escribió: {p.get("precio")}')
        if abs(kg - propio) > 0.006 * propio:
            falla(f'{cid}: la planilla dice {kg} kg y sus barras suman {propio:.1f}')
        k = r.get('condiciones') or {}
        suma = (lambda a: d[a + '1'] + d[a + '2']) if tipo == 'combinada' else (lambda a: d[a])
        quiere = {'columnas': 2 if tipo == 'combinada' else 1, 'PD': suma('PD'), 'PL': suma('PL')}
        if tipo != 'combinada':
            quiere.update(Mx=d['MxD'] + d['MxL'], My=d['MyD'] + d['MyL'])
        for a, v in quiere.items():
            if not ref.cerca(k.get(a), v, ab=1e-9):
                falla(f'{cid}: condiciones.{a} = {k.get(a)}, se esperaba {v}')


def motor():
    base = {'columnas': 1, 'PD': 350, 'PL': 200, 'Mx': 0, 'My': 0}
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, 'condiciones': {**base, **c}}  # noqa: E731
    caso = lambda *a: {**ref.BASE, 'periodo': 20, 'alternativas': list(a)}  # noqa: E731
    pruebas = {'cargas distintas': (caso(alt('Zapata', 900), alt('Cabezal', 700, PD=1200)), 'arga muerta'),
               'columnas distintas': (caso(alt('Zapata', 900), alt('Combinada', 700, columnas=2)), 'olumnas'),
               'iguales': (caso(alt('Zapata', 900), alt('Cabezal', 700)), None), 'fhwa': (ref.FHWA, None)}
    for (n, (d, texto)), s in zip(pruebas.items(), correr([{'id': n, 'tipo': 'costos', 'datos': d} for n, (d, _) in pruebas.items()])):
        if not s['ok']:
            falla(f'{n}: rechazado: {s["errores"]}')
            continue
        ref.comparar(n, d, s['resultado'])
        avisos = [x for x in s['resultado']['avisos'] if 'condiciones' in x.lower()]
        if bool(avisos) != bool(texto) or (texto and texto not in ' '.join(avisos)):
            falla(f'{n}: avisos de condiciones: {avisos}')
        if any('35 años' in x or 'rehabilitación' in x for x in s['resultado']['avisos']):
            falla(f'{n}: los avisos de pavimentos no valen aquí')


def memorias():
    subprocess.run(['node', 'tools/memorias_zapata.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_zapata', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        if cid == 'costos-disenos' and not {'verificar', 'cabezal'} <= {a.get('origen') for a in d['alternativas']}:
            falla(f'{cid}: debe comparar una zapata aislada y un cabezal')
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Zapata'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'pavimento', 'Espesor (cm)', 'compactación', 'metro de muro', 'FRAVA Muro'):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de otra app')
        if cid == 'costos-disenos' and 'por cimentación' not in plano:
            falla(f'{cid}: debe decir que las cantidades son por cimentación')


if __name__ == '__main__':
    transferencia()
    motor()
    memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
