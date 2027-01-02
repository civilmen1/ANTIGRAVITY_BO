#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Muro versión 2 (tareas 120 y 191): armado del muro en voladizo.

`node tools/memorias_muro.js` debe escribir además, en tools/salida/memorias_muro/, un <id>.html y un <id>.json
({tipo, entrada, resultado}) por cada caso de CASOS. Cada caso se recalcula con validar_muro_v2.py.
Uso: python3 tools/validar_memorias_muro_v2.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_muro')
sys.path.insert(0, AQUI)
import validar_muro_v2 as v2  # noqa: E402
import validar_memorias_muro as m1  # noqa: E402

CASOS = {   # id → condición sobre la entrada y la referencia
    'armado-base': lambda e, r: e.get('q', 0) > 0 and e.get('kh', 0) > 0 and r['cumple'] and r['frente'],
    'armado-sin-sismo': lambda e, r: not e.get('kh') and r['cumple'],
    'armado-gancho': lambda e, r: 'gancho' in (r['talonZapata']['anclajeInterior']['tipo'], r['puntera']['anclaje']['tipo']),
    'armado-inclinado': lambda e, r: e.get('i', 0) > 0 and r['cumple'],
    'armado-una-capa': lambda e, r: r['horizontal']['capas'] == 1,
    'armado-pantalla-delgada': lambda e, r: r['pantalla']['As'] is None and not r['pantalla']['cumpleCortante'],
    'armado-zapata-delgada': lambda e, r: not r['puntera']['cumpleCortante'] and r['talonZapata']['As'] is None,
    'armado-fy280': lambda e, r: e.get('fy') == 280 and r['cumple'],
}


def elem(pre, k):
    return [(pre + ': cortante Vu', lambda r: r[k]['Vu'], 1), (pre + ': resistencia φVc', lambda r: r[k]['phiVc'], 1),
            (pre + ': momento Mu', lambda r: r[k]['Mu'], 1), (pre + ': altura útil d', lambda r: r[k]['d'], 0),
            (pre + ': acero requerido', lambda r: r[k]['AsRequerido'], 0), (pre + ': acero mínimo', lambda r: r[k]['AsMinimo'], 0),
            (pre + ': acero adoptado', lambda r: r[k]['As'], 0), (pre + ': separación', lambda r: r[k]['separacion'], 'cm'),
            (pre + ': acero provisto', lambda r: r[k]['AsProvisto'], 0)]


FILAS = [('Coeficiente de empuje activo Ka', lambda r: r['Ka'], 3)] + elem('Pantalla', 'pantalla') + [
    ('Pantalla: acero mínimo en la junta', lambda r: r['pantalla']['AsJunta'], 0),
    ('Pantalla: separación máxima por fisuración', lambda r: r['pantalla']['sFisuracion'], 'cm'),
    ('Pantalla: altura disponible para el gancho', lambda r: r['pantalla']['anclaje']['disponible'], 0),
    ('Pantalla: longitud del gancho ldh', lambda r: r['pantalla']['anclaje']['ldh'], 0),
    ('Pantalla: traslapo clase B', lambda r: r['pantalla']['anclaje']['traslapo'], 0),
    ('Junta: resistencia φVn', lambda r: r['junta']['phiVn'], 1),
    ('Refuerzo horizontal: cuantía mínima', lambda r: 100 * r['horizontal']['cuantia'], 2),
    ('Refuerzo horizontal: acero total', lambda r: r['horizontal']['As'], 0),
    ('Refuerzo horizontal: capas', lambda r: r['horizontal']['capas'], 0),
    ('Refuerzo horizontal: separación por capa', lambda r: r['horizontal']['separacion'], 'cm'),
    ('Carga vertical mayorada Nu', lambda r: r['mayorado']['Nu'], 1),
    ('Excentricidad mayorada eu', lambda r: r['mayorado']['eu'], 3),
    ('Presión mayorada en la puntera', lambda r: r['mayorado']['quPuntera'], 1),
    ('Presión mayorada en el talón', lambda r: r['mayorado']['quTalon'], 1),
] + elem('Puntera', 'puntera') + elem('Talón', 'talonZapata') + [
    ('Refuerzo de temperatura: acero', lambda r: r['temperatura']['As'], 0),
    ('Refuerzo de temperatura: capas', lambda r: r['temperatura']['capas'], 0),
    ('Refuerzo de temperatura: separación', lambda r: r['temperatura']['separacion'], 'cm'),
]
FRENTE = [('Cara frontal: acero', lambda r: r['frente']['As'], 0),
          ('Cara frontal: separación', lambda r: r['frente']['separacion'], 'cm')]
CITAS = ('ACI 318-08', 'NSR-10', 'C.9-2', 'C.14.1.2', 'C.14.3.3', 'C.10.5.1', 'C.10.5.3', 'C.10.5.4', 'C.7.12.2.1',
         'C.11.2.1.1', 'zapata rígida', 'C.9-7', 'C.10.6.4', 'C.14.3.2', 'C.15.8.2.2', 'C.11.6', 'C.12.5', 'C.12.15',
         'C.15.6')
PROHIBIDO = ('preliminar', 'no se evalúa', 'No se incluyen el sismo', 'No se revisan el anclaje', 'NB 1225001', '318-19')
falla = m1.falla


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def revisar(cid, filas, etiqueta, esperado, dec):
    if dec == 'cm' and esperado is not None:   # separación de barras: la referencia va en mm y el documento en cm, sin ceros de relleno
        v, quiere = filas.get(etiqueta), f'{esperado / 10:.2f}'.rstrip('0').rstrip('.')
        if v is None or not re.fullmatch(r'\d+(\.\d{1,2})?', v) or abs(float(v) - esperado / 10) > 0.0051:
            falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {quiere} (cm)')
        return
    dec = 0 if dec == 'cm' else cifras_de(esperado, dec)
    if etiqueta not in filas:
        falla(f'{cid}: falta la fila «{etiqueta}»')
        return
    v = filas[etiqueta].replace('\u2212', '-')
    if esperado is None:
        if v not in ('—', '-'):
            falla(f'{cid}: «{etiqueta}» = {v}, se esperaba «—» porque la sección no alcanza')
        return
    try:
        n = float(v)
    except ValueError:
        n = None
    patron = r'-?\d+' if dec == 0 else rf'-?\d+\.\d{{{dec}}}'
    if n is None or abs(n - esperado) > 0.6 * 10 ** -dec + 0.002 * abs(esperado):
        falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {esperado:.{dec}f}')
    elif not re.fullmatch(patron, v):
        falla(f'{cid}: «{etiqueta}» = {v} debe ir con {dec} decimales, punto decimal y sin separador de miles')


def main():
    subprocess.run(['node', 'tools/memorias_muro.js'], cwd=RAIZ, check=True)
    for cid, condicion in CASOS.items():
        ruta_h, ruta_j = os.path.join(SALIDA, cid + '.html'), os.path.join(SALIDA, cid + '.json')
        if not (os.path.exists(ruta_h) and os.path.exists(ruta_j)):
            falla(f'{cid}: falta {cid}.html o {cid}.json')
            continue
        doc = open(ruta_h, encoding='utf-8').read()
        datos = json.load(open(ruta_j, encoding='utf-8'))
        tipo, entrada, res = datos['tipo'], datos['entrada'], datos['resultado']
        if tipo != 'armado':
            falla(f'{cid}: tipo {tipo}, se esperaba armado')
            continue
        ref = v2.referencia({'tipo': tipo, 'datos': entrada})
        if ref is None:
            falla(f'{cid}: la entrada del caso no es válida')
            continue
        if not condicion(entrada, ref):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
        filas = m1.filas_tabla(doc)
        for etiqueta, campo, dec in FILAS + (FRENTE if ref['frente'] else []):
            revisar(cid, filas, etiqueta, campo(ref), dec)
        cara = 'superior' if ref['talonZapata']['cara'] == 'superior' else 'inferior'
        if f'cara {cara}' not in doc:
            falla(f'{cid}: la memoria debe decir que el acero del talón va en la «cara {cara}»')
        for c in ref['combinaciones']:
            if c['nombre'] not in doc:
                falla(f'{cid}: falta la combinación «{c["nombre"]}»')
        if '<svg' not in doc:
            falla(f'{cid}: falta el croquis de la sección con el armado (<svg>)')
        titulos = [m1.texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Muro v' not in doc or 'FM-' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «FRAVA Muro v…» o el código FM-…')
        for cita in CITAS:
            if cita not in doc:
                falla(f'{cid}: falta la cita o frase «{cita}»')
        veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        if not res.get('notas'):
            falla(f'{cid}: el resultado debe traer notas')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            aviso = re.sub(r'(?<=\d),(?=\d)', '.', aviso)  # el documento usa punto decimal
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(m1.fallas)} fallas')
    sys.exit(1 if m1.fallas else 0)


if __name__ == '__main__':
    main()
