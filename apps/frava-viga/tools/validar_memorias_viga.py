#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Viga (tarea 106).

Corre `node tools/memorias_viga.js`, que escribe en tools/salida/memorias_viga/ un <id>.html y un <id>.json
({tipo, entrada, resultado}) por caso. Recalcula cada caso con validar_viga.py y compara los números impresos.
Uso: python3 tools/validar_memorias_viga.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_viga')
sys.path.insert(0, AQUI)
import validar_viga as vz  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'viga-flexion': ('flexion', lambda e, r: 'barras' not in e and r['cumple']),
    'viga-cortante': ('cortante', lambda e, r: r['estribos'] == 'calculo' and r['cumple']),
    'viga-flecha': ('flecha', lambda e, r: r['cumple']),
    'viga-flecha-diferida': ('flecha', lambda e, r: e.get('fraccionSostenida', 0) > 0 and not r['cumple']),
}

FILAS = {  # (etiqueta exacta, función sobre la referencia, decimales)
    'flexion': [
        ('Canto útil d', lambda r: r['d'], 1),
        ('Acero mínimo As,mín', lambda r: r['AsMin'], 0),
        ('Acero requerido As', lambda r: r['As'], 0),
        ('Número de barras', lambda r: r['barras'], 0),
        ('Acero provisto', lambda r: r['AsProvisto'], 0),
        ('Profundidad del bloque a', lambda r: r['a'], 1),
        ('Deformación del acero εt', lambda r: r['et'], 4),
        ('Factor de reducción φ', lambda r: r['phi'], 3),
        ('Momento resistente de diseño φMn', lambda r: r['phiMn'], 1),
        ('Separación entre barras', lambda r: r['separacion'], 'cm'),
        ('Separación máxima por fisuración', lambda r: r['sMaxFisuracion'], 'cm'),
        ('Longitud de desarrollo', lambda r: r['ld'], 0),
    ],
    'cortante': [
        ('Canto útil d', lambda r: r['d'], 1),
        ('Resistencia del hormigón φVc', lambda r: r['phiVc'], 1),
        ('Cortante que toman los estribos Vs', lambda r: r['Vs'], 1),
        ('Separación de estribos', lambda r: r['s'], 'cm'),
        ('Resistencia de diseño φVn', lambda r: r['phiVn'], 1),
    ],
    'flecha': [
        ('Módulo de elasticidad Ec', lambda r: r['Ec'], 0),
        ('Momento de fisuración Mcr', lambda r: r['Mcr'], 2),
        ('Inercia bruta Ig', lambda r: r['Ig'] / 1e6, 1),
        ('Inercia agrietada Icr', lambda r: r['Icr'] / 1e6, 1),
        ('Inercia efectiva con D + L', lambda r: r['IeDL'] / 1e6, 1),
        ('Flecha inmediata por carga viva', lambda r: r['flechaViva'], 2),
        ('Factor de flecha diferida λΔ', lambda r: r['lambda'], 3),
        ('Flecha diferida', lambda r: r['flechaDiferida'], 2),
        ('Flecha diferida más la de carga viva', lambda r: r['flechaTotal'], 2),
        ('Límite para la flecha por carga viva', lambda r: r['limiteViva'], 2),
        ('Límite para la flecha total', lambda r: r['limiteTotal'], 2),
        ('Altura mínima sin calcular flechas', lambda r: r['hMinimo'], 0),
    ],
}
CITAS = {'flexion': ('ACI 318-08', 'NSR-10', 'C.10.2', 'C.10.5', 'C.10.6'), 'cortante': ('ACI 318-08', 'NSR-10', 'C.11'),
         'flecha': ('ACI 318-08', 'NSR-10', 'C.9.5', 'Branson')}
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
    v = v.replace("\u2212", "-")
    patron = r'-?\d+' if dec == 0 else rf'-?\d+\.\d{{{dec}}}'
    if n is None or abs(n - esperado) > 0.6 * 10 ** -dec + 0.002 * abs(esperado):
        falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {esperado:.{dec}f}')
    elif not re.fullmatch(patron, v):
        falla(f'{cid}: «{etiqueta}» = {v} debe ir con {dec} decimales, punto decimal y sin separador de miles')


def main():
    subprocess.run(['node', 'tools/memorias_viga.js'], cwd=RAIZ, check=True)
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
        if 'FRAVA Viga v' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «Cálculo: FRAVA Viga v…»')
        if 'FV-' not in doc:
            falla(f'{cid}: falta el código de documento FV-…')
        for cita in CITAS[tipo]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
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
