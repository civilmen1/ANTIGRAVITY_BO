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
    # 085: símbolos (PID-EQUIPO, PID-VALVULA) sin superponerse entre sí, y rótulos
    # de PID-TEXTO sin superponerse entre sí (cajas en coordenadas del modelo).
    from ezdxf import bbox as _bbox
    def _cajas(capa, tipos):
        out = []
        for e in doc.modelspace().query(tipos):
            if e.dxf.layer != capa:
                continue
            b = _bbox.extents([e])
            if b.has_data:
                out.append(((b.extmin.x, b.extmin.y, b.extmax.x, b.extmax.y), e))
        return out
    def _cruzan(a, b, tol):
        return a[0] < b[2] - tol and b[0] < a[2] - tol and a[1] < b[3] - tol and b[1] < a[3] - tol
    simbolos = _cajas('PID-EQUIPO', 'LWPOLYLINE POLYLINE INSERT CIRCLE') + _cajas('PID-VALVULA', 'LWPOLYLINE POLYLINE INSERT CIRCLE')
    for i in range(len(simbolos)):
        for j in range(i + 1, len(simbolos)):
            if _cruzan(simbolos[i][0], simbolos[j][0], 0.05):
                falla(f'{ruta.name}: símbolos superpuestos en {simbolos[i][0]} y {simbolos[j][0]}')
                break
    # El código de lámina cabe en su casilla del cajetín (como «AS-01»): máx. 8 caracteres.
    for lay in [l for l in doc.layouts if l.name != 'Model']:
        for ins in lay.query('INSERT'):
            for a in ins.attribs:
                if a.dxf.tag == 'LAMINA' and len(a.dxf.text) > 8:
                    falla(f'{ruta.name}: código de lámina «{a.dxf.text}» no cabe en el cajetín (máx. 8)')
    # Ninguna línea de proceso atraviesa el interior de un símbolo (puede llegar a su borde).
    cruces = 0
    for e in doc.modelspace().query('LWPOLYLINE'):
        if e.dxf.layer != 'PID-LINEA':
            continue
        pts = [(x, y) for x, y, *_ in e.get_points()]
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
            for k in range(1, 40):
                t = k / 40
                x, y = x1 + t * (x2 - x1), y1 + t * (y2 - y1)
                for caja, _ in simbolos:
                    if caja[0] + 0.3 < x < caja[2] - 0.3 and caja[1] + 0.3 < y < caja[3] - 0.3:
                        cruces += 1
                        break
    if cruces:
        falla(f'{ruta.name}: líneas de proceso que atraviesan símbolos ({cruces} muestras)')
    rot = []
    for e in doc.modelspace().query('TEXT'):
        if e.dxf.layer != 'PID-TEXTO':
            continue
        h = e.dxf.height
        ancho = 0.6 * h * len(e.dxf.text)
        x, y = e.dxf.insert.x, e.dxf.insert.y
        if e.dxf.halign in (1, 4):
            x -= ancho / 2
        elif e.dxf.halign == 2:
            x -= ancho
        rot.append(((x, y, x + ancho, y + h), e.dxf.text))
    chicos = [e.dxf.text for e in doc.modelspace().query('TEXT')
              if e.dxf.layer == 'PID-TEXTO' and e.dxf.height < 2.5 - 1e-6]
    if chicos:
        falla(f'{ruta.name}: {len(chicos)} rótulos de menos de 2,5 mm en la lámina (p. ej. «{chicos[0]}»)')
    for i in range(len(rot)):
        for j in range(i + 1, len(rot)):
            if _cruzan(rot[i][0], rot[j][0], 0.0):
                falla(f'{ruta.name}: rótulos superpuestos «{rot[i][1]}» y «{rot[j][1]}»')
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
            elif partes and partes[0] == 'BRANCH1-POINT':
                actual['br'] = tuple(float(v) for v in partes[1:4])
    tubos = [c for c in comps if c['tipo'] == 'PIPE']
    if len(tubos) < p3d[f'{red}_tubos']:
        falla(f'{ruta.name}: {len(tubos)} PIPE y la app tiene {p3d[f"{red}_tubos"]} tramos')
    for c in comps:
        if c['tipo'] in ('PIPE', 'ELBOW', 'VALVE', 'TEE') and len(c['ep']) < 2:
            falla(f'{ruta.name}: {c["tipo"]} con menos de 2 END-POINT')
            break
    # 085: ninguna pieza de longitud cero. Tubos, válvulas y bridas: extremos a >= 1 mm.
    # Codos y tees: cada puerto (END-POINT y BRANCH1-POINT) a >= 1 mm del CENTRE-POINT.
    for c in comps:
        ep = [p[:3] for p in c['ep']]
        if c['tipo'] in ('PIPE', 'VALVE', 'FLANGE', 'REDUCER-CONCENTRIC') and len(ep) >= 2 \
                and math.dist(ep[0], ep[1]) < 1.0:
            falla(f'{ruta.name}: {c["tipo"]} de longitud cero en {ep[0]}')
            break
        if c['tipo'] in ('ELBOW', 'TEE'):
            puertos = ep + ([c['br']] if c.get('br') else [])
            if c['cp'] is None or (c['tipo'] == 'TEE' and not c.get('br')):
                falla(f'{ruta.name}: {c["tipo"]} sin CENTRE-POINT o sin BRANCH1-POINT')
                break
            if any(math.dist(x, c['cp']) < 1.0 for x in puertos):
                falla(f'{ruta.name}: {c["tipo"]} con un puerto en su CENTRE-POINT (longitud cero) en {c["cp"]}')
                break
    # Un tubo no puede terminar en el centro de un codo o tee: debe llegar a su puerto.
    centros = [c['cp'] for c in comps if c['tipo'] in ('ELBOW', 'TEE') and c['cp']]
    for c in tubos:
        if any(math.dist(p[:3], x) < 1.0 for p in c['ep'] for x in centros):
            falla(f'{ruta.name}: PIPE que termina en el centro de un accesorio')
            break
    maximo = max((abs(v) for c in comps for p in c['ep'] for v in p[:3]), default=0)
    if maximo > 1e8:
        falla(f'{ruta.name}: coordenadas de {maximo:.0f} mm: usa el origen local')
    # Recuperación UTM: cada punto de la tabla debe coincidir con algún END-POINT (< 1 mm)
    extremos = [p[:3] for c in comps for p in c['ep']] + [c['br'] for c in comps if c.get('br')]
    vertices = extremos + [c['cp'] for c in comps if c['cp']]
    for pid, (e, n, z) in p3d[f'{red}_puntos'].items():
        objetivo = ((e - E0) * 1000, (n - N0) * 1000, z * 1000)
        if not any(math.dist(objetivo, x) < 1.0 for x in vertices):
            falla(f'{ruta.name}: el punto {pid} (E {e}, N {n}, eje {z}) no coincide con ningún END-POINT ni CENTRE-POINT')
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
