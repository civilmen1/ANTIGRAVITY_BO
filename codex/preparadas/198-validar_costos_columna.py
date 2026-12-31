#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Columna (tarea 198). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades por columna,
el cumplimiento que se transfiere y la comparación de las condiciones de diseño.
Uso: python3 tools/validar_costos_columna.py   → termina con «N fallas».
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
        subprocess.run(['node', 'tools/casos_columna.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


def nodo(js):
    return json.loads(subprocess.run(['node', '-e', js], cwd=RAIZ, check=True, capture_output=True, text=True).stdout)


INICIAL = nodo("const i=require('./src/ui/datos').inicial;console.log(JSON.stringify({...i,...require('./src/ui/datosAxiales').ejemplos}))")


def con(clave, **k):
    return {**INICIAL[clave], **k}


CIRC = dict(seccion='circular', refuerzoTransversal='espiral', Mux=80)
CASOS = [  # (caso, tipo, datos, altura m, separación mm, origen, cumple)
    ('hormigón inicial', 'verificar', con('verificar'), 3, 150, 'hormigon-rectangular', True),
    ('hormigón con grapas', 'verificar', con('verificar', h=500, Pu=1200), 3.4, 150, 'hormigon-rectangular', True),
    ('hormigón sobrecargado', 'verificar', con('verificar', Pu=3500), 3, 150, 'hormigon-rectangular', False),
    ('hormigón con estribos abiertos', 'verificar', con('verificar', Vux=80), 3, 400, 'hormigon-rectangular', False),
    ('hormigón con estribos cerrados', 'verificar', con('verificar', Vux=-80, Muy=-10), 3, 150, 'hormigon-rectangular', None),
    ('hormigón especial', 'verificar', con('verificar', disipacion='especial', Mux=80, Vux=40), 3, 100, 'hormigon-rectangular', True),
    ('hormigón especial abierto', 'verificar', con('verificar', disipacion='especial', Mux=80, Vux=40), 3, 250, 'hormigon-rectangular', False),
    ('hormigón circular', 'verificar', con('verificar', **CIRC), 3.2, 60, 'hormigon-circular', True),
    ('cuatro angulares', 'acero-armada', con('cuatro-angulares'), 6, None, 'cuatro-angulares', True),
    ('dos canales', 'acero-armada', con('dos-canales'), 5, None, 'dos-canales', True), ('cajón', 'acero-armada', con('cajon'), 5, None, 'cajon', True),
    ('i soldada', 'acero-armada', con('i-soldada'), 4, None, 'i-soldada', True), ('cajón esbelto', 'acero-armada', con('cajon', espesor=4), 5, None, 'cajon', False),
    ('angulares sobrecargados', 'acero-armada', con('cuatro-angulares', L=12000, Pu=2500), 12, None, 'cuatro-angulares', False),
    ('madera', 'madera', con('madera'), 3, None, 'madera', True),
    ('madera redonda', 'madera', dict(seccion='circular', diametro=200, grupo='A', N=120, Lx=3500, Ly=3500), 3.5, None, 'madera', True),
    ('madera esbelta', 'madera', con('madera', Lx=5500, Ly=5500, grupo='C'), 5.5, None, 'madera', False),
]
NOMBRES = {'hormigon-rectangular': 'Hormigón rectangular', 'hormigon-circular': 'Hormigón circular', 'cuatro-angulares': 'Cuatro angulares',
           'dos-canales': 'Dos canales', 'cajon': 'Cajón', 'i-soldada': 'I soldada', 'madera': 'Madera'}


def planillas():
    """Resultado del motor y total de la misma planilla CSV que recibe el usuario (None si no se puede hacer)."""
    js = f"""const {{calcular}}=require('./src/ui/datos'),{{acerosCsv}}=require('./src/draw/acerosColumna'),{{materialesCsv}}=require('./src/draw/materialesAxial');
      console.log(JSON.stringify({json.dumps([(t, d, H, s) for _, t, d, H, s, _, _ in CASOS])}.map(([tipo,d,altura,separacionEstribos])=>{{
        const c=calcular(tipo,d); let csv=null;
        try {{ csv=(tipo==='verificar'?acerosCsv:materialesCsv)({{tipo,datos:c.entrada,resultado:c.resultado,altura,separacionEstribos}}); }} catch {{}}
        return {{ok:c.ok,cumple:c.resultado?.cumple,maxima:c.resultado?.sismo?.separacionCentral??c.resultado?.cortante?.separacionMaxima??null,csv}}; }})))"""
    return nodo(js)


def suma_barras(csv):
    filas = [f.split(',') for f in csv.strip().split('\n')[1:-1]]
    return sum(int(n) * float(lg) * math.pi * (float(db) / 1000) ** 2 / 4 * 7850 for _, db, n, lg, _ in filas)


def esperado(tipo, d, H, csv):
    kg = float(csv.strip().split(',')[-1]) if csv and tipo != 'madera' else None
    if tipo == 'acero-armada':
        return [(kg, 'kg')]
    circular = d.get('seccion') == 'circular'
    D = d['diametro' if tipo == 'madera' else 'D'] / 1000 if circular else 0
    area, per = (math.pi * D ** 2 / 4, math.pi * D) if circular else (d['b'] * d['h'] / 1e6, 2 * (d['b'] + d['h']) / 1000)
    return [(area * H, 'm³')] if tipo == 'madera' else [(area * H, 'm³'), (kg, 'kg'), (per * H, 'm²')]


def transferencia():
    llevados = correr([{'id': i, 'tipo': 'costos-diseno', 'datos': {'tipo': t, 'datos': d, 'altura': H, 'separacionEstribos': s}}
                       for i, t, d, H, s, _, _ in CASOS])
    for (cid, tipo, d, H, sep, origen, cumple), m, s in zip(CASOS, planillas(), llevados):
        r = s.get('resultado')
        propio = m['cumple'] and not (tipo == 'verificar' and m['maxima'] is not None and sep > m['maxima'])
        if not m['ok'] or (cumple is not None and propio is not cumple):
            falla(f'{cid}: el caso de prueba ya no sirve')
            continue
        if not s['ok'] or not r:
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        if r.get('cumple') is not propio or r.get('origen') != origen or r.get('nombre') != NOMBRES[origen]:
            falla(f'{cid}: {r.get("nombre")}, {r.get("origen")}, cumple = {r.get("cumple")}; se esperaba {NOMBRES[origen]}, {origen}, {propio}')
        quiere, ps = esperado(tipo, d, H, m['csv']), r.get('partidas') or []
        if [p.get('unidad') for p in ps] != [u for _, u in quiere]:
            falla(f'{cid}: partidas en {[p.get("unidad") for p in ps]}, se esperaban {[u for _, u in quiere]}')
            continue
        for p, (v, u) in zip(ps, quiere):
            c = p.get('cantidad')
            if v is None:
                if c not in (None, ''):
                    falla(f'{cid}: {p.get("concepto")} no se puede calcular y trae {c}')
            elif not ref.cerca(c, v, ab=0.051 if u == 'kg' else 1e-6):
                falla(f'{cid}: {p.get("concepto")} = {c} {u}, se esperaba {v}')
            if p.get('precio') not in (None, ''):
                falla(f'{cid}: {p.get("concepto")} trae un precio que nadie escribió: {p.get("precio")}')
        if tipo == 'verificar' and abs(quiere[1][0] - suma_barras(m['csv'])) > 0.006 * quiere[1][0]:
            falla(f'{cid}: la planilla dice {quiere[1][0]} kg y sus barras suman {suma_barras(m["csv"]):.1f}')
        k = r.get('condiciones') or {}
        cond = {'altura': H, **{a: abs(d.get(a) or 0) if tipo == 'verificar' else 0 for a in ('Mux', 'Muy', 'Vux', 'Vuy')}}
        if tipo != 'madera':
            cond['Pu'] = d['Pu']
        elif k.get('Pu') is not None:
            falla(f'{cid}: la carga de servicio de la madera no es Pu')
        for a, v in cond.items():
            if not ref.cerca(k.get(a), v, ab=1e-9):
                falla(f'{cid}: condiciones.{a} = {k.get(a)}, se esperaba {v}')


def motor():
    base = {'altura': 3, 'Pu': 900, 'Mux': 0, 'Muy': 0, 'Vux': 0, 'Vuy': 0}
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, 'condiciones': {**base, **c}}  # noqa: E731
    caso = lambda *a: {**ref.BASE, 'periodo': 20, 'alternativas': list(a)}  # noqa: E731
    pruebas = {'cargas distintas': (caso(alt('Hormigón', 900), alt('Cajón', 700, Pu=1200, altura=5)), ('Altura', 'Carga axial Pu')),
               'momento': (caso(alt('Hormigón', 900, Mux=150), alt('Cajón', 700)), ('Momento Mux',)),
               'iguales': (caso(alt('Hormigón', 900), alt('Cajón', 700)), ()), 'fhwa': (ref.FHWA, ())}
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


def memorias():
    subprocess.run(['node', 'tools/memorias_columna.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_columna', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        if cid == 'costos-disenos' and not {'hormigon-rectangular', 'cajon', 'madera'} <= {a.get('origen') for a in d['alternativas']}:
            falla(f'{cid}: debe comparar hormigón, cajón y madera')
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Columna'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'pavimento', 'Espesor (cm)', 'compactación', 'metro de muro', 'FRAVA Muro', 'pilotes'):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de otra app')
        for t in ('no amplifica los momentos por esbeltez', 'solo a carga axial', 'carga de servicio') if cid == 'costos-disenos' else ():
            if t not in plano:
                falla(f'{cid}: falta el aviso «{t}»')
        if cid == 'costos-disenos' and 'por columna' not in plano:
            falla(f'{cid}: debe decir que las cantidades son por columna')


if __name__ == '__main__':
    transferencia()
    motor()
    memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
