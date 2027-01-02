#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Losa (tarea 109).

Corre `node tools/memorias_losa.js`, que escribe en tools/salida/memorias_losa/ un <id>.html y un <id>.json
({tipo, entrada, resultado}) por caso. Recalcula cada caso con validar_losa.py y compara los números impresos.
Uso: python3 tools/validar_memorias_losa.py   → termina con «N fallas».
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
import validar_losa as vz  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'losa-interior': ('panel', lambda e, r: e['caso'] == 2 and r['cumple']),
    'losa-esquina': ('panel', lambda e, r: e['caso'] == 4 and r['momentos']['MaNegDiscontinuo'] is not None),
    'losa-delgada': ('panel', lambda e, r: not r['cumpleEspesor'] and not r['cumple']),
    'losa-directo': ('directo', lambda e, r: e.get('vano') == 'extremo'),
}

FRANJAS = [('aNeg', 'negativo en la luz corta'), ('aPos', 'positivo en la luz corta'),
           ('aNegDiscontinuo', 'negativo de borde discontinuo en la luz corta'),
           ('bNeg', 'negativo en la luz larga'), ('bPos', 'positivo en la luz larga'),
           ('bNegDiscontinuo', 'negativo de borde discontinuo en la luz larga')]


def de_franja(clave, campo):
    return lambda r: None if r['armado'][clave] is None else r['armado'][clave][campo]


FILAS = {  # (etiqueta exacta, función sobre la referencia, decimales); None se imprime «—»
    'panel': [
        ('Relación de luces m', lambda r: r['m'], 3),
        ('Peso propio', lambda r: r['pesoPropio'], 2),
        ('Carga muerta mayorada qDu', lambda r: r['qDu'], 2),
        ('Carga viva mayorada qLu', lambda r: r['qLu'], 2),
        ('Carga total mayorada qu', lambda r: r['qu'], 2),
        ('Cortante en la luz corta Vu', lambda r: r['cortante']['Vua'], 1),
        ('Resistencia a cortante en la luz corta φVc', lambda r: r['cortante']['phiVca'], 1),
        ('Cortante en la luz larga Vu', lambda r: r['cortante']['Vub'], 1),
        ('Resistencia a cortante en la luz larga φVc', lambda r: r['cortante']['phiVcb'], 1),
        ('Carga sobre cada viga larga', lambda r: r['cargaVigaLarga'], 2),
        ('Carga sobre cada viga corta', lambda r: r['cargaVigaCorta'], 2),
        ('Acero mínimo', lambda r: r['AsMin'], 0),
        ('Espesor mínimo', lambda r: r['hMinimo'], 0),
    ] + [x for clave, nombre in FRANJAS for x in (
        ('Momento ' + nombre, de_franja(clave, 'M'), 2),
        ('Acero ' + nombre, de_franja(clave, 'As'), 0),
        ('Separación ' + nombre, de_franja(clave, 's'), 'cm'))],
    'directo': [
        ('Luz libre efectiva', lambda r: r['lnEfectiva'], 2),
        ('Momento estático total Mo', lambda r: r['Mo'], 1),
        ('Ancho de la franja de columna', lambda r: r['anchoFranjaColumna'], 2),
    ] + [(pre + nombre, (lambda k, c: lambda r: r[k][c])(k, c), 1)
         for k, pre in (('momentos', 'Momento total: '), ('franjaColumna', 'Franja de columna: '),
                        ('franjaCentral', 'Franja central: '))
         for c, nombre in (('negInterior', 'negativo interior'), ('positivo', 'positivo'),
                           ('negExterior', 'negativo exterior'))],
}
CITAS = {'panel': ('ACI 318-08', 'NSR-10', 'C.13.9', 'C.9.5.3', 'C.7.12', 'interpolación lineal'),
         'directo': ('ACI 318-08', 'NSR-10', 'C.13.6')}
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
            falla(f'{cid}: «{etiqueta}» = {v}, se esperaba «—» porque no corresponde')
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
        ref = vz.referencia({'tipo': tipo, 'datos': entrada})
        if ref is None:
            falla(f'{cid}: la entrada del caso no es válida')
            continue
        if not condicion(entrada, ref):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
        filas = filas_tabla(doc)
        for etiqueta, campo, dec in FILAS[tipo]:
            revisar_valor(cid, filas, etiqueta, campo(ref), dec)

        titulos = [texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Losa v' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «Cálculo: FRAVA Losa v…»')
        if 'FL-' not in doc:
            falla(f'{cid}: falta el código de documento FL-…')
        for cita in CITAS[tipo]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        veredicto = 'Cumple' if ref.get('cumple', True) else 'No cumple'
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
