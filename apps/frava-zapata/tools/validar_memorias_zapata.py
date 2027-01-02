#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Zapata (tarea 100).

Corre `node tools/memorias_zapata.js`, que escribe en tools/salida/memorias_zapata/ un <id>.html y un <id>.json
({tipo, entrada, resultado}) por caso. Recalcula cada caso con validar_zapata.py y compara los números impresos.
Uso: python3 tools/validar_memorias_zapata.py   → termina con «N fallas».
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
import validar_zapata as vz  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'zapata-centrada': ('zapata', lambda e, r: not any(e.get(k) for k in ('MxD', 'MxL', 'MyD', 'MyL')) and r['cumple']),
    'zapata-momento': ('zapata', lambda e, r: e.get('MxD', 0) > 0 and r['contactoTotal']),
    'zapata-union': ('zapata', lambda e, r: r['cumple'] and r['unionMomento'] and e.get('MyD', 0) > 0),
    'zapata-union-no-cumple': ('zapata', lambda e, r: r['unionMomento'] and not r['unionMomento']['barras']),
    'zapata-despegue': ('zapata', lambda e, r: not r['contactoTotal'] and not r['cumple']),
    'zapata-dimensionada': ('dimensionar', lambda e, r: r['cumple']),
}

FILAS = [  # (etiqueta exacta, función sobre la referencia, decimales)
    ('Carga total de servicio', lambda r: r['Ptotal'], 1),
    ('Presión máxima de servicio', lambda r: r['qmax'], 1),
    ('Presión mínima de servicio', lambda r: r['qmin'], 1),
    ('Presión de diseño qu', lambda r: r['qu'], 1),
    ('Cortante en X: Vu', lambda r: r['cortanteX']['Vu'], 1),
    ('Cortante en X: φVc', lambda r: r['cortanteX']['phiVc'], 1),
    ('Cortante en Y: Vu', lambda r: r['cortanteY']['Vu'], 1),
    ('Cortante en Y: φVc', lambda r: r['cortanteY']['phiVc'], 1),
    ('Punzonamiento: Vu', lambda r: r['punzonamiento']['Vu'], 1),
    ('Punzonamiento: φVc', lambda r: r['punzonamiento']['phiVc'], 1),
    ('Momento de diseño en X', lambda r: r['flexionX']['Mu'], 1),
    ('Acero en X', lambda r: r['flexionX']['As'], 0),
    ('Barras en X', lambda r: r['flexionX']['barras'], 0),
    ('Separación en X', lambda r: r['flexionX']['separacion'], 'cm'),
    ('Momento de diseño en Y', lambda r: r['flexionY']['Mu'], 1),
    ('Acero en Y', lambda r: r['flexionY']['As'], 0),
    ('Barras en Y', lambda r: r['flexionY']['barras'], 0),
    ('Separación en Y', lambda r: r['flexionY']['separacion'], 'cm'),
    ('Aplastamiento: φPnb', lambda r: min(r['aplastamiento']['phiPnbColumna'], r['aplastamiento']['phiPnbZapata']), 0),
    ('Longitud de desarrollo', lambda r: r['desarrollo']['ld'], 0),
]
UNION = [   # tarea 210, con tracción en la unión
    ('Barras de la unión', 'barras', 0), ('Aprovechamiento de la unión', 'uso', 2), ('Traslapo a tracción', 'traslapo', 0),
    ('Gancho en la zapata: ldh', 'ldh', 0),
]


def filas_momento(cid, filas, ref, entrada):
    """Filas de la tarea 210. Sin momentos no se repite el punzonamiento."""
    if any(entrada.get(k) for k in ('MxD', 'MxL', 'MyD', 'MyL')):
        revisar_valor(cid, filas, 'Punzonamiento con momento: vu', ref['punzonamientoMomento']['vu'], 2)
        revisar_valor(cid, filas, 'Punzonamiento con momento: φvc', ref['punzonamientoMomento']['phivc'], 2)
    u = ref['unionMomento']
    for etiqueta, k, dec in UNION if u else ():
        revisar_valor(cid, filas, etiqueta, u.get(k), dec)
    if u and not all(c in filas['doc'] for c in ('C.15.8.1.3', 'C.12.17.2', 'C.11.11.7.2', 'C.10.2', 'C.7.6.3')):
        falla(f'{cid}: faltan citas de la unión con momento')


DIMENSIONES = [('Ancho B', 'B', 2), ('Largo L', 'L', 2), ('Altura h', 'h', 2)]
CITAS = ('ACI 318-08', 'NSR-10', 'C.11', 'C.15')
FRASES = ('estudio geotécnico', 'criterio de proyecto')
PROHIBIDO = ('preliminar', 'NB 1225001', '318-19')

fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def texto(fragmento):
    return htmlmod.unescape(re.sub(r'<[^>]+>', '', fragmento)).strip()


def filas_tabla(doc):
    out = {}
    for fila in re.findall(r'<tr[^>]*>(.*?)</tr>', doc, re.S):
        celdas = [texto(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', fila, re.S)]
        if len(celdas) >= 2:
            out.setdefault(celdas[0], celdas[1])
    return out


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def revisar_valor(cid, filas, etiqueta, esperado, dec):
    if dec == 'cm' and esperado is not None:   # separación de barras: la referencia va en mm y el documento en cm, sin ceros de relleno
        v, quiere = filas.get(etiqueta), f'{esperado / 10:.2f}'.rstrip('0').rstrip('.')
        if v is None or not re.fullmatch(r'-?\d+(\.\d{1,2})?', v.replace('\u2212', '-')) or abs(float(v.replace('\u2212', '-')) - esperado / 10) > 0.0051:
            falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {quiere} (cm)')
        return
    dec = 0 if dec == 'cm' else cifras_de(esperado, dec)
    if etiqueta not in filas:
        falla(f'{cid}: falta la fila «{etiqueta}»')
        return
    v = filas[etiqueta]
    if esperado is None:
        if v not in ('—', '-'):
            falla(f'{cid}: «{etiqueta}» = {v}, se esperaba «—» porque la sección no alcanza')
        return
    try:
        n = float(v.replace('\u2212', '-'))
    except ValueError:
        n = None
    patron = r'-?\d+' if dec == 0 else rf'-?\d+\.\d{{{dec}}}'
    if n is None or abs(n - esperado) > 0.6 * 10 ** -dec + 0.002 * abs(esperado):
        falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {esperado:.{dec}f}')
    elif not re.fullmatch(patron, v):
        falla(f'{cid}: «{etiqueta}» = {v} debe ir con {dec} decimales, punto decimal y sin separador de miles')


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
        ref = vz.referencia({'tipo': tipo, 'datos': entrada})
        if ref is None:
            falla(f'{cid}: la entrada del caso no es válida')
            continue
        if not condicion(entrada, ref):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
        filas = filas_tabla(doc)
        for etiqueta, campo, dec in FILAS:
            revisar_valor(cid, filas, etiqueta, campo(ref), dec)
        filas_momento(cid, dict(filas, doc=doc), ref, entrada)
        if tipo == 'dimensionar':
            for etiqueta, k, dec in DIMENSIONES:
                revisar_valor(cid, filas, etiqueta, ref[k], dec)

        titulos = [texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Zapata v' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «Cálculo: FRAVA Zapata v…»')
        if 'FZ-' not in doc:
            falla(f'{cid}: falta el código de documento FZ-…')
        for cita in CITAS:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        for frase in FRASES:
            if frase not in doc:
                falla(f'{cid}: falta la nota con «{frase}»')
        veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if veredicto not in bloque or (ref['cumple'] and 'No cumple' in bloque):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        if not ref['desarrollo']['cumple'] and 'gancho' not in doc:
            falla(f'{cid}: falta el aviso de que la barra necesita gancho')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
