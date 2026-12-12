#!/usr/bin/env python3
"""Valida las exportaciones para AutoCAD Plant 3D (tarea 084).

Lee tools/salida/exportaciones/ (generado por `node tools/exportaciones_agua.js`):
sistema-pid.dxf, sistema-listas-pid.xlsx, aduccion.pcf, red.pcf y la sección
"plant3d" de resumen.json. No depende del código de la app.
"""
import json
import math
import pathlib
import re
import sys

import ezdxf
import openpyxl

carpeta = pathlib.Path(__file__).resolve().parent / 'salida' / 'exportaciones'
fallas = []


def falla(mensaje):
    fallas.append(mensaje)
    print('FALLA', mensaje)


resumen = json.loads((carpeta / 'resumen.json').read_text(encoding='utf-8'))
p3d = resumen.get('plant3d')
if not p3d:
    falla('resumen.json sin sección plant3d')
    print(f'{len(fallas)} fallas')
    sys.exit(1)

# ---------- Listas para el Data Manager ----------
ENC = {
    'Lines': ['Tag', 'Service', 'Size (mm)', 'Spec', 'Material', 'From', 'To', 'Length (m)',
              'Design Flow (L/s)', 'Max Static Pressure (m)', 'Velocity (m/s)'],
    'Equipment': ['Tag', 'Type', 'Description', 'Elevation (m)', 'Easting', 'Northing', 'Capacity'],
    'Valves': ['Tag', 'Type', 'Size (mm)', 'Line Tag', 'Station (m)', 'Elevation (m)'],
}
tags = {}
ruta = carpeta / 'sistema-listas-pid.xlsx'
if not ruta.exists():
    falla(f'{ruta.name}: no existe')
else:
    libro = openpyxl.load_workbook(ruta)
    if 'Instrucciones' not in libro.sheetnames:
        falla(f'{ruta.name}: falta la hoja Instrucciones')
    for hoja, encab in ENC.items():
        if hoja not in libro.sheetnames:
            falla(f'{ruta.name}: falta la hoja {hoja}')
            continue
        filas = list(libro[hoja].iter_rows(values_only=True))
        if not filas or list(filas[0][:len(encab)]) != encab:
            falla(f'{ruta.name}: encabezados de {hoja} {filas[:1]}')
            continue
        tags[hoja] = [dict(zip(encab, f)) for f in filas[1:] if f[0] not in (None, '')]
    todos = [t['Tag'] for lista in tags.values() for t in lista]
    if len(todos) != len(set(todos)):
        falla(f'{ruta.name}: Tags repetidos')
    valv = tags.get('Valves', [])
    cuenta = {k: sum(1 for v in valv if str(v['Tag']).startswith(k)) for k in ('VA-', 'VP-')}
    if cuenta['VA-'] != p3d['valvulasAire']:
        falla(f'{ruta.name}: {cuenta["VA-"]} válvulas de aire y la app {p3d["valvulasAire"]}')
    if cuenta['VP-'] != p3d['purgas']:
        falla(f'{ruta.name}: {cuenta["VP-"]} purgas y la app {p3d["purgas"]}')
    crp = sum(1 for e in tags.get('Equipment', []) if str(e['Tag']).startswith('CRP-'))
    if crp != p3d['crp']:
        falla(f'{ruta.name}: {crp} cámaras rompe presión y la app {p3d["crp"]}')
    lineas = {t['Tag'] for t in tags.get('Lines', [])}
    for v in valv:
        if v['Line Tag'] not in lineas:
            falla(f'{ruta.name}: válvula {v["Tag"]} en línea inexistente {v["Line Tag"]}')
    for t in tags.get('Lines', []):
        if not re.fullmatch(r'[A-Z]{2,3}-\d+-[A-Z0-9]+-\d{3}', str(t['Tag'])):
            falla(f'{ruta.name}: Tag de línea {t["Tag"]} fuera del formato <servicio>-<DN>-<material>-<n°>')
    print('revisado', ruta.name)

# ---------- P&ID esquemático ----------
ruta = carpeta / 'sistema-pid.dxf'
if not ruta.exists():
    falla(f'{ruta.name}: no existe')
else:
    doc = ezdxf.readfile(ruta)
    if doc.audit().has_errors:
        falla(f'{ruta.name}: audit con errores')
    if doc.dxfversion < 'AC1024':
        falla(f'{ruta.name}: versión {doc.dxfversion}; se pide R2010')
    capas = {c.dxf.name for c in doc.layers}
    for capa in ('PID-LINEA', 'PID-EQUIPO', 'PID-VALVULA', 'PID-TEXTO'):
        if capa not in capas:
            falla(f'{ruta.name}: falta la capa {capa}')
    textos = []
    for espacio in [doc.modelspace()] + [l for l in doc.layouts if l.name != 'Model']:
        for e in espacio.query('TEXT MTEXT'):
            textos.append(e.plain_text() if e.dxftype() == 'MTEXT' else e.dxf.text)
        for ins in espacio.query('INSERT'):
            textos.extend(a.dxf.text for a in ins.attribs)
            for e in ins.virtual_entities():
                if e.dxftype() in ('TEXT', 'MTEXT'):
                    textos.append(e.plain_text() if e.dxftype() == 'MTEXT' else e.dxf.text)
    todo = '\n'.join(textos)
    if 'preliminar' in todo.lower():
        falla(f'{ruta.name}: contiene la palabra «preliminar»')
    for tag in [t['Tag'] for lista in tags.values() for t in lista]:
        if str(tag) not in todo:
            falla(f'{ruta.name}: falta el rótulo {tag}')
    print('revisado', ruta.name)

# ---------- PCF ----------
CABECERA = ['ISOGEN-FILES', 'UNITS-BORE MM', 'UNITS-CO-ORDS MM', 'UNITS-WEIGHT KGS',
            'UNITS-BOLT-DIA MM', 'UNITS-BOLT-LENGTH MM']
E0, N0 = p3d['origen']
for red in ('aduccion', 'red'):
    ruta = carpeta / f'{red}.pcf'
    if not ruta.exists():
        falla(f'{ruta.name}: no existe')
        continue
    lineas = ruta.read_text(encoding='utf-8').splitlines()
    claves = [l.strip() for l in lineas if l and not l.startswith(' ')]
    for c in CABECERA:
        if not any(l.startswith(c) for l in claves[:12]):
            falla(f'{ruta.name}: falta {c} en la cabecera')
    if not any(l.startswith('PIPELINE-REFERENCE') for l in claves):
        falla(f'{ruta.name}: sin PIPELINE-REFERENCE')
    # Componentes y sus END-POINT
    comps, actual = [], None
    for l in lineas:
        if l and not l.startswith(' '):
            actual = {'tipo': l.split()[0], 'ep': [], 'cp': None}
            comps.append(actual)
        elif actual is not None:
            partes = l.split()
            if partes and partes[0] == 'END-POINT':
                try:
                    actual['ep'].append(tuple(float(v) for v in partes[1:5]))
                except ValueError:
                    falla(f'{ruta.name}: END-POINT mal formado: {l.strip()}')
            elif partes and partes[0] == 'CENTRE-POINT':
                actual['cp'] = tuple(float(v) for v in partes[1:4])
    tubos = [c for c in comps if c['tipo'] == 'PIPE']
    if len(tubos) < p3d[f'{red}_tubos']:
        falla(f'{ruta.name}: {len(tubos)} PIPE y la app tiene {p3d[f"{red}_tubos"]} tramos')
    for c in comps:
        if c['tipo'] in ('PIPE', 'ELBOW', 'VALVE', 'TEE') and len(c['ep']) < 2:
            falla(f'{ruta.name}: {c["tipo"]} con menos de 2 END-POINT')
            break
    maximo = max((abs(v) for c in comps for p in c['ep'] for v in p[:3]), default=0)
    if maximo > 1e8:
        falla(f'{ruta.name}: coordenadas de {maximo:.0f} mm: usa el origen local')
    # Recuperación UTM: cada punto de la tabla debe coincidir con algún END-POINT (< 1 mm)
    extremos = [p[:3] for c in comps for p in c['ep']]
    for pid, (e, n, z) in p3d[f'{red}_puntos'].items():
        objetivo = ((e - E0) * 1000, (n - N0) * 1000, z * 1000)
        if not any(math.dist(objetivo, x) < 1.0 for x in extremos):
            falla(f'{ruta.name}: el punto {pid} (E {e}, N {n}, eje {z}) no coincide con ningún END-POINT')
            break
    # Encadenamiento: todo extremo de PIPE toca otro componente o es un extremo libre de la red
    conteo = {}
    for x in extremos:
        clave = tuple(round(v) for v in x)
        conteo[clave] = conteo.get(clave, 0) + 1
    sueltos = sum(1 for v in conteo.values() if v == 1)
    if sueltos > p3d[f'{red}_extremos_libres']:
        falla(f'{ruta.name}: {sueltos} extremos sin conectar; la red tiene {p3d[f"{red}_extremos_libres"]} extremos libres')
    print('revisado', ruta.name)

print(f'{len(fallas)} fallas')
sys.exit(1 if fallas else 0)
