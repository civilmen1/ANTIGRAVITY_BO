#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Muro (tarea 196). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades por metro de muro,
el cumplimiento que se transfiere y la comparación de las condiciones de diseño.
Uso: python3 tools/validar_costos_muro.py   → termina con «N fallas».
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
        subprocess.run(['node', 'tools/casos_muro.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


INICIAL = json.loads(subprocess.run(['node', '-e', "console.log(JSON.stringify(require('./src/ui/datos').inicial))"],
                                    cwd=RAIZ, check=True, capture_output=True, text=True).stdout)


def cantidades(tipo, d):
    """[(cantidad, unidad)] por metro de muro, con la geometría de la sección."""
    if tipo == 'armado':
        h, tb, tc, z = d['H'] - d['espesorZapata'], d['espesorBase'], d['espesorCorona'], d['espesorZapata']
        return [(d['B'] * z + (tb + tc) / 2 * h, 'm³'), (None, 'kg'), (h + math.hypot(h, tb - tc) + 2 * z, 'm²')]
    if tipo == 'gravedad':
        atras = d['B'] - d['corona'] - d['frente']
        return [((d['B'] + d['corona']) / 2 * d['H'], 'm³'), (math.hypot(d['H'], d['frente']) + math.hypot(d['H'], atras), 'm²')]
    return [(sum(x['ancho'] * x['alto'] for x in d['hiladas']), 'm³')]


def con(tipo, **k):
    return {**json.loads(json.dumps(INICIAL[tipo])), **k}


# (caso, tipo, datos, cumple). La base de 2.8 m se arma bien, pero no es estable: no puede entrar como válida.
CASOS = [
    ('armado inicial', 'armado', con('armado'), None), ('armado sin sismo', 'armado', con('armado', kh=0), None),
    ('armado bajo', 'armado', con('armado', H=3.2, B=2.6, puntera=0.6, espesorZapata=0.4), None),
    ('armado inestable', 'armado', con('armado', kh=0, B=2.8, puntera=0.5), False),
    ('armado inestable con sismo', 'armado', con('armado', B=3.2, puntera=0.5), False),
    ('zapata delgada', 'armado', con('armado', H=7.5, B=5.2, puntera=1.2, espesorBase=0.7, espesorZapata=0.3), False),
    ('gravedad inicial', 'gravedad', con('gravedad'), None), ('gravedad con trasdós', 'gravedad', con('gravedad', B=3, corona=0.6, frente=0.4), None),
    ('gravedad estrecha', 'gravedad', con('gravedad', B=1.3, corona=1, frente=0.3), False),
    ('gavión inicial', 'gavion', con('gavion'), None),
    ('gavión alto', 'gavion', con('gavion', hiladas=[{'ancho': a, 'alto': 1, 'desfase': 0} for a in (1.5, 1, 1, 1)]), False),
]


def transferencia():
    casos = [{'id': i, 'tipo': 'costos-diseno', 'datos': {'origen': t, 'datos': d}} for i, t, d, _ in CASOS]
    motores = correr([{'id': i, 'tipo': 'voladizo' if t == 'armado' else t, 'datos': (
        {**{k: v for k, v in INICIAL['voladizo'].items()}, **{k: d[k] for k in d if k in INICIAL['voladizo']}, 'qadmSismo': d['qadm']}
        if t == 'armado' else {**d, 'qadmSismo': d['qadm']})} for i, t, d, _ in CASOS])
    armados = correr([{'id': i, 'tipo': 'armado', 'datos': d} for i, t, d, _ in CASOS if t == 'armado'])
    arm = {a['id']: a for a in armados}
    for (cid, tipo, d, cumple), s, m in zip(CASOS, correr(casos), motores):
        r = s.get('resultado')
        if not s['ok'] or not r:
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        esperado = m['ok'] and m['resultado']['cumple'] and (tipo != 'armado' or arm[cid]['resultado']['cumple'])
        if cumple is not None and esperado is not cumple:
            falla(f'{cid}: el caso de prueba ya no sirve (cumple = {esperado})')
        if r.get('cumple') is not esperado:
            falla(f'{cid}: cumple = {r.get("cumple")}, se esperaba {esperado}' + (' (armado y estabilidad)' if tipo == 'armado' else ''))
        if r.get('origen') != tipo:
            falla(f'{cid}: origen = {r.get("origen")}')
        ps, ref_ = r.get('partidas') or [], cantidades(tipo, d)
        if [p.get('unidad') for p in ps] != [u for _, u in ref_]:
            falla(f'{cid}: partidas en {[p.get("unidad") for p in ps]}, se esperaban {[u for _, u in ref_]}')
            continue
        for p, (v, u) in zip(ps, ref_):
            if v is None:
                v = r.get('aceroPlanilla')
                if v is None and p.get('cantidad') is None and not arm[cid]['resultado']['cumple']:
                    continue  # sin planilla no hay kilos: la cantidad queda vacía y la pide el formulario
            if v is None or not ref.cerca(p.get('cantidad'), v, ab=0.006 if u == 'kg' else 1e-6):
                falla(f'{cid}: {p.get("concepto")} = {p.get("cantidad")} {u}, se esperaba {v}')
            if p.get('precio') not in (None, ''):
                falla(f'{cid}: {p.get("concepto")} trae un precio que nadie escribió: {p.get("precio")}')
        c = r.get('condiciones') or {}
        altura = sum(x['alto'] for x in d['hiladas']) if tipo == 'gavion' else d['H']
        for k, v in {'H': altura, **{k: d[k] for k in ('gamma', 'phi', 'i', 'q', 'kh', 'qadm')}}.items():
            if not ref.cerca(c.get(k), v, ab=1e-9):
                falla(f'{cid}: condiciones.{k} = {c.get(k)}, se esperaba {v}')


def acero():
    """Los kilos de la planilla, con una cuenta propia del mismo CSV que recibe el usuario."""
    js = """const {calcularArmado}=require('./src/calc/armado'),{planillaMuro}=require('./src/draw/acerosMuro'),{inicial}=require('./src/ui/datos');
      const d=inicial.armado,r=calcularArmado(d).resultado;console.log(JSON.stringify(planillaMuro(d,r)))"""
    filas = json.loads(subprocess.run(['node', '-e', js], cwd=RAIZ, check=True, capture_output=True, text=True).stdout)
    kilos = sum(float(n) * float(largo) * math.pi * (db / 1000) ** 2 / 4 * 7850 for _, db, _, n, largo, _ in filas[:-1])
    r = correr([{'id': 'a', 'tipo': 'costos-diseno', 'datos': {'origen': 'armado', 'datos': INICIAL['armado']}}])[0]['resultado']
    kg = next(p['cantidad'] for p in r['partidas'] if p['unidad'] == 'kg')
    if abs(kg - kilos) > 0.005 * kilos:
        falla(f'acero = {kg} kg/m, la planilla suma {kilos:.2f}')


def motor():
    b = {**ref.BASE, 'tasaMin': 2, 'tasaMax': 6}
    base = {'H': 5, 'gamma': 18, 'phi': 30, 'i': 0, 'q': 10, 'kh': 0.1, 'qadm': 196}
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, **({'condiciones': {**base, **c}} if c is not None else {})}  # noqa: E731
    corto = {**b, 'periodo': 20, 'alternativas': [alt('Armado', 900), alt('Gaviones', 700, H=4)]}
    igual = {**b, 'alternativas': [alt('Armado', 900), alt('Gaviones', 700)]}
    a, c, f = correr([{'id': 'a', 'tipo': 'costos', 'datos': corto}, {'id': 'b', 'tipo': 'costos', 'datos': igual}, {'id': 'f', 'tipo': 'costos', 'datos': ref.FHWA}])
    for nombre, s, d in (('corto', a, corto), ('igual', c, igual), ('fhwa', f, ref.FHWA)):
        if not s['ok']:
            falla(f'{nombre}: rechazado: {s["errores"]}')
            return
        ref.comparar(nombre, d, s['resultado'])
        avisos = ' '.join(s['resultado']['avisos'])
        if '35 años' in avisos or 'rehabilitación' in avisos:
            falla(f'{nombre}: los avisos de pavimentos no valen para un muro: {avisos}')
    dice = lambda s: [x for x in s['resultado']['avisos'] if 'condiciones' in x.lower()]  # noqa: E731
    if not dice(a) or 'ltura' not in ' '.join(dice(a)):
        falla('dos muros de distinta altura: falta el aviso «condiciones» que nombra la altura')
    if dice(c) or dice(f):
        falla('avisa de condiciones distintas cuando son iguales o no se conocen')


def memorias():
    subprocess.run(['node', 'tools/memorias_muro.js'], cwd=RAIZ, check=True)
    for cid, con_partidas in (('costos-fhwa', False), ('costos-disenos', True)):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_muro', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        if con_partidas and not {'armado', 'gravedad', 'gavion'} <= {a.get('origen') for a in d['alternativas']}:
            falla(f'{cid}: debe comparar los tres muros transferidos')
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Muro'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'pavimento', 'Espesor (cm)', 'compactación'):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de pavimentos')
        if con_partidas and 'por metro de muro' not in plano:
            falla(f'{cid}: debe decir que las cantidades son por metro de muro')


if __name__ == '__main__':
    transferencia()
    acero()
    motor()
    memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
