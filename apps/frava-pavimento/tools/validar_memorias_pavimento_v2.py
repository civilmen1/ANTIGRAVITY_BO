#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Pavimento versión 2 (tarea 122).

`node tools/memorias_pavimento.js` debe escribir además, en tools/salida/memorias_pavimento/, un <id>.html y un
<id>.json ({tipo, entrada, resultado}) por cada caso de CASOS. Cada caso se recalcula con validar_pavimento_v2.py.
Uso: python3 tools/validar_memorias_pavimento_v2.py   → termina con «N fallas».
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
import validar_pavimento_v2 as v2  # noqa: E402
import validar_memorias_pavimento as m1  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'losa-westergaard': ('losa', lambda e, r: 'alabeo' not in r and 'fatiga' not in r),
    'losa-alabeo': ('losa', lambda e, r: 'alabeo' in r and r['alabeo']['dTa'] < 0),
    'losa-fatiga': ('losa', lambda e, r: 'fatiga' in r and r['fatiga']['repeticiones'] is not None),
    'losa-fatiga-ilimitada': ('losa', lambda e, r: 'fatiga' in r and r['fatiga']['ilimitada']),
    'juntas-larga': ('juntas', lambda e, r: not r['cumpleLongitud'] and not r['trabazon']),
    'juntas-corta': ('juntas', lambda e, r: r['cumpleLongitud'] and r['trabazon']),
    'pasadores-borde': ('pasadores', lambda e, r: e.get('posicion', 'borde') == 'borde' and r['cumple']),
    'pasadores-delgado': ('pasadores', lambda e, r: not r['cumple']),
    'amarre-fhwa': ('amarre', lambda e, r: r['longitudFHWA'] is not None and r['separacion'] == 1.2),
    'amarre-sin-tabla': ('amarre', lambda e, r: r['longitudFHWA'] is None),
}

RADIO = [('Radio de rigidez relativa l', lambda r: r['l'], 3)]
FILAS = {
    'losa': RADIO + [
        ('Esquina: esfuerzo (Westergaard)', lambda r: r['esquina']['sigma'], 0),
        ('Esquina: deflexión (Westergaard)', lambda r: r['esquina']['delta'], 3),
        ('Esquina: esfuerzo (Ioannides)', lambda r: r['esquina']['sigmaIoannides'], 0),
        ('Esquina: deflexión (Ioannides)', lambda r: r['esquina']['deltaIoannides'], 3),
        ('Interior: radio equivalente b', lambda r: r['interior']['b'], 3),
        ('Interior: esfuerzo', lambda r: r['interior']['sigma'], 0),
        ('Interior: deflexión', lambda r: r['interior']['delta'], 3),
        ('Borde: esfuerzo (círculo)', lambda r: r['borde']['sigma'], 0),
        ('Borde: deflexión (círculo)', lambda r: r['borde']['delta'], 3),
        ('Borde: esfuerzo (semicírculo)', lambda r: r['borde']['sigmaSemicirculo'], 0),
        ('Borde: deflexión (semicírculo)', lambda r: r['borde']['deltaSemicirculo'], 3),
    ],
    'alabeo': [
        ('Diferencial térmico ΔTa', lambda r: r['alabeo']['dTa'], 1),
        ('Coeficiente de Bradbury Cx', lambda r: r['alabeo']['Cx'], 3),
        ('Coeficiente de Bradbury Cy', lambda r: r['alabeo']['Cy'], 3),
        ('Alabeo: σx en el interior', lambda r: r['alabeo']['sigmaXInterior'], 0),
        ('Alabeo: σy en el interior', lambda r: r['alabeo']['sigmaYInterior'], 0),
        ('Alabeo: σx en el borde', lambda r: r['alabeo']['sigmaXBorde'], 0),
        ('Alabeo: σy en el borde', lambda r: r['alabeo']['sigmaYBorde'], 0),
    ],
    'fatiga': [
        ('Relación de esfuerzos SR', lambda r: r['fatiga']['SR'], 3),
        ('Repeticiones admisibles', lambda r: r['fatiga']['repeticiones'], 0),
    ],
    'juntas': RADIO + [
        ('Relación L/l', lambda r: r['relacion'], 2),
        ('Longitud máxima de losa', lambda r: r['longitudMaxima'], 2),
        ('Factor de restricción c', lambda r: r['c'], 2),
        ('Abertura de la junta', lambda r: r['abertura'], 2),
        ('Longitud para abertura de 1 mm', lambda r: r['longitudPorAbertura'], 2),
        ('Tracción por fricción', lambda r: r['friccion'], 1),
    ],
    'pasadores': RADIO + [
        ('Diámetro de tabla', lambda r: r['diametroTabla'], 1),
        ('Longitud de tabla', lambda r: r['longitudTabla'], 2),
        ('Pasadores en el ancho', lambda r: r['pasadores'], 0),
        ('Alcance del reparto 1.8·l', lambda r: r['alcance'], 2),
        ('Suma de factores', lambda r: r['sumaFactores'], 3),
        ('Carga del pasador crítico', lambda r: r['Pt'], 2),
        ('Rigidez relativa β', lambda r: r['beta'], 2),
        ('Deflexión del pasador y0', lambda r: r['y0'], 4),
        ('Esfuerzo portante', lambda r: r['esfuerzo'], 1),
        ('Esfuerzo admisible', lambda r: r['admisible'], 1),
    ],
    'amarre': [
        ('Tracción por metro de junta', lambda r: r['traccion'], 2),
        ('Acero requerido', lambda r: r['Ar'], 1),
        ('Separación calculada', lambda r: r['separacionCalculada'], 'cm'),
        ('Separación adoptada', lambda r: r['separacion'], 'cm'),
        ('Longitud por adherencia', lambda r: r['longitudAdherencia'], 2),
        ('Longitud de la tabla FHWA', lambda r: r['longitudFHWA'], 2),
        ('Longitud adoptada', lambda r: r['longitud'], 2),
        ('Esfuerzo de adherencia', lambda r: r['adherencia'], 0),
    ],
}
CITAS = {
    'losa': ('Westergaard', 'Ioannides', 'p. 44', 'p. 46', 'p. 48', 'elementos finitos'),
    'alabeo': ('Bradbury', 'pp. 19'),
    'fatiga': ('PCA', 'p. 55'),
    'juntas': ('FHWA', 'p. 39', 'p. 38', 'p. 29', 'trabazón'),
    'pasadores': ('PCA 1975', 'Friberg', 'p. 66', 'p. 62', 'p. 64'),
    'amarre': ('FHWA', 'pp. 32', 'p. 34', 'p. 35', '40 cm'),
}
PROHIBIDO = ('preliminar', 'NB 1225001', '318-19')
falla = m1.falla


def revisar(cid, filas, etiqueta, esperado, dec):
    if esperado is None:
        if etiqueta not in filas:
            falla(f'{cid}: falta la fila «{etiqueta}»')
        elif filas[etiqueta] not in ('—', '-', 'ilimitadas'):
            falla(f'{cid}: «{etiqueta}» = {filas[etiqueta]}, se esperaba «—» o «ilimitadas»')
        return
    if dec == 'cm':   # separación de barras: la referencia va en m y el documento en cm, sin ceros de relleno
        v, quiere = filas.get(etiqueta), f'{esperado * 100:.2f}'.rstrip('0').rstrip('.')
        if v is None or not re.fullmatch(r'\d+(\.\d{1,2})?', v) or abs(float(v) - esperado * 100) > 0.0051:
            falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {quiere} (cm)')
        return
    m1.revisar_valor(cid, filas, etiqueta, esperado, dec)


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
        ref = v2.referencia({'tipo': tipo, 'datos': entrada})
        if ref is None:
            falla(f'{cid}: la entrada del caso no es válida')
            continue
        if not condicion(entrada, ref):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
        claves = [tipo] + [k for k in ('alabeo', 'fatiga') if k in ref]
        filas = m1.filas_tabla(doc)
        for clave in claves:
            for etiqueta, campo, dec in FILAS[clave]:
                revisar(cid, filas, etiqueta, campo(ref), dec)
            for cita in CITAS[clave]:
                if cita not in doc:
                    falla(f'{cid}: falta la cita o frase «{cita}»')
        if 'Métodos de análisis' not in doc:
            falla(f'{cid}: falta declarar la fuente «Métodos de análisis de pavimentos rígidos…»')
        titulos = [m1.texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Pavimento v' not in doc or 'FP-' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «FRAVA Pavimento v…» o el código FP-…')
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        cumple = {'juntas': ref.get('cumpleLongitud'), 'pasadores': ref.get('cumple')}.get(tipo)
        if cumple is not None:
            veredicto = 'Cumple' if cumple else 'No cumple'
            if veredicto not in bloque or (cumple and tipo == 'pasadores' and 'No cumple' in bloque):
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
