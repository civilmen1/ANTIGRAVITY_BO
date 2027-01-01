#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Canal (tarea 201). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades por metro de canal, calculadas
otra vez desde la geometría, el cumplimiento que se transfiere, el origen y la comparación de caudal y pendiente.
Uso: python3 tools/validar_costos_canal.py   → termina con «N fallas».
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
        subprocess.run(['node', 'tools/casos_canal.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


INICIAL = nodo("console.log(JSON.stringify(require('./src/ui/formulario').INICIAL))")


def con(**k):
    return {**INICIAL, **k}


GEO = dict(revestimiento='geomembrana', z='1.5')
CASOS = [  # (caso, datos del formulario, cumple)
    ('concreto', con(), True), ('concreto rectangular', con(seccion='rectangular', espesor='10'), None),
    ('concreto fijo', con(modo='fijo', b='0.80'), None), ('concreto muy tendido', con(S='0.05'), False),
    ('mampostería', con(revestimiento='mamposteria', espesor='25'), None), ('ladrillo rectangular', con(revestimiento='ladrillo', seccion='rectangular', espesor='12'), None),
    ('gaviones', con(revestimiento='gaviones', espesor='30', S='3'), None), ('geomembrana', con(**GEO), None),
    ('geomembrana triangular', con(**GEO, seccion='triangular'), None), ('concreto triangular', con(seccion='triangular'), None),
    ('tubo', con(seccion='circular'), None), ('tubo fijo', con(seccion='circular', modo='fijo', D='1'), None),
    ('parábola', con(seccion='parabolica'), None), ('canaleta por espejo', con(seccion='parabolica', modo='fijo', definirParabola='espejo', T='1.60', H='0.90'), None),
    ('tierra', con(revestimiento='tierra', S='0.4'), True), ('tierra con talud corto', con(revestimiento='tierra', S='0.4', z='0.5'), False),
    ('bordo práctico', con(criterioBL='practico'), True), ('caudal con coma', con(Q='1,25'), None),
]


def parabola(p, H):
    """Área y perímetro mojado de x² = 2·p·y hasta la altura H, con el arco sumado por tramos."""
    X, n = math.sqrt(2 * p * H), 4000
    arco = sum(math.hypot(X / n, ((i + 1) ** 2 - i ** 2) * (X / n) ** 2 / (2 * p)) for i in range(n))
    return 4 / 3 * X * H, 2 * arco


def cantidades(r, d):
    """Revestimiento y excavación por metro, desde la sección que resolvió el motor."""
    sec, H, b, z = d['seccion'], r['H'], r['b'], r['entrada']['z']
    lamina, tierra = d['revestimiento'] == 'geomembrana', d['revestimiento'] == 'tierra'
    e = 0 if lamina or tierra else float(d['espesor']) / 100
    if sec == 'circular':
        D = r['diametro']
        P, exc = math.pi * D, (D + 2 * e) * (D + e)
    elif sec == 'parabolica':
        P, exc = parabola(r['p'], H)[1], parabola(r['p'] + e, H + e)[0]
    elif sec == 'triangular':
        P, exc = 2 * H * math.hypot(1, z), z * (H + e) ** 2
    else:
        P, exc = b + 2 * H * math.hypot(1, z), (H + e) * (b + 2 * e + z * (H + e))
    return (None if tierra else (P + 1, 'm²') if lamina else (P * e, 'm³')), (exc, 'm³')


def transferencia():
    js = f"const {{entradaMotor}}=require('./src/ui/formulario'),{{calcularCanal}}=require('./src/calc/canal');console.log(JSON.stringify({json.dumps([d for _, d, _ in CASOS])}.map(d=>calcularCanal(entradaMotor(d)))))"
    crudos = nodo(js)
    llevados = correr([{'id': i, 'tipo': 'costos-diseno', 'datos': d} for i, d, _ in CASOS]) if os.path.exists(os.path.join(RAIZ, 'tools', 'casos_canal.js')) else None
    if llevados is None:
        falla('falta tools/casos_canal.js')
        llevados = [None] * len(CASOS)
    origenes = {}
    for (cid, d, cumple), m, s in zip(CASOS, crudos, llevados):
        if not m['ok'] or (cumple is not None and m['cumple'] is not cumple):
            falla(f'{cid}: el caso de prueba ya no sirve')
            continue
        rev, exc = cantidades(m, d)
        if not ref.cerca(m['excavacionPorM'], exc[0], ab=1e-5) or (rev and not ref.cerca(m['cantidadRevestimientoPorM'], rev[0], ab=1e-5)):
            falla(f'{cid}: el motor da {m["cantidadRevestimientoPorM"]} y {m["excavacionPorM"]}, la geometría {rev} y {exc}')
        if s is None:
            continue
        r = s.get('resultado')
        if not s['ok'] or not r:
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        if r.get('cumple') is not m['cumple']:
            falla(f'{cid}: cumple = {r.get("cumple")}, se esperaba {m["cumple"]}')
        # El caudal y la pendiente no son decisiones: el mismo canal conserva su origen. Cualquier otra diferencia lo cambia.
        decision = {k: v for k, v in d.items() if k not in ('Q', 'S', 'unidadPendiente', 'longitud')}
        otro, previo = origenes.setdefault(str(r.get('origen')), (cid, decision))
        if not str(r.get('origen')).startswith('canal-') or previo != decision:
            falla(f'{cid}: origen {r.get("origen")}, igual al de {otro}')
        for o, (c, p) in origenes.items():
            if p == decision and o != str(r.get('origen')):
                falla(f'{cid}: el mismo canal que {c} tiene otro origen: {o}, {r.get("origen")}')
        esperado = [x for x in (rev, exc) if x]
        ps = r.get('partidas') or []
        if [p.get('unidad') for p in ps] != [u for _, u in esperado]:
            falla(f'{cid}: partidas en {[p.get("unidad") for p in ps]}, se esperaban {[u for _, u in esperado]}')
            continue
        for p, (v, u) in zip(ps, esperado):
            if not ref.cerca(p.get('cantidad'), v, ab=1e-5):
                falla(f'{cid}: {p.get("concepto")} = {p.get("cantidad")} {u}, se esperaba {v}')
            if p.get('precio') not in (None, ''):
                falla(f'{cid}: {p.get("concepto")} trae un precio que nadie escribió: {p.get("precio")}')
        k = r.get('condiciones') or {}
        for a, v in (('caudal', float(d['Q'].replace(',', '.'))), ('pendiente', float(d['S']))):
            if not ref.cerca(k.get(a), v, ab=1e-9):
                falla(f'{cid}: condiciones.{a} = {k.get(a)}, se esperaba {v}')
    if llevados[0] is not None:
        # El mismo canal con otro caudal, pendiente o tramo es la misma alternativa.
        otro = [s['resultado'] and s['resultado']['origen'] for s in correr([{'id': i, 'tipo': 'costos-diseno', 'datos': d} for i, d in (
            ('base', con()), ('otro caudal', con(Q='0.9', S='1.2', longitud='450')), ('en %', con(S='0.1', unidadPendiente='%')))])]
        if len(set(otro)) != 1:
            falla(f'el caudal, la pendiente o el tramo cambian el origen: {otro}')


def motor():
    base = {'caudal': 0.5, 'pendiente': 1}
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, 'condiciones': {**base, **c}}  # noqa: E731
    caso = lambda *a: {**ref.BASE, 'periodo': 20, 'alternativas': list(a)}  # noqa: E731
    pruebas = {'caudal distinto': (caso(alt('Concreto', 900), alt('Tierra', 700, caudal=.4)), 'audal'),
               'pendiente distinta': (caso(alt('Concreto', 900), alt('Tierra', 700, pendiente=.4)), 'endiente'),
               'iguales': (caso(alt('Concreto', 900), alt('Tierra', 700)), None), 'fhwa': (ref.FHWA, None)}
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
    subprocess.run(['node', 'tools/memorias_canal.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_canal', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Canal'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'pavimento', 'Espesor (cm)', 'compactación', 'metro de muro', 'por viga', 'de losa', 'FRAVA Muro', 'FRAVA Viga', 'FRAVA Losa'):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de otra app')
        if cid == 'costos-disenos':
            for t in ('por metro de canal', 'Concreto', 'Mampostería', 'Geomembrana', 'Tierra', 'anclaje', 'infiltración'):
                if t not in plano:
                    falla(f'{cid}: falta «{t}»')


if __name__ == '__main__':
    transferencia()
    if os.path.exists(os.path.join(RAIZ, 'tools', 'casos_canal.js')):
        motor()
        memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
