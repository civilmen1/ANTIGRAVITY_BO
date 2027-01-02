#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Losa (tarea 200). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades por m² de losa,
el cumplimiento que se transfiere y la comparación de las condiciones de diseño.
Uso: python3 tools/validar_costos_losa.py   → termina con «N fallas».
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
        subprocess.run(['node', 'tools/casos_losa.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


def nodo(js):
    return json.loads(subprocess.run(['node', '-e', js], cwd=RAIZ, check=True, capture_output=True, text=True).stdout)


INICIAL = nodo("console.log(JSON.stringify(require('./src/ui/datos').inicial))")
I = lambda t, **k: {**INICIAL[t], **k}  # noqa: E731
CASOS = [  # (caso, tipo, datos, ancho, extensión, cumple, hay acero)
    ('panel', 'panel', I('panel'), 5, 1, True, True), ('panel de esquina', 'panel', I('panel', la=3, lb=6, caso=4), 5, .8, True, True), ('panel con cuatro esquinas', 'panel', I('panel', caso=1, h=160), 5, 1, True, True),
    ('panel delgado', 'panel', I('panel', h=100), 5, 1, False, True), ('panel con extensión excesiva', 'panel', I('panel'), 5, 3, True, False),
    ('maciza simple', 'unaDireccion', I('unaDireccion'), 5, 1, True, True), ('maciza extrema', 'unaDireccion', I('unaDireccion', tramo='extremo', vanos=2, ln=3, h=130), 6, .9, True, True),
    ('maciza en voladizo', 'unaDireccion', I('unaDireccion', tramo='voladizo', ln=1.5), 4, 1.2, True, True),
    ('nervada simple', 'nervada', I('nervada'), 4.8, 1, True, True), ('nervada extrema', 'nervada', I('nervada', tramo='extremo', ln=5.5, h=300, bw=120), 4.8, 1.4, True, True),
    ('nervada interior', 'nervada', I('nervada', tramo='interior'), 4.8, 1.1, True, True),
    ('nervada en voladizo', 'nervada', I('nervada', tramo='voladizo', ln=1.5), 4.8, 1.2, True, True),
    ('nervada removible', 'nervada', I('nervada', aligeramiento='removible', pesoAligeramiento=0, s=700), 4.8, 1, False, True),
    ('vigueta', 'vigueta', I('vigueta'), 5, 1, True, True), ('vigueta doble', 'vigueta', I('vigueta', paso=610, h=250, ln=6, cargaViva=3), 5, 1, True, True),
    ('vigueta corta', 'vigueta', I('vigueta', serie='VT10', ln=5.5), 5, 1, False, True),
    ('sin vigas', 'sinVigas', I('sinVigas'), 5, 1, True, True), ('sin vigas interior', 'sinVigas', I('sinVigas', vano1='interior'), 5, 1, True, True),
    ('sin vigas de esquina', 'sinVigas', I('sinVigas', vano2='extremo'), 5, 1, True, True),
    ('sin vigas con ábaco', 'sinVigas', I('sinVigas', abaco='si'), 5, 1, True, True), ('sin vigas con ábaco interior', 'sinVigas', I('sinVigas', abaco='si', vano1='interior', hAbaco=110), 5, 1, True, True),
    ('sin vigas con ábaco de esquina', 'sinVigas', I('sinVigas', abaco='si', vano2='extremo', lAbaco1=2.6), 5, 1, True, True),
    ('sin vigas con estribos', 'sinVigas', I('sinVigas', estribos='si', h=210, cargaViva=4), 5, 1, True, True), ('sin vigas con estribos en borde', 'sinVigas', I('sinVigas', estribos='si', c1=700, c2=400, cargaViva=8), 5, 1, None, True),
    ('sin vigas con estribos que no hacen falta', 'sinVigas', I('sinVigas', estribos='si'), 5, 1, True, True),
]


def motores():
    js = f"""const {{calcular}}=require('./src/ui/datos'),A=require('./src/draw/acerosLosa'),{{armadoSinVigas}}=require('./src/draw/planoSinVigas');
      console.log(JSON.stringify({json.dumps([c[1:5] for c in CASOS])}.map(([t,d,ancho,ext])=>{{
        const r=calcular(t,d);let barras=null;
        try {{ barras=(t==='panel'?A.armadoLosa(r,ext):t==='sinVigas'?armadoSinVigas(r):A.armadoTramo(r,ancho,ext)).barras; }} catch {{}}
        return {{d:r.entrada,r:r.resultado,barras}}; }})))"""
    return nodo(js)


KG = 7850 / 1e6
area = lambda db: math.pi * db ** 2 / 4  # noqa: E731


def acero_estribos(d, r):
    # Juego de cada una de las cuatro columnas del panel: entero en la dirección del borde, medio en la compartida.
    total, ln = 0, 1
    for e in r['direcciones']:
        ln *= e['l'] + (e['c'] / 2000 if e['extremo'] else 0)
    for a in (0, 1):
        for b in (0, 1):
            libres = [i for i, u in enumerate((a, b)) if not u and r['direcciones'][i]['extremo']]
            col = next(c for c in r['columnas'] if c['tipo'] == ('interior', 'borde', 'esquina')[len(libres)] and (len(libres) != 1 or c['direccion'] == libres[0] + 1))
            e = col.get('estribos')
            if not e:
                continue
            largo = 2 * (d['separacionRamas'] + d['diametroEstribo'] + d['h'] - 2 * d['recubrimiento']) + 12 * d['diametroEstribo']
            kg = e['brazos'] * e['filas'] * d['ramasEstribo'] / 2 * largo / 1000 * area(d['diametroEstribo']) * KG
            kg += sum((1 if i in libres else 2) * 2 * d['ramasEstribo'] * (d[f'c{i + 1}'] / 2 + (e['filas'] + 1) * d['sEstribo']) / 1000 for i in (0, 1)) * area(d['diametro']) * KG
            total += kg * 0.5 ** (2 - len(libres))
    return total / ln


def acero_sin_vigas(d, r, barras):
    lim = [(-e['c'] / 2000 if e['extremo'] else 0, e['l']) for e in r['direcciones']]
    metros = 0
    for f in barras:
        i = f['i']
        for p in f['piezas']:
            (x0, x1), u = sorted(q[i] for q in p['puntos']), p['puntos'][0][1 - i]
            dentro = max(0, min(x1, lim[i][1]) - max(x0, lim[i][0]))
            a, b = lim[1 - i]
            libre = r['direcciones'][1 - i]['extremo']
            if u < a - 1e-9 or u > b + 1e-9:
                continue
            mitad = abs(u - b) < 1e-9 or (abs(u - a) < 1e-9 and not libre)
            metros += (dentro + (f['longitud'] - (x1 - x0))) * (.5 if mitad else 1)
    s = [b - a for a, b in lim]
    return metros * area(d['diametro']) * KG / (s[0] * s[1])


def esperado(tipo, m, ancho, ext):
    d, r, barras = m['d'], m['r'], m['barras']
    if tipo == 'vigueta':
        c, ln = r['cantidades'], d['ln']
        mac = 2 * r['macizado'] * r['altoComplemento'] / 1000 * r['anchoComplemento'] / d['paso'] / ln
        return [(c['viguetas'] * r['largoVigueta'] / ln, 'm'), (c['complementos'], 'ud'), (c['hormigon'] + mac, 'm³'), (r['loseta']['As'] * KG, 'kg')]
    if tipo == 'nervada':
        ln, t, n, hueco = d['ln'], d['tramo'], r['nervio'], 1 - d['bw'] / d['s']
        inf = n['positivo']['barras'] * area(d['diametro']) * ln if n['positivo'] else 0
        sup = 0
        if n['negativoInterior']:
            sup += n['negativoInterior']['As'] * {'voladizo': ln + ext, 'interior': 2 * ext, 'extremo': ext}[t]
        if n['negativoExterior']:
            sup += n['negativoExterior']['As'] * ext
        kg = (inf + sup) / (d['s'] / 1000 * ln) * KG + r['loseta']['As'] * KG
        alig = (hueco * (d['h'] - d['hf']) / 1000, 'm³') if d['aligeramiento'] == 'permanente' else (hueco, 'm²')
        return [((d['hf'] + d['bw'] * (d['h'] - d['hf']) / d['s']) / 1000, 'm³'), (kg, 'kg'), (1, 'm²'), alig]
    if barras is None:
        kg = None
    elif tipo == 'sinVigas':
        kg = acero_sin_vigas(d, r, barras) + acero_estribos(d, r)
    else:
        kg = sum(b['cantidad'] * b['longitud'] for b in barras) * area(d['diametro']) * KG / (d['la'] * d['lb'] if tipo == 'panel' else ancho * d['ln'])
        if tipo == 'panel' and r.get('esquinas'):
            e = r['esquinas']
            n = sum(math.floor(e['lado'] * 1000 / e[k]['s'] + 1e-9) + 1 for k in ('superiorA', 'superiorB', 'inferiorA', 'inferiorB') if e[k]['s'])
            kg += len(e['cuales']) * n * e['lado'] * area(d['diametro']) * KG / (d['la'] * d['lb'])
    h, enc = d['h'] / 1000, 1
    if tipo == 'sinVigas' and d.get('hAbaco'):  # un panel lleva medio ábaco por apoyo; en el borde llega a ras de la losa
        ras = [e['c'] / 2000 if e['extremo'] else 0 for e in r['direcciones']]
        lado, panel, ha = [d['lAbaco1'] + ras[0], d['lAbaco2'] + ras[1]], (d['l1'] + ras[0]) * (d['l2'] + ras[1]), d['hAbaco'] / 1000
        h, enc = h + ha * lado[0] * lado[1] / panel, 1 + 2 * ha * (lado[0] + lado[1]) / panel
    return [(h, 'm³'), (kg, 'kg'), (enc, 'm²')]


def nombre(tipo, d, r=None):
    return {'panel': 'Panel sobre vigas · h {h:g}', 'unaDireccion': 'Maciza en una dirección · h {h:g}', 'nervada': 'Nervada · h {h:g} · s {s:g}',
            'vigueta': 'Vigueta pretensada · h {h:g} · paso {paso:g}', 'sinVigas': 'Losa sin vigas' + (' con ábaco' if d.get('hAbaco') else ' con estribos' if r and tipo == 'sinVigas' and any(c.get('estribos') for c in r['columnas']) else '') + ' · h {h:g}'}[tipo].format(**d)


def transferencia():
    llevados = correr([{'id': c, 'tipo': 'costos-diseno', 'datos': {'tipo': t, 'datos': d, 'ancho': a, 'extension': e}} for c, t, d, a, e, *_ in CASOS])
    for (cid, tipo, _, ancho, ext, cumple, acero), m, s in zip(CASOS, motores(), llevados):
        r, d = s.get('resultado'), m['d']
        if (cumple is not None and m['r']['cumple'] is not cumple) or (m['barras'] is not None) is not acero:
            falla(f'{cid}: el caso de prueba ya no sirve')
            continue
        if not s['ok'] or not r:
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        if r.get('cumple') is not m['r']['cumple'] or not str(r.get('origen')).startswith(tipo + '-') or r.get('nombre') != nombre(tipo, d, m['r']):
            falla(f'{cid}: «{r.get("nombre")}», {r.get("origen")}, cumple = {r.get("cumple")}; se esperaba «{nombre(tipo, d, m["r"])}», {tipo}-…, {m["r"]["cumple"]}')
        quiere, ps = esperado(tipo, m, ancho, ext), r.get('partidas') or []
        if [p.get('unidad') for p in ps] != [u for _, u in quiere]:
            falla(f'{cid}: partidas en {[p.get("unidad") for p in ps]}, se esperaban {[u for _, u in quiere]}')
            continue
        for p, (v, u) in zip(ps, quiere):
            c = p.get('cantidad')
            if v is None:
                if c not in (None, ''):
                    falla(f'{cid}: {p.get("concepto")} no se puede calcular y trae {c}')
            elif not ref.cerca(c, v, ab=0.02 if u == 'kg' else 1e-6):
                falla(f'{cid}: {p.get("concepto")} = {c} {u}, se esperaba {v}')
            if p.get('precio') not in (None, ''):
                falla(f'{cid}: {p.get("concepto")} trae un precio que nadie escribió: {p.get("precio")}')
        luz = d['la'] if tipo == 'panel' else min(e['ln'] for e in m['r']['direcciones']) if tipo == 'sinVigas' else d['ln']
        cond, k = {'luz': luz, 'cargaMuerta': d['cargaMuerta'], 'cargaViva': d['cargaViva']}, r.get('condiciones') or {}
        for a, v in cond.items():
            if not ref.cerca(k.get(a), v, ab=1e-9):
                falla(f'{cid}: condiciones.{a} = {k.get(a)}, se esperaba {v}')
        if set(k) - set(cond):
            falla(f'{cid}: condiciones de más: {set(k) - set(cond)}')


def motor():
    base = {'luz': 4, 'cargaMuerta': 1.5, 'cargaViva': 2}
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, 'condiciones': {**base, **c}}  # noqa: E731
    caso = lambda *a: {**ref.BASE, 'periodo': 20, 'alternativas': list(a)}  # noqa: E731
    pruebas = {'cargas distintas': (caso(alt('A', 900), alt('B', 700, cargaViva=3), alt('C', 800, luz=5)), ('Luz libre', 'Carga viva', '«C»')),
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


def memorias():
    subprocess.run(['node', 'tools/memorias_losa.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_losa', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        if cid == 'costos-disenos' and sorted({str(a.get('origen')).split('-')[0] for a in d['alternativas']}) != ['nervada', 'panel', 'sinVigas', 'unaDireccion', 'vigueta']:
            falla(f'{cid}: debe comparar los cinco sistemas')
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Losa'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'pavimento', 'Espesor (cm)', 'compactación', 'metro de muro', 'FRAVA Muro', 'pilotes'):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de otra app')
        for t in ('ni apuntalamiento', 'vigas o muros de apoyo', 'No incluye riostras', 'solo para cargas de gravedad') if cid == 'costos-disenos' else ():
            if t not in plano:
                falla(f'{cid}: falta el aviso «{t}»')
        if cid == 'costos-disenos' and 'por m² de losa' not in plano:
            falla(f'{cid}: debe decir que las cantidades son por m² de losa')


if __name__ == '__main__':
    transferencia()
    motor()
    memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
