#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Zapata versión 2 (tarea 116).

`node tools/memorias_zapata.js` debe escribir además, en tools/salida/memorias_zapata/, un <id>.html y un <id>.json
({tipo, entrada, resultado}) por cada caso de CASOS. Cada caso se recalcula con validar_zapata_v2.py.
Uso: python3 tools/validar_memorias_zapata_v2.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_zapata')
sys.path.insert(0, AQUI)
import validar_zapata_v2 as v2  # noqa: E402
import validar_memorias_zapata as m1  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'combinada-lindero': ('combinada', lambda e, r: r['punzonamiento1']['borde'] and r['cumple']),
    'combinada-interior': ('combinada', lambda e, r: not r['punzonamiento1']['borde'] and r['cumple']),
    'combinada-delgada': ('combinada', lambda e, r: not r['cortante']['cumple'] and not r['cumple']),
    'cabezal-4': ('cabezal', lambda e, r: r['pilotes'] == 4 and r['cumple']),
    'cabezal-6-momento': ('cabezal', lambda e, r: r['pilotes'] == 6 and e.get('MxD', 0) > 0 and r['Rmax'] > r['Rmin']),
    'cabezal-union': ('cabezal', lambda e, r: r['cumple'] and r['unionMomento']),
    'cabezal-2': ('cabezal', lambda e, r: r['pilotes'] == 2),
    'cabezal-capacidad': ('cabezal', lambda e, r: not r['cumpleCapacidad'] and not r['cumple']),
}


def arm(pre, k):
    return [(pre + ': momento de diseño', lambda r: r[k]['Mu'], 1), (pre + ': acero', lambda r: r[k]['As'], 0),
            (pre + ': barras', lambda r: r[k]['barras'], 0), (pre + ': separación', lambda r: r[k]['separacion'], 'cm')]


def corte(pre, k):
    return [(pre + ': Vu', lambda r: r[k]['Vu'], 1), (pre + ': φVc', lambda r: r[k]['phiVc'], 1)]


FILAS = {
    'combinada': [
        ('Carga total de servicio', lambda r: r['Ptotal'], 1),
        ('Posición de la resultante', lambda r: r['xResultante'], 3),
        ('Excentricidad de la resultante', lambda r: r['excentricidad'], 3),
        ('Largo para presión uniforme', lambda r: r['LIdeal'], 2),
        ('Presión máxima de servicio', lambda r: r['qmax'], 1),
        ('Presión mínima de servicio', lambda r: r['qmin'], 1),
        ('Presión de diseño qu', lambda r: r['qu'], 1),
    ] + corte('Cortante', 'cortante') + corte('Punzonamiento de la columna 1', 'punzonamiento1')
    + corte('Punzonamiento de la columna 2', 'punzonamiento2')
    + arm('Longitudinal inferior', 'longitudinalInferior') + arm('Longitudinal superior', 'longitudinalSuperior')
    + [('Franja transversal 1: ancho', lambda r: r['transversal1']['ancho'], 2)] + arm('Franja transversal 1', 'transversal1')
    + [('Franja transversal 2: ancho', lambda r: r['transversal2']['ancho'], 2)] + arm('Franja transversal 2', 'transversal2')
    + [('Acero transversal fuera de las franjas', lambda r: r['transversalMinimo'], 0)],
    'cabezal': [
        ('Ancho B', lambda r: r['B'], 2),
        ('Largo L', lambda r: r['L'], 2),
        ('Número de pilotes', lambda r: r['pilotes'], 0),
        ('Peso del cabezal', lambda r: r['W'], 1),
        ('Reacción máxima de servicio', lambda r: r['Rmax'], 1),
        ('Reacción mínima de servicio', lambda r: r['Rmin'], 1),
        ('Reacción máxima mayorada', lambda r: r['RuMax'], 1),
    ] + corte('Cortante en X', 'cortanteX') + corte('Cortante en Y', 'cortanteY')
    + corte('Punzonamiento de la columna', 'punzonamientoColumna')
    + [('Punzonamiento del pilote: perímetro', lambda r: r['punzonamientoPilote']['bo'], 0)]
    + corte('Punzonamiento del pilote', 'punzonamientoPilote')
    + arm('Flexión en X', 'flexionX') + arm('Flexión en Y', 'flexionY')
    + [('Esfuerzo del pilote: límite de servicio', lambda r: r['pilote']['limiteServicio'], 1),
       ('Esfuerzo del pilote: límite mayorado', lambda r: r['pilote']['limiteMayorado'], 1)],
}
CITAS = {'combinada': ('ACI 318-08', 'NSR-10', 'C.15.10', 'C.11', 'C.7.12', 'zapata rígida'),
         'cabezal': ('ACI 318-08', 'NSR-10', 'C.15.2', 'C.15.5.4', 'C.15.5.3', 'C.15.7', 'C.15.11.3', 'C.11.11',
                     'estudio geotécnico')}
falla = m1.falla


def main():
    subprocess.run(['node', 'tools/memorias_zapata.js'], cwd=RAIZ, check=True)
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
        if tipo == 'cabezal':
            m1.filas_momento(cid, dict(filas, doc=doc), ref, entrada)
        titulos = [m1.texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in m1.PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Zapata v' not in doc or 'FZ-' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «FRAVA Zapata v…» o el código FZ-…')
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
