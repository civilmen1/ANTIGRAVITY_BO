#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Pavimento (tareas 094 y 192).

Corre `node tools/memorias_pavimento.js`, que escribe en tools/salida/memorias_pavimento/ un <id>.html y un <id>.json
({tipo, entrada, resultado}) por caso. Recalcula cada caso con validar_pavimento.py y compara los números impresos.
Uso: python3 tools/validar_memorias_pavimento.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_pavimento')
sys.path.insert(0, AQUI)
import validar_pavimento as vp  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la referencia)
    'flexible-guayara': ('flexible', lambda r, e: 'Mr' in e and r['cumple'] is True),
    'flexible-cbr': ('flexible', lambda r, e: 'CBR' in e and 'Mr' not in e),
    'rigido-dap04': ('rigido', lambda r, e: r['kRf'] is not None and e.get('LS') == 1),
    'flexible-cemento': ('flexible', lambda r, e: e['base'].get('tratamiento') == 'cemento' and 'Qc' in e['base']
                         and r['SN1'] is None),
    'flexible-asfalto': ('flexible', lambda r, e: e['base'].get('tratamiento') == 'asfalto' and 'estabilidad' in e['base']
                         and 'estabilidad' in e['carpeta']),
    'flexible-estaciones': ('flexible', lambda r, e: len(e['estaciones']) >= 2 and r['contraste'] and r['cumple'] is True),
    'flexible-contraste': ('flexible', lambda r, e: r['contraste'] and r['cumple'] is False),
    'rigido-estaciones': ('rigido', lambda r, e: len(e['estaciones']) >= 2 and 'MR' in e and r['contraste']
                          and r['contraste']['cumple']),
    'transito-flota': ('transito', lambda r, e: len(e['vehiculos']) >= 3 and e.get('crecimiento', 0) > 0),
}

FILAS = {  # (etiqueta exacta, función sobre la referencia, decimales)
    'flexible': [
        ('Desviación normal Zr', lambda r: r['Zr'], 4),
        ('Número estructural requerido SN3', lambda r: r['SN3'], 3),
        ('Número estructural sobre la base SN1', lambda r: r['SN1'], 3),
        ('Número estructural sobre la subbase SN2', lambda r: r['SN2'], 3),
        ('Espesor de carpeta D1', lambda r: r['capas'][0]['D'], 1),
        ('Espesor de base D2', lambda r: r['capas'][1]['D'], 1),
        ('Espesor de subbase D3', lambda r: r['capas'][2]['D'], 1),
        ('Número estructural adoptado', lambda r: r['SNtotal'], 3),
    ],
    'rigido': [
        ('Desviación normal Zr', lambda r: r['Zr'], 4),
        ('Módulo elástico del concreto Ec', lambda r: r['Ec'], 0),
        ('Módulo de reacción de diseño k', lambda r: r['k'], 1),
        ('Espesor requerido de losa', lambda r: r['Dreq'], 1),
        ('Espesor adoptado de losa', lambda r: r['D'], 1),
    ],
    'transito': [
        ('Factor de crecimiento G', lambda r: r['G'], 3),
        ('Ejes equivalentes W18', lambda r: r['W18'], 0),
    ],
}
EXTRA = {  # filas que solo van cuando el dato existe
    'flexible': [
        ('Daño relativo medio uf', lambda r: r['ufMedio'], 4),
        ('Mr de subrasante', lambda r: r['Mr'], 3),
        ('Ejes equivalentes con la estructura adoptada', lambda r: r['contraste'] and r['contraste']['W18adoptado'], 0),
    ],
    'rigido': [
        ('S’c de diseño', lambda r: r['Sc'], 3),
        ('Daño relativo medio ur', lambda r: r.get('urMedio'), 2),
        ('Reacción efectiva k', lambda r: r.get('kEfectivo'), 1),
        ('Ejes equivalentes con la estructura adoptada', lambda r: r['contraste'] and r['contraste']['W18adoptado'], 0),
    ],
}
FRASES = {  # texto que la memoria debe llevar
    'flexible-cemento': ('DAP-03 p. 67', 'tratada con cemento', 'espesor constructivo'),
    'flexible-asfalto': ('DAP-03 p. 68', 'tratada con asfalto', 'DAP-03 p. 60', 'espesor constructivo'),
    'flexible-estaciones': ('DAP-03 p. 57', '1.18'),
    'rigido-estaciones': ('DAP-04 p. 27', 'DAP-04 pp. 31–32'),
}
CITAS = {'flexible': ('AASHTO 1993', 'DAP-03'), 'rigido': ('AASHTO 1993', 'DAP-04'), 'transito': ('AASHTO 1993',)}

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


def numero(valor):
    try:
        return float(valor.replace('\u2212', '-'))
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
    n = numero(v)
    patron = r'-?\d+' if dec == 0 else rf'-?\d+\.\d{{{dec}}}'
    if n is None or abs(n - esperado) > 0.6 * 10 ** -dec + 0.002 * abs(esperado):
        falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {esperado:.{dec}f}')
    elif not re.fullmatch(patron, v):
        falla(f'{cid}: «{etiqueta}» = {v} debe ir con {dec} decimales, punto decimal y sin separador de miles')


def main():
    subprocess.run(['node', 'tools/memorias_pavimento.js'], cwd=RAIZ, check=True)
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
        ref = vp.referencia({'tipo': tipo, 'datos': entrada})
        if not condicion(ref, entrada):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')

        titulos = [texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        if re.search(r'preliminar', doc, re.I):
            falla(f'{cid}: la memoria no debe decir «preliminar»')
        if 'FRAVA Pavimento v' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «Cálculo: FRAVA Pavimento v…»')
        if 'FP-' not in doc:
            falla(f'{cid}: falta el código de documento FP-…')
        for cita in CITAS[tipo]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        if tipo != 'transito' and 'método empírico' not in doc:
            falla(f'{cid}: falta la nota «AASHTO 93 es un método empírico»')

        filas = filas_tabla(doc)
        for etiqueta, campo, dec in FILAS[tipo]:
            v = campo(ref)
            if v is None:
                if etiqueta in filas:
                    falla(f'{cid}: «{etiqueta}» no se aplica y no debe aparecer')
            else:
                revisar_valor(cid, filas, etiqueta, v, dec)
        for etiqueta, campo, dec in EXTRA.get(tipo, []):
            v = campo(ref)
            if v is None:
                if etiqueta in filas:
                    falla(f'{cid}: «{etiqueta}» no se aplica y no debe aparecer')
            else:
                revisar_valor(cid, filas, etiqueta, v, dec)
        plano = texto(doc)
        for f in FRASES.get(cid, ()):
            if f not in plano:
                falla(f'{cid}: la memoria debe decir «{f}»')
        if tipo == 'flexible':
            for n, capa in enumerate(ref['capas'], 1):
                revisar_valor(cid, filas, f'Coeficiente de capa a{n}', capa['a'], 3)
        if tipo == 'transito':
            for fila in ref['filas']:
                revisar_valor(cid, filas, f"Factor camión: {fila['nombre']}", fila['factorVehiculo'], 3)
            if 'interés compuesto' not in doc:
                falla(f'{cid}: falta la nota del factor de crecimiento por interés compuesto')
            if 'D.S. 25629' not in doc:
                falla(f'{cid}: falta la nota sobre las cargas legales (D.S. 25629)')

        if tipo != 'transito':
            cumple = res.get('cumple', True)
            veredicto = 'No cumple' if cumple is False else 'Cumple'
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
