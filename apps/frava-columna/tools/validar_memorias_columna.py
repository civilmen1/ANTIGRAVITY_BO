#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Columna (tarea 103).

Corre `node tools/memorias_columna.js`, que escribe en tools/salida/memorias_columna/ un <id>.html y un <id>.json
({tipo, entrada, resultado}) por caso. Recalcula cada caso con validar_columna.py y compara los números impresos.
Uso: python3 tools/validar_memorias_columna.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_columna')
sys.path.insert(0, AQUI)
import validar_columna as vz  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'columna-diagrama': ('diagrama', lambda e, r: r['cumpleCuantia']),
    'columna-uniaxial': ('verificar', lambda e, r: e.get('Mux', 0) > 0 and not r['biaxial'] and r['cumple']),
    'columna-biaxial': ('verificar', lambda e, r: r['biaxial']),
    'columna-esbelta': ('esbeltez', lambda e, r: r['esbelta']),
}

SECCION = [  # (etiqueta exacta, función sobre la referencia, decimales)
    ('Cuantía de acero', lambda r: 100 * r['cuantia'], 2),
    ('Carga axial nominal Po', lambda r: r['Po'], 0),
    ('Carga axial de diseño máxima φPn,máx', lambda r: r['phiPnMax'], 0),
]
FILAS = {
    'diagrama': SECCION + [
        ('Área de acero Ast', lambda r: r['Ast'], 0),
        ('Punto balanceado: φPn', lambda r: r['balanceado']['phiPn'], 0),
        ('Punto balanceado: φMn', lambda r: r['balanceado']['phiMn'], 1),
        ('Tracción controlada: φPn', lambda r: r['traccionControlada']['phiPn'], 0),
        ('Tracción controlada: φMn', lambda r: r['traccionControlada']['phiMn'], 1),
        ('Tracción pura: φPn', lambda r: r['traccionPura']['phiPn'], 0),
    ],
    'uniaxial': SECCION + [
        ('Resistencia axial de diseño φPn', lambda r: r['phiPn'], 0),
        ('Momento resistente de diseño φMn', lambda r: r['phiMn'], 1),
        ('Relación Pu/φPn', lambda r: r['relacion'], 3),
    ],
    'biaxial': SECCION + [
        ('Resistencia axial φPnx', lambda r: r['phiPnx'], 0),
        ('Resistencia axial φPny', lambda r: r['phiPny'], 0),
        ('Resistencia axial de diseño φPn', lambda r: r['phiPn'], 0),
        ('Relación Pu/φPn', lambda r: r['relacion'], 3),
    ],
    'esbeltez': [
        ('Esbeltez k·lu/r', lambda r: r['esbeltez'], 1),
        ('Límite de esbeltez', lambda r: r['limite'], 1),
        ('Momento mínimo M2,mín', lambda r: r['M2min'], 2),
        ('Factor de amplificación δ', lambda r: r['delta'], 3),
        ('Momento amplificado Mc', lambda r: r['Mc'], 1),
    ],
}
ESBELTA = [('Factor Cm', lambda r: r['Cm'], 3), ('Rigidez EI', lambda r: r['EI'], 0),
           ('Carga crítica Pc', lambda r: r['Pc'], 0)]
CITAS = {'diagrama': ('ACI 318-08', 'NSR-10', 'C.10.2', 'C.10.3.6'), 'verificar': ('ACI 318-08', 'NSR-10', 'C.10.3.6'),
         'esbeltez': ('ACI 318-08', 'NSR-10', 'C.10.10')}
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
        if v is None or not re.fullmatch(r'\d+(\.\d{1,2})?', v) or abs(float(v) - esperado / 10) > 0.0051:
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
    v = v.replace("\u2212", "-")
    patron = r'-?\d+' if dec == 0 else rf'-?\d+\.\d{{{dec}}}'
    if n is None or abs(n - esperado) > 0.6 * 10 ** -dec + 0.002 * abs(esperado):
        falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {esperado:.{dec}f}')
    elif not re.fullmatch(patron, v):
        falla(f'{cid}: «{etiqueta}» = {v} debe ir con {dec} decimales, punto decimal y sin separador de miles')


def main():
    subprocess.run(['node', 'tools/memorias_columna.js'], cwd=RAIZ, check=True)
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
        clave = tipo if tipo != 'verificar' else ('biaxial' if ref['biaxial'] else 'uniaxial')
        for etiqueta, campo, dec in FILAS[clave] + (ESBELTA if ref.get('esbelta') else []):
            revisar_valor(cid, filas, etiqueta, campo(ref), dec)
        if tipo == 'diagrama':
            if '<svg' not in doc:
                falla(f'{cid}: falta el diagrama de interacción dibujado (<svg>)')
            puntos = [f for f in filas if re.fullmatch(r'Punto \d+', f)]
            if len(puntos) != len(ref['curva']):
                falla(f'{cid}: la tabla de la curva debe tener {len(ref["curva"])} filas «Punto n», tiene {len(puntos)}')
        if tipo == 'verificar' and ref['biaxial'] and 'Bresler' not in doc:
            falla(f'{cid}: falta la cita del método de Bresler')

        titulos = [texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Columna v' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «Cálculo: FRAVA Columna v…»')
        if 'FC-' not in doc:
            falla(f'{cid}: falta el código de documento FC-…')
        for cita in CITAS[tipo]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        veredicto = 'Cumple' if ref.get('cumple', ref.get('cumpleCuantia')) else 'No cumple'
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            aviso = re.sub(r'(?<=\d),(?=\d)', '.', aviso)  # el documento usa punto decimal
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
