#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Losa versión 2 (tarea 114).

`node tools/memorias_losa.js` debe escribir además, en tools/salida/memorias_losa/, un <id>.html y un <id>.json
({tipo, entrada, resultado}) por cada caso de CASOS. Cada caso se recalcula con validar_losa_v2.py.
Uso: python3 tools/validar_memorias_losa_v2.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_losa')
sys.path.insert(0, AQUI)
import validar_losa_v2 as v2  # noqa: E402
import validar_memorias_losa as m1  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'losa-maciza': ('unaDireccion', lambda e, r: e.get('tramo') == 'simple' and r['cumple']),
    'losa-continua': ('unaDireccion', lambda e, r: e.get('tramo') == 'extremo' and r['cumple']
                      and r['franjas']['negativoExterior'] is not None),
    'losa-voladizo': ('unaDireccion', lambda e, r: e.get('tramo') == 'voladizo' and r['cumple']),
    'losa-maciza-delgada': ('unaDireccion', lambda e, r: not r['cumpleEspesor'] and not r['cumple']),
    'losa-nervada': ('nervada', lambda e, r: e.get('tramo') == 'simple' and r['cumple']),
    'losa-nervada-continua': ('nervada', lambda e, r: e.get('tramo') == 'extremo' and r['cumple']),
    'losa-nervada-geometria': ('nervada', lambda e, r: not r['geometria']['cumple'] and not r['cumple']),
}
ZONAS = (('positivo', 'positivo'), ('negativoInterior', 'negativo interior'), ('negativoExterior', 'negativo exterior'))


def de(grupo, zona, campo):
    def f(r):
        z = r[grupo][zona]
        return None if z is None else z.get(campo)
    return f


FILAS = {  # (etiqueta exacta, función sobre la referencia, decimales); None se imprime «—»
    'unaDireccion': [
        ('Peso propio', lambda r: r['pesoPropio'], 2),
        ('Carga total mayorada qu', lambda r: r['qu'], 2),
        ('Canto útil d', lambda r: r['d'], 1),
        ('Acero mínimo', lambda r: r['AsMin'], 0),
        ('Separación máxima', lambda r: r['sMax'], 'cm'),
        ('Cortante Vu', lambda r: r['Vu'], 1),
        ('Resistencia a cortante φVc', lambda r: r['phiVc'], 1),
        ('Espesor mínimo', lambda r: r['hMinimo'], 0),
        ('Acero de repartición', lambda r: r['temperatura']['As'], 0),
        ('Separación del acero de repartición', lambda r: r['temperatura']['s'], 'cm'),
    ] + [x for z, n in ZONAS for x in (
        ('Momento ' + n, de('franjas', z, 'M'), 2),
        ('Acero ' + n, de('franjas', z, 'As'), 0),
        ('Separación ' + n, de('franjas', z, 's'), 'cm'),
        ('Momento resistente ' + n, de('franjas', z, 'phiMn'), 2))],
    'nervada': [
        ('Peso propio', lambda r: r['pesoPropio'], 2),
        ('Carga total mayorada qu', lambda r: r['qu'], 2),
        ('Carga por nervio wu', lambda r: r['wu'], 2),
        ('Canto útil d', lambda r: r['d'], 1),
        ('Ancho efectivo del ala bf', lambda r: r['bf'], 0),
        ('Altura total máxima', lambda r: r['geometria']['alturaMaxima'], 0),
        ('Separación máxima entre nervios', lambda r: r['geometria']['separacionMaxima'], 0),
        ('Espesor mínimo de la loseta', lambda r: r['geometria']['losetaMinima'], 1),
        ('Separación máxima de viguetas de repartición', lambda r: r['separacionRiostras'], 0),
        ('Viguetas de repartición en la luz', lambda r: r['riostras'], 0),
        ('Momento positivo por nervio', de('nervio', 'positivo', 'M'), 2),
        ('Acero requerido positivo', de('nervio', 'positivo', 'AsReq'), 0),
        ('Barras inferiores por nervio', de('nervio', 'positivo', 'barras'), 0),
        ('Momento resistente positivo', de('nervio', 'positivo', 'phiMn'), 2),
        ('Momento negativo interior por nervio', de('nervio', 'negativoInterior', 'M'), 2),
        ('Acero superior en el apoyo interior', de('nervio', 'negativoInterior', 'As'), 0),
        ('Momento negativo exterior por nervio', de('nervio', 'negativoExterior', 'M'), 2),
        ('Acero superior en el apoyo exterior', de('nervio', 'negativoExterior', 'As'), 0),
        ('Cortante Vu', lambda r: r['Vu'], 1),
        ('Resistencia a cortante φVc', lambda r: r['phiVc'], 1),
        ('Altura mínima', lambda r: r['hMinimo'], 0),
        ('Acero de la loseta', lambda r: r['loseta']['As'], 0),
        ('Separación máxima del acero de la loseta', lambda r: r['loseta']['sMax'], 'cm'),
    ],
}
CITAS = {'unaDireccion': ('ACI 318-08', 'NSR-10', 'C.13.5.5', 'C.9.5', 'C.7.12', 'C.11'),
         'nervada': ('ACI 318-08', 'NSR-10', 'C.8.13', 'C.8.12', 'C.13.5.5', 'C.10.5', 'C.7.13',
                     'distintos de los de ACI 318')}
falla = m1.falla


def main():
    subprocess.run(['node', 'tools/memorias_losa.js'], cwd=RAIZ, check=True)
    for cid, (tipo_esperado, condicion) in CASOS.items():
        ruta_h, ruta_j = os.path.join(SALIDA, cid + '.html'), os.path.join(SALIDA, cid + '.json')
        if not (os.path.exists(ruta_h) and os.path.exists(ruta_j)):
            falla(f'{cid}: falta {cid}.html o {cid}.json')
            continue
        doc = open(ruta_h, encoding='utf-8').read()
        datos = json.load(open(ruta_j, encoding='utf-8'))
        tipo, entrada, res = datos['tipo'], datos['entrada'], datos['resultado']
        if tipo != tipo_esperado:
            falla(f'{cid}: tipo {tipo}, se esperaba {tipo_esperado}')
            continue
        ref = v2.referencia({'tipo': tipo, 'datos': entrada})
        if ref is None:
            falla(f'{cid}: la entrada del caso no es válida')
            continue
        if not condicion(entrada, ref):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
        filas = m1.filas_tabla(doc)
        for etiqueta, campo, dec in FILAS[tipo]:
            m1.revisar_valor(cid, filas, etiqueta, campo(ref), dec)
        titulos = [m1.texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in m1.PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Losa v' not in doc or 'FL-' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «FRAVA Losa v…» o el código FL-…')
        for cita in CITAS[tipo]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        if not res.get('notas'):
            falla(f'{cid}: el resultado debe traer notas')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(m1.fallas)} fallas')
    sys.exit(1 if m1.fallas else 0)


if __name__ == '__main__':
    main()
