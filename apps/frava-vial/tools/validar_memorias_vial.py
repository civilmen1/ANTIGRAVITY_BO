#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Vial.

Corre `node tools/memorias_vial.js`, que escribe en tools/salida/memorias_vial/ un
<id>.html y un <id>.json ({tipo, entrada, resultado}) por caso. Recalcula cada caso con
la hidráulica propia de validar_hidraulica.py y compara los números impresos en la memoria.
Uso: python3 tools/validar_memorias_vial.py   → termina con «N fallas».
"""
import html as htmlmod
import importlib.util
import json
import os
import re
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_vial')
_spec = importlib.util.spec_from_file_location('vh', os.path.join(RAIZ, 'tools', 'validar_hidraulica.py'))
vh = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(vh)

CASOS = {
    'cajon-dg14': lambda r, e: r['sobrevertido']['hay'] is False and r['control'] == 'entrada',
    'cajon-sobrevertido': lambda r, e: r['sobrevertido']['hay'] is True,
    'cajon-salida': lambda r, e: r['control'] == 'salida',
    # Lmax lo calcula la memoria (L·Qmax/Qd) solo con caudal racional, es decir con 'C' en la entrada.
    'cuneta-racional': lambda r, e: 'C' in e and r['cumple'] is True,
    'cuneta-desborda': lambda r, e: r['cumple'] is False,
}

FILAS_CAJON = [  # (etiqueta exacta, campo de la referencia, decimales)
    ('Caudal de diseño Qd', 'Qd', 3),
    ('Carga de control de entrada HWi', 'HWi', 3),
    ('Carga de control de salida HWo', 'HWo', 3),
    ('Carga de diseño HW', 'HW', 3),
    ('Cota del agua a la entrada', 'cotaHW', 3),
    ('Velocidad de salida', 'vSalida', 2),
]
FILAS_CUNETA = [
    ('Caudal de diseño Qd', 'Qd', 3),
    ('Ancho de inundación T', 'T', 3),
    ('Tirante y', 'y', 3),
    ('Velocidad V', 'V', 2),
    ('Capacidad llena Qmax', 'Qmax', 3),
]

fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def texto(fragmento):
    return htmlmod.unescape(re.sub(r'<[^>]+>', '', fragmento)).strip()


def filas_tabla(doc):
    """etiqueta → valor (primeras dos celdas de cada fila con <td>)."""
    out = {}
    for fila in re.findall(r'<tr[^>]*>(.*?)</tr>', doc, re.S):
        celdas = [texto(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', fila, re.S)]
        if len(celdas) >= 2:
            out.setdefault(celdas[0], celdas[1])
    return out


def numero(valor):
    try:
        return float(valor.replace(',', '.').replace('\u2212', '-'))
    except (AttributeError, ValueError):
        return None


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def revisar_valor(cid, filas, etiqueta, esperado, dec):
    dec = cifras_de(esperado, dec)
    if etiqueta not in filas:
        falla(f'{cid}: falta la fila «{etiqueta}»')
        return
    v = filas[etiqueta]
    if esperado is None:
        if v not in ('—', '-'):
            falla(f'{cid}: «{etiqueta}» debe ser «—» (flujo supercrítico), dice {v}')
        return
    n = numero(v)
    if n is None or abs(n - esperado) > 0.6 * 10 ** -dec + 0.005 * abs(esperado):
        falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {esperado:.{dec}f}')
    elif not re.fullmatch(rf'-?\d+\.\d{{{dec}}}', v):
        falla(f'{cid}: «{etiqueta}» = {v} debe ir con {dec} decimales y punto decimal')


def main():
    subprocess.run(['node', 'tools/memorias_vial.js'], cwd=RAIZ, check=True)
    for cid, condicion in CASOS.items():
        ruta_h, ruta_j = os.path.join(SALIDA, cid + '.html'), os.path.join(SALIDA, cid + '.json')
        if not (os.path.exists(ruta_h) and os.path.exists(ruta_j)):
            falla(f'{cid}: falta {cid}.html o {cid}.json')
            continue
        doc = open(ruta_h, encoding='utf-8').read()
        datos = json.load(open(ruta_j, encoding='utf-8'))
        tipo, entrada, res = datos['tipo'], datos['entrada'], datos['resultado']
        ref = vh.cajon(entrada) if tipo == 'cajon' else vh.cuneta(entrada)
        if not condicion(ref, entrada):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')

        titulos = [texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        if re.search(r'preliminar', doc, re.I):
            falla(f'{cid}: la memoria no debe decir «preliminar»')
        if 'FRAVA Vial v' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «Cálculo: FRAVA Vial v…»')

        filas = filas_tabla(doc)
        if tipo == 'cajon':
            if 'FHWA-HIF-12-026' not in doc:
                falla(f'{cid}: falta la cita de HDS-5 (FHWA-HIF-12-026)')
            for etiqueta, campo, dec in FILAS_CAJON:
                revisar_valor(cid, filas, etiqueta, ref[campo], dec)
            control = filas.get('Control')
            esperado = 'Entrada' if ref['control'] == 'entrada' else 'Salida'
            if control is None or esperado.lower() not in control.lower():
                falla(f'{cid}: «Control» = {control}, se esperaba {esperado}')
            if ref['sobrevertido']['hay']:
                revisar_valor(cid, filas, 'Caudal por la corona', ref['sobrevertido']['Qcorona'], 3)
                if 'Fig. 3.11' not in doc:
                    falla(f'{cid}: con sobrevertido debe explicar Cr con la Fig. 3.11 de HDS-5')
            # Curva de desempeño (HDS-5 §3.2): 0.5, 0.75, 1, 1.25 y 1.5 de Qd, HW creciente.
            m = re.search(r'<table[^>]*class="[^"]*desempeno[^"]*"[^>]*>(.*?)</table>', doc, re.S)
            if not m:
                falla(f'{cid}: falta la tabla class="desempeno"')
            else:
                pares = []
                for fila in re.findall(r'<tr[^>]*>(.*?)</tr>', m.group(1), re.S):
                    c = [numero(texto(x)) for x in re.findall(r'<td[^>]*>(.*?)</td>', fila, re.S)]
                    if len(c) >= 2 and None not in c[:2]:
                        pares.append((c[0], c[1]))
                qs = [round(q / ref['Qd'], 2) for q, _ in pares]
                if qs != [0.5, 0.75, 1.0, 1.25, 1.5]:
                    falla(f'{cid}: desempeño con Q/Qd = {qs}, se esperaba 0.5, 0.75, 1, 1.25, 1.5')
                hws = [h for _, h in pares]
                if any(b < a - 1e-3 for a, b in zip(hws, hws[1:])):
                    falla(f'{cid}: la carga del desempeño no crece con el caudal: {hws}')
                for f in (0.5, 1.0, 1.5):
                    e = vh.cajon({**entrada, 'Q': entrada['Q'] * f})
                    par = next((p for p in pares if abs(p[0] - e['Qd']) < 2e-3 + 1e-3 * e['Qd']), None)
                    if par and abs(par[1] - e['HW']) > 5e-3 + 0.005 * e['HW']:
                        falla(f'{cid}: desempeño a {f}·Qd da HW {par[1]}, se esperaba {e["HW"]:.3f}')
        else:
            if 'FHWA-HIF-24-006' not in doc:
                falla(f'{cid}: falta la cita de HEC-22 4.ª ed. (FHWA-HIF-24-006)')
            for etiqueta, campo, dec in FILAS_CUNETA:
                revisar_valor(cid, filas, etiqueta, ref[campo], dec)
            if 'C' in entrada:
                lmax = entrada['longitud'] * ref['Qmax'] / ref['Qd']
                revisar_valor(cid, filas, 'Longitud máxima Lmax', lmax, 1)

        cumple = res.get('cumple')
        veredicto = 'No cumple' if cumple is False else 'Cumple'
        bloque = doc.split('Verificaciones', 1)[-1]
        if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque.split('Observaciones')[0]):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        if entrada.get('fClima', 1) != 1 and 'Multiplicador climático' not in doc:
            falla(f'{cid}: con fClima ≠ 1 la memoria debe declarar el multiplicador climático')
        for aviso in res.get('avisos', []):
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
