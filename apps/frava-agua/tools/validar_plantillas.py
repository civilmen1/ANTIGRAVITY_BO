#!/usr/bin/env python3
"""Valida las plantillas Excel/CSV de la tabla de puntos (tarea 081).

Lee tools/salida/plantillas/, que genera `node tools/plantillas_agua.js`, y comprueba
con openpyxl y LibreOffice que cada plantilla abre sin reparación y trae lo pedido.
"""
import csv
import io
import pathlib
import shutil
import subprocess
import sys
import tempfile

import openpyxl

BASE = ['PUNTO', 'NORTE (m)', 'ESTE (m)', 'Z (m)', 'DESCRIPCIÓN', 'ANT. 1', 'ANT. 2', 'ANT. 3', 'ANT. 4']
EXTRAS = {
    'red': ['DEMANDA (L/s)', 'MATERIAL', 'C H-W'],
    'sanitario': ['DESCARGA (L/s)', 'VÍA (P/V)', 'Ø IMPUESTO (mm)', 'ÁREA (ha)'],
    'pluvial': ['ÁREA (ha)', 'C', 'Q SANIT. (L/s)', 'VÍA (P/V)', 'Ø IMPUESTO (mm)',
                'n MANNING', 'L ESCURR. (m)', 'S ESCURR. (m/m)'],
    'aduccion': [],
}
HOJAS = ['PUNTOS', 'EJEMPLO', 'INSTRUCCIONES']
NUMERICAS = {'NORTE (m)', 'ESTE (m)', 'Z (m)'}

carpeta = pathlib.Path(__file__).resolve().parent / 'salida' / 'plantillas'
fallas = []


def falla(mensaje):
    fallas.append(mensaje)
    print('FALLA', mensaje)


def abre_en_libreoffice(ruta):
    soffice = shutil.which('soffice') or shutil.which('libreoffice')
    if not soffice:
        print('AVISO LibreOffice no está instalado: se omite la conversión')
        return True
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([soffice, '--headless', '--convert-to', 'csv', '--outdir', tmp, str(ruta)],
                       capture_output=True, timeout=180)
        return any(pathlib.Path(tmp).glob('*.csv'))


for tipo, extras in EXTRAS.items():
    encabezados = BASE + extras
    xlsx = carpeta / f'plantilla-{tipo}.xlsx'
    if not xlsx.exists():
        falla(f'{xlsx.name}: no existe')
        continue
    libro = openpyxl.load_workbook(xlsx)
    if libro.sheetnames != HOJAS:
        falla(f'{xlsx.name}: hojas {libro.sheetnames}, se esperaba {HOJAS}')
        continue
    puntos = libro['PUNTOS']
    fila1 = [c.value for c in puntos[1]][:len(encabezados)]
    if fila1 != encabezados:
        falla(f'{xlsx.name}: encabezados de PUNTOS {fila1}')
    datos = [f for f in puntos.iter_rows(min_row=2, values_only=True) if any(v not in (None, '') for v in f)]
    if datos:
        falla(f'{xlsx.name}: PUNTOS debe venir sin filas de datos ({len(datos)} filas)')
    if puntos.freeze_panes != 'A2':
        falla(f'{xlsx.name}: PUNTOS debe inmovilizar la fila de encabezados (freeze_panes A2)')

    ejemplo = libro['EJEMPLO']
    if [c.value for c in ejemplo[1]][:len(encabezados)] != encabezados:
        falla(f'{xlsx.name}: encabezados de EJEMPLO')
    filas = list(ejemplo.iter_rows(min_row=2, values_only=True))
    if len(filas) < 4:
        falla(f'{xlsx.name}: EJEMPLO con menos de 4 puntos')
    for i, fila in enumerate(filas, start=2):
        for j, nombre in enumerate(encabezados):
            if nombre in NUMERICAS and not isinstance(fila[j], (int, float)):
                falla(f'{xlsx.name}: EJEMPLO fila {i}, {nombre} no es una celda numérica ({fila[j]!r})')

    instrucciones = libro['INSTRUCCIONES']
    texto = '\n'.join(str(v) for f in instrucciones.iter_rows(values_only=True) for v in f if v is not None)
    for nombre in encabezados:
        if nombre not in texto:
            falla(f'{xlsx.name}: INSTRUCCIONES no explica la columna {nombre}')

    validaciones = {str(v.formula1) for v in puntos.data_validations.dataValidation}
    if 'VÍA (P/V)' in encabezados and not any('P' in v and 'V' in v for v in validaciones):
        falla(f'{xlsx.name}: falta la lista desplegable P/V en VÍA')
    if 'MATERIAL' in encabezados and not any('PVC' in v for v in validaciones):
        falla(f'{xlsx.name}: falta la lista desplegable de MATERIAL')

    if not abre_en_libreoffice(xlsx):
        falla(f'{xlsx.name}: LibreOffice no pudo abrirlo')

    csvp = carpeta / f'plantilla-{tipo}.csv'
    if not csvp.exists():
        falla(f'{csvp.name}: no existe')
        continue
    crudo = csvp.read_bytes()
    if not crudo.startswith(b'\xef\xbb\xbf'):
        falla(f'{csvp.name}: debe empezar con BOM UTF-8 para que Excel lea las tildes')
    lineas = list(csv.reader(io.StringIO(crudo.decode('utf-8-sig')), delimiter=';'))
    if not lineas or lineas[0] != encabezados:
        falla(f'{csvp.name}: encabezados {lineas[:1]}')
    print('OK' if not any(xlsx.name in f or csvp.name in f for f in fallas) else 'REVISAR', tipo)

print(f'{len(fallas)} fallas')
sys.exit(1 if fallas else 0)
