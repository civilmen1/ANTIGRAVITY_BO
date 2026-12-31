#!/usr/bin/env python3
"""Validador independiente de las láminas DXF y de la exportación a Civil 3D de FRAVA Vial (tarea 092).
Lo escribe Claude; Codex no lo modifica.

Comprueba, sin importar el código de la app:
  - cada lámina A3: auditoría de ezdxf, versión R2010, cajetín CAJETIN_FRAVA, escalas normalizadas, ventanas,
    texto ≥ 2.0 mm en papel, capas con grosores ISO 128 y textos sin solaparse (codex/ESTANDAR-ENTREGABLES.md);
  - la geometría del corte del cajón contra los datos (Bc, Hc, celdas S × H), la armadura dentro del hormigón con su
    recubrimiento y los rótulos Ø/c de cada cara contra validar_estructura.py;
  - el perfil longitudinal (L, S, cotas y HW contra validar_hidraulica.py);
  - la sección de la cuneta (h, z1, z2 y tirante contra validar_hidraulica.py);
  - el LandXML 1.2 contra el esquema oficial (tools/esquemas/LandXML-1.2.xsd) y su contenido georreferenciado;
  - el DXF georreferenciado en 3D para Civil 3D (ejes de celdas y huella del cajón en coordenadas reales).

Contrato con la app: `node tools/planos_vial.js entrada.json carpeta` (lo escribe Codex).
  - Entrada: lista de casos (ver casos() abajo).
  - Por cada cajón escribe <id>-seccion.dxf, <id>-perfil.dxf, <id>-civil3d.dxf y <id>.xml;
    por cada cuneta, <id>-seccion.dxf.
Uso: python3 tools/validar_planos_vial.py   (desde apps/frava-vial) → termina con «N fallas».
"""
from itertools import combinations
import json
import math
import os
import subprocess
import sys
import tempfile

import ezdxf
from ezdxf import bbox
from ezdxf.math import BoundingBox
from lxml import etree

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_estructura as est  # noqa: E402
import validar_hidraulica as hid  # noqa: E402

sys.path.insert(0, os.path.join(AQUI, '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402

ESCALAS = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500, 750, 1000, 1250, 2000, 2500, 5000, 10000, 20000]
GROSORES_ISO = {13, 18, 35, 70}       # centésimas de mm (ISO 128: 0.13 / 0.18 / 0.35 / 0.70)
CAPAS_PEDIDAS = {'S-CONC': 70, 'S-CONC-RBAR': 35, 'C-STRM-INVT': 35, 'C-ROAD-DTCH': 70}
TEXTO_MIN = 2.0                       # mm en papel
TOL = 0.001                           # m
NS = '{http://www.landxml.org/schema/LandXML-1.2}'

fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def casos():
    hidra = {'Q': 6.0, 'TW': 0.60, 'S': 0.02, 'L': 14.0, 'cotaEntrada': 250.00, 'n': 0.012, 'entrada': '8-1'}
    return [
        {'id': 'cajon-1x1.5', 'tipo': 'cajon', 'proyecto': 'Tramo de prueba', 'georef':
            {'este': 456789.123, 'norte': 8123456.789, 'azimut': 60.0},
         'hidraulica': {**hidra, 'B': 1.50, 'D': 1.50},
         'estructura': {'luz': 1.50, 'altura': 1.50, 'espesorLosaSuperior': 0.25, 'espesorLosaInferior': 0.25,
                        'espesorMuro': 0.25, 'relleno': 2.50, 'gammaSuelo': 21.6, 'phiSuelo': 29.0,
                        'fc': 21.0, 'fy': 420.0}},
        {'id': 'cajon-3x2x1.5', 'tipo': 'cajon', 'proyecto': 'Tramo de prueba', 'georef':
            {'este': 500000.0, 'norte': 8000000.0, 'azimut': 215.5},
         'hidraulica': {**hidra, 'Q': 18.0, 'B': 2.00, 'D': 1.50, 'nCeldas': 3, 'L': 22.5, 'S': 0.005,
                        'cotaEntrada': 1234.56},
         'estructura': {'celdas': 3, 'luz': 2.00, 'altura': 1.50, 'espesorLosaSuperior': 0.25,
                        'espesorLosaInferior': 0.30, 'espesorMuro': 0.25, 'relleno': 0.40}},
        {'id': 'cuneta-hec22', 'tipo': 'cuneta', 'proyecto': 'Tramo de prueba',
         'datos': {'Q': 0.050, 'z1': 4.0, 'z2': 25.0, 'SL': 0.01, 'n': 0.016, 'h': 0.30}},
        {'id': 'cuneta-racional', 'tipo': 'cuneta', 'proyecto': 'Tramo de prueba',
         'datos': {'C': 0.8, 'i': 90, 'anchoTributario': 10, 'longitud': 200, 'z1': 3.0, 'z2': 1.5,
                   'SL': 0.02, 'n': 0.016, 'h': 0.30}},
    ]


# ---------------------------------------------------------------- lámina A3 (común)
def textos_modelo(doc):
    return [e for e in doc.modelspace() if e.dxftype() in ('TEXT', 'MTEXT')]


def contenido(e):
    return e.dxf.text if e.dxftype() == 'TEXT' else e.plain_text()


def revisar_lamina(ruta, nombre, version='FRAVA Vial v', capas=None, indicadas=False):
    """Comprobaciones de presentación. Devuelve (doc, escala, ventanas) o None.

    Otras apps la reutilizan con su `version` y sus `capas`. Con `indicadas`, el cajetín dice «Indicadas» y cada
    ventana lleva dentro un rótulo «Escala 1:N» con su escala normalizada (o «Sin escala»)."""
    capas = CAPAS_PEDIDAS if capas is None else capas
    try:
        doc = ezdxf.readfile(ruta)
    except Exception as exc:  # noqa: BLE001
        falla(f'{nombre}: no se puede leer ({exc})')
        return None
    aud = doc.audit()
    if aud.has_errors:
        falla(f'{nombre}: la auditoría de ezdxf da errores {[(e.code, e.message) for e in aud.errors][:3]}')
    if doc.dxfversion < 'AC1024':
        falla(f'{nombre}: versión {doc.dxfversion}; se pide R2010 (AC1024) o superior')
    if doc.header.get('$INSUNITS') != 6:
        falla(f'{nombre}: el espacio modelo debe estar en metros ($INSUNITS = 6)')
    layout = doc.active_layout()
    if not layout.is_any_paperspace:
        falla(f'{nombre}: la lámina debe estar en un layout de papel')
        return None
    w, h = layout.dxf.paper_width, layout.dxf.paper_height
    if {round(w), round(h)} != {420, 297}:
        falla(f'{nombre}: la hoja es {w} × {h} mm; se pide A3 420 × 297')
    cajetines = list(layout.query('INSERT[name=="CAJETIN_FRAVA"]'))
    if len(cajetines) != 1:
        falla(f'{nombre}: debe haber un solo CAJETIN_FRAVA (hay {len(cajetines)})')
        return None
    caj = cajetines[0]
    atr = {a.dxf.tag: a.dxf.text for a in caj.attribs}
    for clave in ('LAMINA', 'FECHA', 'HOJA', 'REV', 'VERSION', 'ESCALA'):
        if not atr.get(clave, '').strip():
            falla(f'{nombre}: el cajetín no tiene {clave}')
    if len(atr.get('LAMINA', '')) > 8:
        falla(f'{nombre}: el código de lámina «{atr.get("LAMINA")}» pasa de 8 caracteres')
    if not atr.get('VERSION', '').startswith(version):
        falla(f'{nombre}: VERSION debe empezar con «{version}» (es «{atr.get("VERSION")}»)')
    todo = ' '.join([*(contenido(t) for t in textos_modelo(doc)),
                     *(contenido(t) for t in layout if t.dxftype() in ('TEXT', 'MTEXT')), *atr.values()])
    if 'preliminar' in todo.lower():
        falla(f'{nombre}: la lámina no debe decir «preliminar»')
    if 'ISO 128' not in todo:
        falla(f'{nombre}: falta la nota de grosores de línea ISO 128')
    texto_escala = atr.get('ESCALA', '')
    escala = None
    if texto_escala.startswith('1:') and texto_escala[2:].isdigit():
        escala = int(texto_escala[2:])
    if indicadas:
        if texto_escala != 'Indicadas':
            falla(f'{nombre}: con varias escalas el cajetín debe decir «Indicadas» (dice «{texto_escala}»)')
            return None
    elif escala not in ESCALAS:
        falla(f'{nombre}: la escala del cajetín «{texto_escala}» no es una escala normalizada')
        return None

    # Capas: grosor ISO de todas las que tienen dibujo.
    usadas = {e.dxf.layer for e in doc.modelspace()} | {e.dxf.layer for e in layout}
    for capa in sorted(usadas):
        if capa == '0' or capa not in doc.layers:
            continue
        peso = doc.layers.get(capa).dxf.lineweight
        if peso not in GROSORES_ISO:
            falla(f'{nombre}: la capa {capa} tiene grosor {peso}; se piden 0.13/0.18/0.35/0.70 mm')
    for capa, peso in capas.items():
        if capa not in doc.layers:
            falla(f'{nombre}: falta la capa {capa}')
        elif doc.layers.get(capa).dxf.lineweight != peso:
            falla(f'{nombre}: la capa {capa} debe tener {peso / 100:.2f} mm')

    # Ventanas: dentro de la hoja, escala normalizada, todo el modelo asignado a una sola ventana.
    ventanas = [vp for vp in layout.query('VIEWPORT') if vp.dxf.id > 1]
    if not ventanas:
        falla(f'{nombre}: no hay ventanas')
        return None
    entidades = list(doc.modelspace())
    asignadas = {}
    cajas_papel = []
    info = []
    for vp in ventanas:
        px, py, _ = vp.dxf.center
        if not (-1e-6 <= px - vp.dxf.width / 2 and px + vp.dxf.width / 2 <= w + 1e-6
                and -1e-6 <= py - vp.dxf.height / 2 and py + vp.dxf.height / 2 <= h + 1e-6):
            falla(f'{nombre}: una ventana sale de la hoja')
        cx, cy, _ = vp.dxf.view_center_point
        semialto = vp.dxf.view_height / 2
        semiancho = semialto * vp.dxf.width / vp.dxf.height
        factor = vp.dxf.height / vp.dxf.view_height          # mm de papel por m de modelo / 1000
        esc_vp = 1000 / factor
        dentro = []
        for e in entidades:
            caja = bbox.extents([e])
            if not caja.has_data:
                continue
            if cx - semiancho <= caja.center.x <= cx + semiancho and cy - semialto <= caja.center.y <= cy + semialto:
                if e in asignadas:
                    falla(f'{nombre}: una entidad cae en dos ventanas')
                asignadas[e] = vp
                dentro.append(e)
                if not (cx - semiancho - 1e-6 <= caja.extmin.x and caja.extmax.x <= cx + semiancho + 1e-6
                        and cy - semialto - 1e-6 <= caja.extmin.y and caja.extmax.y <= cy + semialto + 1e-6):
                    falla(f'{nombre}: {e.dxftype()} en {e.dxf.layer} sale de su ventana')
                if e.dxftype() == 'TEXT':
                    alto_papel = e.dxf.height * factor
                    if alto_papel < TEXTO_MIN - 1e-6:
                        falla(f'{nombre}: «{e.dxf.text}» mide {alto_papel:.2f} mm en papel (< {TEXTO_MIN})')
                    cajas_papel.append((e.dxf.text, BoundingBox(
                        (px + (x - cx) * factor, py + (y - cy) * factor) for x, y, _ in (caja.extmin, caja.extmax))))
        sin_escala = any('sin escala' in contenido(t).lower() for t in dentro if t.dxftype() in ('TEXT', 'MTEXT'))
        if indicadas:
            normal = next((e for e in ESCALAS if abs(esc_vp - e) < 1e-6 * e), None)
            rotulo = normal and any(f'Escala 1:{normal}' in contenido(t) for t in dentro if t.dxftype() in ('TEXT', 'MTEXT'))
            if not sin_escala and not rotulo:
                falla(f'{nombre}: una ventana a 1:{esc_vp:.4g} no es normalizada o no lleva su rótulo «Escala 1:N»')
        elif abs(esc_vp - escala) > 1e-6 * escala and not sin_escala:
            falla(f'{nombre}: una ventana está a 1:{esc_vp:.4g} y el cajetín dice 1:{escala} (sin «Sin escala»)')
        info.append({'vp': vp, 'escala': esc_vp, 'entidades': dentro, 'sinEscala': sin_escala})
    faltan = [e for e in entidades if e not in asignadas and bbox.extents([e]).has_data]
    if faltan:
        falla(f'{nombre}: {len(faltan)} entidades del modelo no caen en ninguna ventana')
    for t in layout:
        if t.dxftype() == 'TEXT' and t.dxf.text.strip():
            if t.dxf.height < TEXTO_MIN - 1e-6:
                falla(f'{nombre}: «{t.dxf.text}» en papel mide {t.dxf.height} mm (< {TEXTO_MIN})')
            caja = bbox.extents([t])
            if caja.has_data:
                cajas_papel.append((t.dxf.text, caja))
    for (a, ca), (b, cb) in combinations(cajas_papel, 2):
        if ca.has_overlap(cb):
            falla(f'{nombre}: los textos «{a}» y «{b}» se solapan')
            break
    return doc, escala, info


def polilineas(doc, capa, cerradas=None):
    out = []
    for e in doc.modelspace().query(f'LWPOLYLINE[layer=="{capa}"]'):
        if cerradas is not None and bool(e.closed) != cerradas:
            pts = list(e.get_points('xy'))
            if not (cerradas and len(pts) > 2 and math.dist(pts[0], pts[-1]) < 1e-6):
                continue
        out.append([tuple(p) for p in e.get_points('xy')])
    return out


def caja_de(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def textos(doc):
    return [contenido(t) for t in textos_modelo(doc)]


def hay_texto(lista, buscado):
    return any(buscado in t for t in lista)


# ---------------------------------------------------------------- cajón: corte
def revisar_seccion_cajon(caso, ruta, ref):
    nombre = os.path.basename(ruta)
    r = revisar_lamina(ruta, nombre)
    if not r:
        return
    doc, _, info = r
    d = est.normalizar(caso['estructura'])
    S, H, tw = d['luz'], d['altura'], d['espesorMuro']
    ts, tb, n = d['espesorLosaSuperior'], d['espesorLosaInferior'], d['celdas']
    Bc, Hc = n * S + (n + 1) * tw, H + ts + tb
    cerradas = polilineas(doc, 'S-CONC', cerradas=True)
    cajas = [caja_de(p) for p in cerradas]
    exteriores = [c for c in cajas if abs(c[2] - c[0] - Bc) < TOL and abs(c[3] - c[1] - Hc) < TOL]
    if len(exteriores) != 1:
        falla(f'{nombre}: se espera un contorno cerrado en S-CONC de {Bc:.3f} × {Hc:.3f} m (hay {len(exteriores)})')
        return
    ex = exteriores[0]
    huecos = [c for c in cajas if abs(c[2] - c[0] - S) < TOL and abs(c[3] - c[1] - H) < TOL
              and ex[0] < c[0] and c[2] < ex[2] and ex[1] < c[1] and c[3] < ex[3]]
    if len(huecos) != n:
        falla(f'{nombre}: se esperan {n} celdas de {S:.3f} × {H:.3f} m en S-CONC (hay {len(huecos)})')
    else:
        for c in huecos:
            if abs(c[1] - (ex[1] + tb)) > TOL or abs(ex[3] - c[3] - ts) > TOL:
                falla(f'{nombre}: las losas de la celda no miden ts = {ts} y tb = {tb}')
                break
    rec_min = min(d['recubrimientos'].values()) / 1000
    barras = polilineas(doc, 'S-CONC-RBAR') + [
        [(l.dxf.start.x, l.dxf.start.y), (l.dxf.end.x, l.dxf.end.y)]
        for l in doc.modelspace().query('LINE[layer=="S-CONC-RBAR"]')]
    if len(barras) < 4 + 2 * n:
        falla(f'{nombre}: hay {len(barras)} trazos de armadura en S-CONC-RBAR; se esperan al menos {4 + 2 * n}')
    malos = 0
    for b in barras:
        for x, y in b:
            fuera = not (ex[0] + rec_min - TOL <= x <= ex[2] - rec_min + TOL
                         and ex[1] + rec_min - TOL <= y <= ex[3] - rec_min + TOL)
            en_hueco = any(c[0] - rec_min + TOL < x < c[2] + rec_min - TOL
                           and c[1] - rec_min + TOL < y < c[3] + rec_min - TOL for c in huecos)
            malos += fuera or en_hueco
    if malos:
        falla(f'{nombre}: {malos} vértices de armadura fuera del hormigón o con recubrimiento < {rec_min * 1000:.0f} mm')
    tx = textos(doc)
    for g, v in ref['elementos'].items():
        for cara in ('interior', 'exterior'):
            dis = v[cara]
            if dis.get('cumple'):
                etiqueta = f"Ø{dis['barra']} c/{est.fmt_sep(dis['sep'])}"
                if not hay_texto(tx, etiqueta):
                    falla(f'{nombre}: falta el rótulo «{etiqueta}» ({g}, cara {cara})')
            elif not hay_texto(tx, 'No cumple'):
                falla(f'{nombre}: {g}, cara {cara} no cumple y la lámina no lo dice («No cumple»)')
    for valor in (f"Hf = {d['relleno']:.2f} m", f'{S:.2f}', f'{H:.2f}', f'{tw:.2f}', f'{ts:.2f}', f'{tb:.2f}'):
        if not hay_texto(tx, valor):
            falla(f'{nombre}: falta la cota o el rótulo «{valor}»')
    if not hay_texto(tx, 'VISTA ISOMÉTRICA'):
        falla(f'{nombre}: falta la vista isométrica («VISTA ISOMÉTRICA», «Sin escala»)')
    iso = [e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']
    if len(iso) < 8:
        falla(f'{nombre}: la vista isométrica tiene {len(iso)} trazos en C-ANNO-ISOM (se esperan ≥ 8)')
    print(f'{nombre}: revisada')


# ---------------------------------------------------------------- cajón: perfil
def revisar_perfil(caso, ruta, hw):
    nombre = os.path.basename(ruta)
    r = revisar_lamina(ruta, nombre)
    if not r:
        return
    doc = r[0]
    hd = caso['hidraulica']
    L, S, z0 = hd['L'], hd['S'], hd['cotaEntrada']
    ok = False
    for p in polilineas(doc, 'C-STRM-INVT'):
        (x0, y0), (x1, y1) = min(p), max(p)
        if abs(x1 - x0 - L) < TOL and abs((y1 - y0) + S * L) < TOL:
            ok = True
    if not ok:
        falla(f'{nombre}: no hay en C-STRM-INVT una solera de ΔX = {L} m y ΔY = {-S * L:.4f} m (misma escala H y V)')
    tx = textos(doc)
    for valor in (f'{z0:.2f}', f'{z0 - S * L:.2f}', f"HW = {hw['HW']:.2f} m", f'L = {L:.2f} m',
                  f'S = {S * 100:.2f} %'):
        if not hay_texto(tx, valor):
            falla(f'{nombre}: falta el rótulo «{valor}»')
    print(f'{nombre}: revisada')


# ---------------------------------------------------------------- cuneta
def revisar_cuneta(caso, ruta):
    nombre = os.path.basename(ruta)
    r = revisar_lamina(ruta, nombre)
    if not r:
        return
    doc = r[0]
    d = {**caso['datos']}
    ref = hid.cuneta(d)
    h, z1, z2 = d['h'], d['z1'], d['z2']
    ok = False
    for p in polilineas(doc, 'C-ROAD-DTCH'):
        c = caja_de(p)
        fondo = min(p, key=lambda q: q[1])
        if abs(c[2] - c[0] - h * (z1 + z2)) < TOL and abs(c[3] - c[1] - h) < TOL:
            izq, der = fondo[0] - c[0], c[2] - fondo[0]
            if {round(izq, 3), round(der, 3)} == {round(h * z1, 3), round(h * z2, 3)}:
                ok = True
    if not ok:
        falla(f'{nombre}: no hay en C-ROAD-DTCH una sección en V de h = {h} m, z1 = {z1}, z2 = {z2}')
    tx = textos(doc)
    for valor in (f"y = {ref['y']:.{cifras_de(ref['y'], 2)}f} m", f"T = {ref['T']:.2f} m"):
        if not hay_texto(tx, valor):
            falla(f'{nombre}: falta el rótulo «{valor}»')
    print(f'{nombre}: revisada')


# ---------------------------------------------------------------- Civil 3D
def eje(caso):
    g = caso['georef']
    a = math.radians(g['azimut'])
    return g['este'], g['norte'], math.sin(a), math.cos(a)


def revisar_landxml(caso, ruta, esquema):
    nombre = os.path.basename(ruta)
    try:
        arbol = etree.parse(ruta)
    except Exception as exc:  # noqa: BLE001
        falla(f'{nombre}: no es XML válido ({exc})')
        return
    if not esquema.validate(arbol):
        falla(f'{nombre}: no cumple LandXML-1.2.xsd: {esquema.error_log.last_error}')
    raiz = arbol.getroot()
    met = raiz.find(f'{NS}Units/{NS}Metric')
    if met is None or met.get('linearUnit') != 'meter' or met.get('diameterUnit') != 'millimeter':
        falla(f'{nombre}: Units/Metric debe tener linearUnit="meter" y diameterUnit="millimeter"')
    redes = raiz.findall(f'{NS}PipeNetworks/{NS}PipeNetwork')
    if len(redes) != 1 or redes[0].get('pipeNetType') != 'storm':
        falla(f'{nombre}: se espera una PipeNetwork pipeNetType="storm"')
        return
    red = redes[0]
    hd, d = caso['hidraulica'], est.normalizar(caso['estructura'])
    L, S, z0, n = hd['L'], hd['S'], hd['cotaEntrada'], d['celdas']
    E0, N0, se, ce = eje(caso)
    structs = red.findall(f'{NS}Structs/{NS}Struct')
    if len(structs) != 2:
        falla(f'{nombre}: se esperan 2 Struct (entrada y salida), hay {len(structs)}')
        return
    ent = [s for s in structs if s.find(f'{NS}InletStruct') is not None]
    sal = [s for s in structs if s.find(f'{NS}OutletStruct') is not None]
    if len(ent) != 1 or len(sal) != 1:
        falla(f'{nombre}: la entrada debe llevar InletStruct y la salida OutletStruct')
        return
    rasante = d['altura'] + d['espesorLosaSuperior'] + d['relleno']
    for s, (E, N, z, flujo) in ((ent[0], (E0, N0, z0, 'out')),
                                (sal[0], (E0 + L * se, N0 + L * ce, z0 - S * L, 'in'))):
        try:
            norte, este = map(float, s.find(f'{NS}Center').text.split())
        except Exception:  # noqa: BLE001
            falla(f'{nombre}: Center de {s.get("name")} ilegible')
            continue
        if abs(norte - N) > TOL or abs(este - E) > TOL:
            falla(f'{nombre}: Center de {s.get("name")} es ({norte}, {este}); se espera N {N:.3f} E {E:.3f}')
        if abs(float(s.get('elevRim', 'nan')) - (z + rasante)) > TOL:
            falla(f'{nombre}: elevRim de {s.get("name")} debe ser la rasante {z + rasante:.3f}')
        if abs(float(s.get('elevSump', 'nan')) - (z - d['espesorLosaInferior'])) > TOL:
            falla(f'{nombre}: elevSump de {s.get("name")} debe ser {z - d["espesorLosaInferior"]:.3f}')
        inv = s.findall(f'{NS}Invert')
        if len(inv) != n or any(abs(float(i.get('elev')) - z) > TOL or i.get('flowDir') != flujo for i in inv):
            falla(f'{nombre}: {s.get("name")} debe tener {n} Invert elev={z:.3f} flowDir="{flujo}"')
    tubos = red.findall(f'{NS}Pipes/{NS}Pipe')
    if len(tubos) != n:
        falla(f'{nombre}: se espera un Pipe por celda ({n}), hay {len(tubos)}')
    for t in tubos:
        rp = t.find(f'{NS}RectPipe')
        if t.get('refStart') != ent[0].get('name') or t.get('refEnd') != sal[0].get('name'):
            falla(f'{nombre}: {t.get("name")} debe ir de la entrada a la salida')
        if rp is None:
            falla(f'{nombre}: {t.get("name")} debe ser RectPipe')
            continue
        esperado = {'width': d['luz'] * 1000, 'height': d['altura'] * 1000, 'thickness': d['espesorMuro'] * 1000,
                    'mannings': hd.get('n', 0.012)}
        for k, v in esperado.items():
            if abs(float(rp.get(k, 'nan')) - v) > 1e-6 * max(1, v):
                falla(f'{nombre}: RectPipe {k} = {rp.get(k)}; se espera {v:g}')
        if abs(float(t.get('length', 'nan')) - L) > TOL or abs(float(t.get('slope', 'nan')) - S) > 1e-9:
            falla(f'{nombre}: {t.get("name")} debe tener length = {L} y slope = {S}')
    print(f'{nombre}: revisado')


def revisar_georef(caso, ruta):
    nombre = os.path.basename(ruta)
    try:
        doc = ezdxf.readfile(ruta)
    except Exception as exc:  # noqa: BLE001
        falla(f'{nombre}: no se puede leer ({exc})')
        return
    if doc.audit().has_errors:
        falla(f'{nombre}: la auditoría de ezdxf da errores')
    if doc.dxfversion < 'AC1024' or doc.header.get('$INSUNITS') != 6:
        falla(f'{nombre}: se pide R2010 o superior y metros ($INSUNITS = 6)')
    hd, d = caso['hidraulica'], est.normalizar(caso['estructura'])
    L, S, z0, n = hd['L'], hd['S'], hd['cotaEntrada'], d['celdas']
    S_, tw = d['luz'], d['espesorMuro']
    Bc = n * S_ + (n + 1) * tw
    E0, N0, se, ce = eje(caso)
    px, py = ce, -se                       # perpendicular al eje (a la derecha mirando aguas abajo)
    esperadas = []
    for i in range(n):
        o = -Bc / 2 + tw + S_ / 2 + i * (S_ + tw)
        esperadas.append(((E0 + o * px, N0 + o * py, z0), (E0 + o * px + L * se, N0 + o * py + L * ce, z0 - S * L)))
    lineas = []
    for p in doc.modelspace().query('POLYLINE[layer=="C-STRM-INVT"]'):
        v = [tuple(x.dxf.location) for x in p.vertices]
        if len(v) >= 2:
            lineas.append((v[0], v[-1]))
    for l in doc.modelspace().query('LINE[layer=="C-STRM-INVT"]'):
        lineas.append((tuple(l.dxf.start), tuple(l.dxf.end)))

    def igual(a, b):
        return math.dist(a, b) < TOL

    sin_par = [e for e in esperadas
               if not any((igual(a, e[0]) and igual(b, e[1])) or (igual(a, e[1]) and igual(b, e[0])) for a, b in lineas)]
    if sin_par or len(lineas) != n:
        falla(f'{nombre}: se esperan {n} ejes 3D de solera en C-STRM-INVT en coordenadas reales '
              f'(faltan {len(sin_par)}, hay {len(lineas)})')
    esquinas = []
    for s0 in (-Bc / 2, Bc / 2):
        for t in (0, L):
            esquinas.append((E0 + s0 * px + t * se, N0 + s0 * py + t * ce))
    ok = False
    for p in polilineas(doc, 'S-CONC'):
        if len(p) >= 4 and all(any(math.dist(q, e) < TOL for q in p) for e in esquinas):
            ok = True
    if not ok:
        falla(f'{nombre}: falta la huella del cajón ({Bc:.3f} × {L} m) en S-CONC con sus 4 esquinas reales')
    print(f'{nombre}: revisado')


# ---------------------------------------------------------------- principal
def main():
    lista = casos()
    esquema = etree.XMLSchema(etree.parse(os.path.join(AQUI, 'esquemas', 'LandXML-1.2.xsd')))
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        carpeta = os.path.join(APP, 'tools', 'salida', 'planos_vial')
        os.makedirs(carpeta, exist_ok=True)
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_vial.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            falla(f'tools/planos_vial.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        ruta = lambda sufijo: os.path.join(carpeta, f"{caso['id']}{sufijo}")  # noqa: E731
        archivos = ['-seccion.dxf'] + (['-perfil.dxf', '-civil3d.dxf', '.xml'] if caso['tipo'] == 'cajon' else [])
        faltan = [a for a in archivos if not os.path.isfile(ruta(a))]
        if faltan:
            falla(f"{caso['id']}: faltan los archivos {faltan}")
            continue
        if caso['tipo'] == 'cajon':
            ref = est.referencia(caso['estructura'])
            hw = hid.cajon({**caso['hidraulica']})
            revisar_seccion_cajon(caso, ruta('-seccion.dxf'), ref)
            revisar_perfil(caso, ruta('-perfil.dxf'), hw)
            revisar_landxml(caso, ruta('.xml'), esquema)
            revisar_georef(caso, ruta('-civil3d.dxf'))
        else:
            revisar_cuneta(caso, ruta('-seccion.dxf'))
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
