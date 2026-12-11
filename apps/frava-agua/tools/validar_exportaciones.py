#!/usr/bin/env python3
"""Valida las exportaciones a SewerCAD/StormCAD, WaterCAD y Civil 3D (tarea 082).

Lee tools/salida/exportaciones/, que genera `node tools/exportaciones_agua.js`, junto con
resumen.json (resultados de la app para comparar). No depende del código de la app.
"""
import csv
import json
import math
import pathlib
import sys
import xml.etree.ElementTree as ET

import ezdxf
import openpyxl

carpeta = pathlib.Path(__file__).resolve().parent / 'salida' / 'exportaciones'
fallas = []


def falla(mensaje):
    fallas.append(mensaje)
    print('FALLA', mensaje)


def hoja(libro, nombre, encabezados):
    if nombre not in libro.sheetnames:
        falla(f'falta la hoja {nombre} ({libro.sheetnames})')
        return []
    filas = list(libro[nombre].iter_rows(values_only=True))
    if not filas or list(filas[0][:len(encabezados)]) != encabezados:
        falla(f'hoja {nombre}: encabezados {filas[0] if filas else None}, se esperaba {encabezados}')
        return []
    return [dict(zip(encabezados, f)) for f in filas[1:] if any(v not in (None, '') for v in f)]


def numero(v):
    return isinstance(v, (int, float)) and math.isfinite(v)


resumen = json.loads((carpeta / 'resumen.json').read_text(encoding='utf-8'))

# ---------- SewerCAD (sanitario) y StormCAD/SewerCAD (pluvial) ----------
for red in ('sanitario', 'pluvial'):
    ruta = carpeta / f'{red}-sewercad.xlsx'
    if not ruta.exists():
        falla(f'{ruta.name}: no existe')
        continue
    libro = openpyxl.load_workbook(ruta)
    camaras = hoja(libro, 'Manholes', ['Label', 'X', 'Y', 'Ground Elevation', 'Rim Elevation', 'Invert Elevation'])
    salidas = hoja(libro, 'Outfalls', ['Label', 'X', 'Y', 'Ground Elevation', 'Invert Elevation'])
    tubos = hoja(libro, 'Conduits', ['Label', 'Start Node', 'Stop Node', 'Length', 'Diameter', 'Manning n',
                                     'Start Invert Elevation', 'Stop Invert Elevation'])
    if red == 'sanitario':
        cargas = hoja(libro, 'Sanitary Loads', ['Label', 'Load Type', 'Base Flow'])
    else:
        cargas = hoja(libro, 'Catchments', ['Label', 'Outflow Node', 'Area', 'Runoff Coefficient'])
    if 'Parametros' not in libro.sheetnames:
        falla(f'{ruta.name}: falta la hoja Parametros')
    esperado = resumen[red]
    nodos = {c['Label']: c for c in camaras + salidas}
    if len(salidas) != 1:
        falla(f'{ruta.name}: debe haber exactamente 1 Outfall ({len(salidas)})')
    if len(nodos) != esperado['camaras'] or len(nodos) != len(camaras) + len(salidas):
        falla(f'{ruta.name}: {len(nodos)} nodos, la app tiene {esperado["camaras"]} (o hay labels repetidos)')
    if len(tubos) != esperado['tramos'] or len({t['Label'] for t in tubos}) != len(tubos):
        falla(f'{ruta.name}: {len(tubos)} conduits, la app tiene {esperado["tramos"]} (o hay labels repetidos)')
    for n in nodos.values():
        if ' ' in str(n['Label']):
            falla(f'{ruta.name}: label con espacio ({n["Label"]})')
        if not all(numero(n[k]) for k in ('X', 'Y', 'Ground Elevation', 'Invert Elevation')):
            falla(f'{ruta.name}: nodo {n["Label"]} con valores no numéricos')
        elif n['Invert Elevation'] >= n['Ground Elevation']:
            falla(f'{ruta.name}: nodo {n["Label"]} con fondo sobre el terreno')
    for t in tubos:
        a, b = nodos.get(t['Start Node']), nodos.get(t['Stop Node'])
        if not a or not b:
            falla(f'{ruta.name}: conduit {t["Label"]} con nodo inexistente')
            continue
        if not all(numero(t[k]) for k in ('Length', 'Diameter', 'Manning n', 'Start Invert Elevation', 'Stop Invert Elevation')):
            falla(f'{ruta.name}: conduit {t["Label"]} con valores no numéricos')
            continue
        if t['Start Invert Elevation'] <= t['Stop Invert Elevation']:
            falla(f'{ruta.name}: conduit {t["Label"]} sin pendiente hacia aguas abajo')
        if t['Start Invert Elevation'] < a['Invert Elevation'] - 1e-6 or t['Stop Invert Elevation'] < b['Invert Elevation'] - 1e-6:
            falla(f'{ruta.name}: conduit {t["Label"]} con solera fuera de sus cámaras')
        L = math.hypot(a['X'] - b['X'], a['Y'] - b['Y'])
        if abs(L - t['Length']) > 0.02:
            falla(f'{ruta.name}: conduit {t["Label"]} Length {t["Length"]} y distancia {L:.2f}')
        if t['Diameter'] < 50 or t['Diameter'] > 3000:
            falla(f'{ruta.name}: conduit {t["Label"]} Diameter {t["Diameter"]}: debe ir en mm')
    if red == 'sanitario':
        total = sum(c['Base Flow'] for c in cargas if numero(c['Base Flow']))
        if abs(total - esperado['Qsalida']) > 1e-3 * max(1, esperado['Qsalida']):
            falla(f'{ruta.name}: suma de Base Flow {total:.4f} L/s y caudal de salida de la app {esperado["Qsalida"]:.4f}')
        if any(c['Label'] not in nodos for c in cargas):
            falla(f'{ruta.name}: carga en nodo inexistente')
    else:
        area = sum(c['Area'] for c in cargas if numero(c['Area']))
        if abs(area - esperado['area_ha']) > 1e-6:
            falla(f'{ruta.name}: área total {area} ha y la app {esperado["area_ha"]}')
        if any(c['Outflow Node'] not in nodos for c in cargas):
            falla(f'{ruta.name}: catchment con nodo inexistente')
    print('revisado', ruta.name)

# ---------- WaterCAD (red y aducción) ----------
for red in ('red', 'aduccion'):
    ruta = carpeta / f'{red}-watercad.xlsx'
    if not ruta.exists():
        falla(f'{ruta.name}: no existe')
        continue
    libro = openpyxl.load_workbook(ruta)
    uniones = hoja(libro, 'Junctions', ['Label', 'X', 'Y', 'Elevation', 'Demand'])
    reservorios = hoja(libro, 'Reservoirs', ['Label', 'X', 'Y', 'Elevation'])
    tubos = hoja(libro, 'Pipes', ['Label', 'Start Node', 'Stop Node', 'Length', 'Diameter', 'Material', 'Hazen-Williams C'])
    nodos = {n['Label']: n for n in uniones + reservorios}
    if 'Parametros' not in libro.sheetnames:
        falla(f'{ruta.name}: falta la hoja Parametros')
    if not reservorios:
        falla(f'{ruta.name}: sin reservorio')
    demanda = sum(n['Demand'] for n in uniones if numero(n['Demand']))
    if abs(demanda - resumen[red]['demanda']) > 1e-3 * max(1, resumen[red]['demanda']):
        falla(f'{ruta.name}: demanda total {demanda:.4f} L/s y la app {resumen[red]["demanda"]:.4f}')
    for t in tubos:
        if t['Start Node'] not in nodos or t['Stop Node'] not in nodos:
            falla(f'{ruta.name}: pipe {t["Label"]} con nodo inexistente')
        if not numero(t['Diameter']) or t['Diameter'] < 10 or t['Diameter'] > 3000:
            falla(f'{ruta.name}: pipe {t["Label"]} Diameter {t["Diameter"]}: debe ir en mm')
    print('revisado', ruta.name)

# ---------- EPANET de la aducción: presiones contra la app ----------
inp = carpeta / 'aduccion.inp'
if not inp.exists():
    falla('aduccion.inp: no existe')
else:
    try:
        import wntr
    except ImportError:
        wntr = None
        print('AVISO wntr no está instalado: se omite la simulación de aduccion.inp')
    if wntr:
        red = wntr.network.WaterNetworkModel(str(inp))
        res = wntr.sim.EpanetSimulator(red).run_sim()
        presion = res.node['pressure'].iloc[0]
        for nudo, esperado in resumen['aduccion']['presiones'].items():
            if nudo not in presion:
                falla(f'aduccion.inp: falta el nudo {nudo}')
            elif abs(presion[nudo] - esperado) > 0.10:
                falla(f'aduccion.inp: presión en {nudo} {presion[nudo]:.3f} m y la app {esperado:.3f} m')
        print('simulado aduccion.inp')

# ---------- Civil 3D: LandXML de redes por gravedad ----------
NS = '{http://www.landxml.org/schema/LandXML-1.2}'
for red in ('sanitario', 'pluvial'):
    ruta = carpeta / f'{red}-civil3d.xml'
    if not ruta.exists():
        falla(f'{ruta.name}: no existe')
        continue
    raiz = ET.parse(ruta).getroot()
    if raiz.tag != NS + 'LandXML' or raiz.get('version') != '1.2':
        falla(f'{ruta.name}: raíz {raiz.tag} versión {raiz.get("version")}')
    metrico = raiz.find(f'{NS}Units/{NS}Metric')
    if metrico is None or metrico.get('linearUnit') != 'meter' or metrico.get('diameterUnit') != 'millimeter':
        falla(f'{ruta.name}: Units/Metric con linearUnit meter y diameterUnit millimeter')
    redes = raiz.findall(f'{NS}PipeNetworks/{NS}PipeNetwork')
    if len(redes) != 1:
        falla(f'{ruta.name}: {len(redes)} PipeNetwork')
        continue
    pn = redes[0]
    estructuras = {s.get('name'): s for s in pn.findall(f'{NS}Structs/{NS}Struct')}
    tubos = pn.findall(f'{NS}Pipes/{NS}Pipe')
    if len(estructuras) != resumen[red]['camaras'] or len(tubos) != resumen[red]['tramos']:
        falla(f'{ruta.name}: {len(estructuras)} Struct y {len(tubos)} Pipe; la app {resumen[red]["camaras"]} y {resumen[red]["tramos"]}')
    for s in estructuras.values():
        centro = s.find(f'{NS}Center')
        try:
            n, e = map(float, centro.text.split())
            rim, sump = float(s.get('elevRim')), float(s.get('elevSump'))
        except Exception:
            falla(f'{ruta.name}: Struct {s.get("name")} sin Center «norte este», elevRim o elevSump')
            continue
        if not (7e6 < n < 1e7 and 1e5 < e < 1e6):
            falla(f'{ruta.name}: Struct {s.get("name")} Center debe ser «Norte Este» en UTM ({centro.text})')
        if sump >= rim:
            falla(f'{ruta.name}: Struct {s.get("name")} elevSump ≥ elevRim')
    for p in tubos:
        a, b = estructuras.get(p.get('refStart')), estructuras.get(p.get('refEnd'))
        circ = p.find(f'{NS}CircPipe')
        if a is None or b is None or circ is None:
            falla(f'{ruta.name}: Pipe {p.get("name")} sin refStart/refEnd válidos o sin CircPipe')
            continue
        inv = {(i.get('refPipe'), i.get('flowDir')): float(i.get('elev'))
               for s in (a, b) for i in s.findall(f'{NS}Invert')}
        sale, entra = inv.get((p.get('name'), 'out')), inv.get((p.get('name'), 'in'))
        if sale is None or entra is None or sale <= entra:
            falla(f'{ruta.name}: Pipe {p.get("name")} sin Invert out/in o sin pendiente')
        if not 50 <= float(circ.get('diameter')) <= 3000:
            falla(f'{ruta.name}: Pipe {p.get("name")} diameter en mm')
    print('revisado', ruta.name)

# ---------- Civil 3D: puntos PNEZD ----------
for red in ('red', 'aduccion', 'sanitario', 'pluvial'):
    ruta = carpeta / f'{red}-puntos.csv'
    if not ruta.exists():
        falla(f'{ruta.name}: no existe')
        continue
    filas = list(csv.reader(ruta.read_text(encoding='utf-8').splitlines()))
    if any(len(f) != 5 for f in filas) or len(filas) != resumen[red]['puntos']:
        falla(f'{ruta.name}: deben ser {resumen[red]["puntos"]} filas P,N,E,Z,D sin encabezado ({len(filas)})')
        continue
    for f in filas:
        try:
            n, e, z = float(f[1]), float(f[2]), float(f[3])
        except ValueError:
            falla(f'{ruta.name}: fila {f} con N, E o Z no numérico (punto decimal, sin miles)')
            break
        if not (7e6 < n < 1e7 and 1e5 < e < 1e6):
            falla(f'{ruta.name}: fila {f}: orden P,N,E,Z,D con UTM')
            break
    print('revisado', ruta.name)

# ---------- Civil 3D: polilíneas 3D de redes a presión ----------
for red in ('red', 'aduccion'):
    ruta = carpeta / f'{red}-tuberias3d.dxf'
    if not ruta.exists():
        falla(f'{ruta.name}: no existe')
        continue
    doc = ezdxf.readfile(ruta)
    auditoria = doc.audit()
    if auditoria.has_errors:
        falla(f'{ruta.name}: audit con errores')
    if doc.dxfversion < 'AC1015':
        falla(f'{ruta.name}: versión {doc.dxfversion}; usa R2000 o superior')
    polis = [p for p in doc.modelspace().query('POLYLINE') if p.is_3d_polyline]
    if len(polis) != resumen[red]['tramos']:
        falla(f'{ruta.name}: {len(polis)} polilíneas 3D y la app {resumen[red]["tramos"]} tramos')
    for p in polis:
        pts = [v.dxf.location for v in p.vertices]
        if not all(7e6 < y < 1e7 and 1e5 < x < 1e6 for x, y, _ in pts):
            falla(f'{ruta.name}: polilínea en capa {p.dxf.layer} fuera de UTM')
            break
        if not p.dxf.layer.startswith('TUB-'):
            falla(f'{ruta.name}: capa {p.dxf.layer}: usa TUB-<diámetro mm>')
            break
    print('revisado', ruta.name)

print(f'{len(fallas)} fallas')
sys.exit(1 if fallas else 0)
