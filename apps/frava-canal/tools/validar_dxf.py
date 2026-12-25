"""Genera y verifica las láminas A3 de los casos de prueba."""
from itertools import combinations
import json
import math
from pathlib import Path
import subprocess
import re

import ezdxf
from ezdxf import bbox, path
from ezdxf.addons import text2path
from ezdxf.addons.drawing import matplotlib
from ezdxf.math import Vec2
from ezdxf.math.clipping import ClippingRect2d


CAPAS_OBRA = {"C-CANL-REVS", "C-CANL-SECT", "C-TOPO-EXST", "C-CANL-AGUA"}

APP = Path(__file__).resolve().parents[1]
SALIDA = APP / "tools" / "salida"
GENERAR = """
const { calcularCanal, tiranteNormal } = require('./src/calc/canal');
const { dxfLamina } = require('./src/draw/dxfLamina');
const { todos: casos } = require('./test/casosDxf');
const { calcularResalto } = require('./src/calc/resalto');
const { calcularAforo, disenarParshall } = require('./src/calc/aforos');
const { calcularRemansoUI, INICIAL_REMANSO } = require('./src/ui/herramientas');
const { calcularToma } = require('./src/calc/tomas');
const { calcularRapida, calcularEscalonada, calcularCaidaVertical } = require('./src/calc/rapidas');
const { calcularTransicion } = require('./src/calc/transiciones');
const { calcularSifon } = require('./src/calc/sifon');
const { calcularAlcantarilla } = require('./src/calc/alcantarilla');
const { calcularTomaCanal, REFERENCIA_TOMA_CANAL } = require('./src/calc/tomaCanal');
const { calcularPuenteCanal } = require('./src/calc/puenteCanal');
const { calcularDesarenador } = require('./src/calc/desarenador');
const planos = require('./src/draw/planos');
const { ESCALAS } = require('./src/draw/laminaA3');
const { laminaHtml } = require('./src/draw/seccion');
const salidas = Object.fromEntries(Object.entries(casos).map(([caso, entrada]) =>
  [caso, { ...dxfLamina(calcularCanal(entrada)), html: laminaHtml(calcularCanal(entrada)).html, lamina: 'CR-01' }]));
const canalSupercritico = { b: 2, z: 0, n: 0.014, S: 0.02, Q: 3 };
const crestaSupercritica = 0.6 * tiranteNormal(canalSupercritico);
const caidaVillon = { Q: 0.5, dz: 0.80, b: 0.5798, canal: { b: 0.5, z: 1, n: 0.025, S: 0.001 } };
const notaCanal = 'Canal del ejemplo p. 74, supuesto: b = 0.5 m, z = 1, n = 0.025, S = 0.001.';
for (const [caso, modulo, resultado, lamina, meta] of [
  ['Resalto', 'Resalto', calcularResalto({ seccion: 'rectangular', dims: { b: 2 }, Q: 5, y1: 0.4 }), 'RE-01'],
  ['Remanso', 'Remanso', calcularRemansoUI(INICIAL_REMANSO), 'RM-01'],
  ['Aforo', 'Aforo', calcularAforo({ tipo: 'francis', L: 1, h: 0.2 }), 'AF-01'],
  ['Compuerta', 'Aforo', calcularAforo({ tipo: 'compuerta', b: 2, y1: 1.5, a: 0.2 }), 'AF-01'],
  ['Orificio', 'Aforo', calcularAforo({ tipo: 'orificio', diametro: 0.2, h: 0.4 }), 'AF-01'],
  ['OrificioRect', 'Aforo', calcularAforo({ tipo: 'orificio', forma: 'rectangular', ancho: 0.3,
    alto: 0.15, h: 0.4 }), 'AF-01'],
  ['AforoParshall1pie', 'Aforo', calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.30 }), 'AF-01'],
  ['ParshallDisenoIca', 'Aforo', disenarParshall({ Q: 0.7892874328707523, b: 0.92, z: 1.5,
    S: 0.0005, n: 0.013, H: 1.20 }), 'AF-01'],
  ['Thomson', 'Aforo', calcularAforo({ tipo: 'thomson', h: 0.3 }), 'AF-01'],
  ['FrancisConMuro', 'Aforo', calcularAforo({ tipo: 'francis', L: 1, h: 0.2, P: 0.5 }), 'AF-01'],
  ['ThomsonConMuro', 'Aforo', calcularAforo({ tipo: 'thomson', h: 0.3, P: 0.5 }), 'AF-01'],
  ['Creager', 'Aforo', calcularAforo({ tipo: 'creager', L: 10, h: 1, P: 4, Hd: 1 }), 'AF-01'],
  ['CrestaAncha', 'Aforo', calcularAforo({ tipo: 'crestaAncha', b: 2, Lc: 1, h: 0.30, P: 0.5 }), 'AF-01'],
  ['Lateral', 'Aforo', calcularAforo({ tipo: 'lateral', B: 2, P: 0.5, Q1: 2, y1: 1, L: 1, Cm: 0.6 }), 'AF-01'],
  ['LateralVillon', 'Aforo', calcularAforo({ tipo: 'lateralVillon', b: 2, z: 1,
    n: 0.015, S: 0.001, a: 0.85, L: 6, y1: 1.05 }), 'AF-01'],
  ['LateralVillonSupercritico', 'Aforo', calcularAforo({ tipo: 'lateralVillon', regimen: 'supercritico',
    ...canalSupercritico, Q0: canalSupercritico.Q, a: crestaSupercritica, L: 6 }), 'AF-01'],
  ['TomaLateral', 'Toma', calcularToma({ tipo: 'lateral', Q: 2.8, H: 1, Z: 0.10, M: 2.037,
    K: 0.85, Vr: 0.218, Vc: 1, anchoCanal: 1.30, azud: { L: 40, P: 3, Qcrecida: 400, dn: 2.5 } }), 'TO-01'],
  ['TomaTirolesa', 'Toma', calcularToma({ tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20,
    mu: 0.62, b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20 }), 'TO-01'],
  ['TomaGaleria', 'Toma', calcularToma({ tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 20 }), 'TO-01'],
  ['TomaGaleriaCepis', 'Toma', calcularToma({ tipo: 'galeria', caso: 'superior', K: 0.0005,
    H: 15, s: 2, r: 0.1, i: 0.112, Lgaleria: 100, NEestiaje: 1.5 }), 'TO-01'],
  ['RapidaLisa', 'Rapida', calcularRapida({ Q: 4.46, b: 2.5, n: 0.015, S0: 0.27,
    y0: 0.69, dx: 0.7164, longitud: 22 * 0.7164, cotaInicio: 300, dn: 1, tipoPoza: 'USBR II' }), 'RA-01'],
  ['RapidaUSBRIII', 'Rapida', calcularRapida({ Q: 4.46, b: 2.5, n: 0.015, S0: 0.27,
    y0: 0.69, dx: 0.7164, longitud: 22 * 0.7164, cotaInicio: 300, dn: 1 }), 'RA-01'],
  ['RapidaVillon', 'Rapida', calcularRapida({ Q: 0.35, canal: { b: 0.75, z: 1, n: 0.025, S: 0.0005 },
    n: 0.015, S0: 2 / 106, longitud: 106, dx: 106 / 22,
    cotaInicio: 15.40, cotaFinRapida: 13.40, cotaCanalAbajo: 12.90 }), 'RA-01'],
  ['RapidaTrapezoidal', 'Rapida', calcularRapida({ Q: 0.35, b: 0.5, z: 1,
    canal: { b: 0.75, z: 1, n: 0.025, S: 0.0005 }, n: 0.015, S0: 2 / 106, longitud: 106,
    cotaInicio: 15.40, cotaFinRapida: 13.40, cotaCanalAbajo: 12.90 }), 'RA-01'],
  ['RapidaEscalonada', 'Rapida', calcularEscalonada({ Q: 0.20583255, b: 0.6, h: 0.5,
    l: 0.6667, alturaTotal: 5 }), 'RA-01'],
  ['CaidaVillon', 'Rapida', calcularCaidaVertical(caidaVillon), 'RA-01', { notaCanal }],
  ['CaidaVillonObstaculos', 'Rapida', calcularCaidaVertical({ ...caidaVillon, obstaculos: true }), 'RA-01', { notaCanal }],
  ['RapidaCaida', 'Rapida', calcularCaidaVertical({ Q: 1, b: 1, dz: 2 }), 'RA-01'],
  ['TransicionVillon', 'Transicion', calcularTransicion({ Q: 5, bf: 3, nf: 0.015,
    bc: 5, Zc: 1.5, S: 0.0005, n: 0.025, dh: 0.10, K: 0.20 }), 'TR-01'],
  ['DesarenadorVillon', 'Desarenador', calcularDesarenador({ Q: 1, d: 0.5, rhoS: 2.43, h: 1.5, C: 2,
    llegada: { b: 1.1, z: 0.5, n: 0.025, S: 0.002 } }), 'DS-01'],
  ['PuenteCanalVillon', 'PuenteCanal', calcularPuenteCanal({ Q: 0.8, b_canal: 1, Z: 1.5,
    S: 0.0005, n: 0.025, L_conducto: 25 }), 'PC-01'],
  ['SifonVillon', 'Sifon', calcularSifon({ Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.3, Z5: 80.8,
    Z2: 80.1, Z1: 80.6, L: 80, cotaTerreno: 81.2, cotaCauce: 81.0, fondoBarril: 78.6 }), 'SI-01'],
  ['AlcantarillaVillon', 'Alcantarilla', calcularAlcantarilla({ Q: 0.5, b: 0.8, zCanal: 1, n: 0.025,
    S: 0.0005, cotaA: 105.50, H: 1, anchoCamino: 6 }), 'AL-01'],
  ['TomaCanalVillon', 'TomaCanal', calcularTomaCanal(REFERENCIA_TOMA_CANAL), 'TC-01'],
  ['Revision2', 'Rapida', calcularCaidaVertical({ Q: 1, b: 1, dz: 2 }), 'RA-01',
    { revision: 2, hoja: 2, hojas: 3, version: '1.2.3', fecha: '03/12/2026',
      revisiones: ['Emisión inicial', 'Ajuste del perfil', 'Revisión final'].map((motivo, rev) =>
        ({ rev, fecha: `0${rev + 1}/12/2026`, motivo })) }],
]) {
  const { escala, html } = planos[`lamina${modulo}Html`](resultado, meta);
  salidas[caso] = { escala, dxf: planos[`dxf${modulo}`](resultado, meta), html, lamina };
}
console.log(JSON.stringify({ casos: salidas, escalas: ESCALAS, zonaIsometrica: planos.ZONA_ISOMETRICA }));
"""


PESOS = {
    "C-CANL-SECT": 70, "C-CANL-REVS": 35, "C-ANNO-MURO": 35,
    "C-CANL-AGUA": 18, "C-TOPO-EXST": 18, "C-ANNO-DIMS": 18, "C-ANNO-TEXT": 18,
    "C-ANNO-TTLB": 35, "C-CANL-HTCH": 13, "C-CANL-JNTA": 13,
    "C-ANNO-ISOM": 13, "VIEWPORTS": 13,
}


def segmentos_dibujo(entidades):
    for entidad in entidades:
        if entidad.dxftype() == "LINE":
            yield entidad.dxf.layer, Vec2(entidad.dxf.start), Vec2(entidad.dxf.end)
        elif entidad.dxftype() == "LWPOLYLINE":
            vertices = list(map(Vec2, entidad.vertices_in_wcs()))
            if entidad.closed:
                vertices.append(vertices[0])
            for a, b in zip(vertices, vertices[1:]):
                yield entidad.dxf.layer, a, b


def validar(caso, escala, lamina, html, escalas, zona_isometrica):
    ruta = SALIDA / f"caso_{caso}.dxf"
    doc = ezdxf.readfile(ruta)
    auditoria = doc.audit()
    assert not auditoria.errors, [(error.code, error.message) for error in auditoria.errors]
    layout = doc.active_layout()
    assert layout.name == lamina, layout.name
    ventanas = [vp for vp in layout.query('VIEWPORT[layer=="VIEWPORTS"]') if vp.dxf.id > 1]
    titulos = re.findall(r'<g aria-label="([^"]+)">', html)
    assert len(ventanas) == len(titulos)
    assert doc.layers.get("VIEWPORTS").dxf.plot == 0
    assert layout.dxf.plot_layout_flags & 128
    assert doc.header["$LTSCALE"] == doc.header["$PSLTSCALE"] == 1
    escala_h = escala["escalaH"] if isinstance(escala, dict) else escala
    cajetin, = layout.query('INSERT[name=="CAJETIN_FRAVA"]')
    assert sorted(a.dxf.tag for a in cajetin.attribs) == sorted(
        ["PROYECTO", "CONTENIDO", "ELABORADO", "ESCALA", "LAMINA", "FECHA", "HOJA", "REV", "VERSION"]
    )

    assert cajetin.get_attrib_text("HOJA") == ("HOJA 2 DE 3" if caso == "Revision2" else "HOJA 1 DE 1")
    assert cajetin.get_attrib_text("REV") == ("2" if caso == "Revision2" else "0")
    assert cajetin.get_attrib_text("VERSION") == ("FRAVA Canal v1.2.3" if caso == "Revision2" else "FRAVA Canal vs/v")
    assert cajetin.get_attrib_text("LAMINA") == lamina
    escala_texto = (f"H 1:{escala_h} · V 1:{escala['escalaV']}"
                    if isinstance(escala, dict) else escala if escala in {"S/E", "Indicadas"} else f"1:{escala}")
    assert cajetin.get_attrib_text("ESCALA") == escala_texto

    if lamina != "CR-01":
        filas = {
            texto.dxf.insert.y for texto in layout.query('TEXT[layer=="C-ANNO-TEXT"]')
            if texto.dxf.insert.x == 282 and texto.dxf.insert.y <= 251 and texto.dxf.text
        }
        separadores = {
            linea.dxf.start.y for linea in layout.query('LINE[layer=="C-ANNO-TTLB"]')
            if linea.dxf.start.x == 280 and linea.dxf.end.x == 396
        }
        assert {round(y - 1.8, 6) for y in filas} == {round(y, 6) for y in separadores}
        if lamina in {"TO-01", "RA-01"} and not caso.startswith("TomaGaleria"):
            cuadro = {texto.dxf.text: texto for texto in layout.query("TEXT")
                      if texto.dxf.insert.x == 282 and texto.dxf.insert.y <= 251}
            adicionales = {
                "TomaLateral": ["Coeficiente M", "Coeficiente K", "Azud C / Ka (verif.)", "k contraído / Kc (sel.)"],
                "TomaTirolesa": ["L contraste (French)"],
            }.get(caso, [])
            assert set(adicionales) <= cuadro.keys()
            por_ordenada = {texto.dxf.insert.y: texto for texto in layout.query("TEXT")
                            if texto.dxf.insert.x == 394}
            destacados = [texto for nombre, texto in cuadro.items() if nombre.upper().startswith("ALTURA DE MURO")]
            assert destacados
            for texto in [*destacados, *(cuadro[nombre] for nombre in adicionales)]:
                valor = por_ordenada[texto.dxf.insert.y]
                assert min(texto.dxf.height, valor.dxf.height) >= 2.5 - 1e-6, (texto.dxf.text, valor.dxf.text)
        if caso == "Creager":
            ecuacion, = [
                texto.dxf.text for texto in layout.query("TEXT") if "Perfil WES:" in texto.dxf.text
            ]
            assert ecuacion.isascii()
            assert "x^ 1.85 = 2*Hd^ 0.85*y" in ecuacion

    modelo = doc.modelspace()
    assert all(e.dxf.linetype in doc.linetypes for e in modelo)
    bloque = doc.blocks.get("CAJETIN_FRAVA")
    assert {"HOJA", "REV", "VERSION"} <= {e.dxf.tag for e in bloque.attdefs()}
    for entidad in doc.entitydb.values():
        if entidad.is_alive and entidad.dxftype() in {"TEXT", "MTEXT", "ATTRIB", "ATTDEF"}:
            texto = entidad.text if entidad.dxftype() == "MTEXT" else entidad.dxf.text
            assert "app 01 de 10" not in texto
    marco, = [e for e in layout.query('LWPOLYLINE[layer=="C-ANNO-TTLB"]') if len(e) == 4]
    caja_revisiones = bbox.extents([marco])
    x1, y1, _ = caja_revisiones.extmin
    x2, y2, _ = caja_revisiones.extmax
    assert math.isclose(x2 - x1, 180)
    if caso == "Revision2":
        motivos = {"Emisión inicial", "Ajuste del perfil", "Revisión final"}
        filas = sorted((e for e in layout.query('TEXT[layer=="C-ANNO-TEXT"]') if e.dxf.text in motivos),
                       key=lambda e: e.dxf.insert.y, reverse=True)
        assert [e.dxf.text for e in filas] == ["Revisión final", "Ajuste del perfil", "Emisión inicial"]
    for texto in layout.query("TEXT"):
        caja = bbox.extents([texto])
        if not caja.has_data:
            continue
        if texto.dxf.insert.x == 6 or texto.dxf.insert.y > y2:
            assert caja.extmax.x <= x1 or caja.extmin.x >= x2 or caja.extmax.y <= y1 or caja.extmin.y >= y2, texto.dxf.text
    entidades = [*modelo, *layout, *bloque, *cajetin.attribs]
    for entidad in entidades:
        capa = entidad.dxf.layer
        assert doc.layers.get(capa).dxf.lineweight == PESOS[capa], capa
        assert entidad.dxf.get("lineweight", -1) == -1
    assert {18, 35, 70} <= {PESOS[e.dxf.layer] for e in entidades}
    assert all(e.dxf.height >= 2 for e in [*layout.query("TEXT"), *bloque.query("TEXT"), *cajetin.attribs])
    for nota in (e for e in layout.query("TEXT") if e.dxf.insert.x == 6):
        caja = bbox.extents([nota])
        assert caja.extmin.y >= 1
        assert caja.extmax.x < 220
    assert any(e.dxf.linetype in {"CENTER", "DASHED"} for e in modelo)

    caja_modelo = {e: bbox.extents([e]) for e in modelo}
    asignados = set()
    por_vista = {}
    escalas_por_vista = {}
    cajas_papel = []
    medidas_por_vista = {}
    for ventana, titulo in zip(ventanas, titulos):
        factor = ventana.dxf.view_height / ventana.dxf.height
        cx, cy, _ = ventana.dxf.view_center_point
        semiancho, semialto = factor * ventana.dxf.width / 2, ventana.dxf.view_height / 2
        # La primera coordenada del contorno identifica la región de modelo de la vista.
        vista = [e for e in modelo if caja_modelo[e].has_data
                 and cx - semiancho - 1e-7 <= caja_modelo[e].center.x <= cx + semiancho + 1e-7]
        assert vista and not asignados.intersection(vista), titulo
        asignados.update(vista)
        por_vista[titulo] = vista
        textos = [e for e in vista if e.dxftype() == "TEXT"]
        assert any(e.dxf.text == titulo for e in textos), titulo
        rotulo = next(e.dxf.text for e in textos if e.dxf.text.startswith("Esc. ") or e.dxf.text == "Sin escala")
        escalas_por_vista[titulo] = rotulo
        if rotulo != "Sin escala":
            denominadores = list(map(int, re.findall(r"1:(\d+)", rotulo)))
            assert denominadores and set(denominadores) <= set(escalas), rotulo
            assert math.isclose(1 / factor, 1000 / denominadores[0], rel_tol=0, abs_tol=1e-6), rotulo
        assert all(e.dxf.height / factor >= 2 - 1e-6 for e in textos)
        for e in vista:
            caja = caja_modelo[e]
            for eje, (centro, semi) in enumerate(((cx, semiancho), (cy, semialto))):
                assert centro - semi - 1e-6 <= caja.extmin[eje] <= caja.extmax[eje] <= centro + semi + 1e-6, (
                    caso, titulo, e.dxftype(), e.dxf.get("text", "") if e.dxftype() == "TEXT" else e.dxf.layer,
                    eje, caja.extmin[eje] - centro, caja.extmax[eje] - centro, semi)
        cortadas = [e for e in vista if e.dxf.layer == "C-CANL-SECT"]
        if titulo.startswith("PLANTA") or "ELEVACIÓN" in titulo:
            assert not cortadas, titulo
        if titulo.startswith("CORTE") and "ELEVACIÓN" not in titulo and not (
            titulo.startswith("CORTE B") and caso in {"B", "G", "Resalto", "Aforo", "Orificio", "OrificioRect", "Thomson"}
            or titulo.startswith("CORTE A") and caso in {"B", "G", "D", "E", "H", "Resalto"}
        ):
            assert cortadas, titulo
        for texto in textos:
            if texto.dxf.text.startswith(("H muro =", "Corona de muro")):
                assert texto.dxf.layer == "C-ANNO-MURO" and texto.dxf.style == "LiberationSans-Bold"
        medidas = [e for e in vista if e.has_xdata("FRAVA")]
        medidas_por_vista[titulo] = medidas
        for cota in medidas:
            marca, b = cota.get_xdata("FRAVA")
            assert marca.value == "b"
            a, z = cota.get_points("xy")
            assert math.isclose(math.dist(a, z), b.value, rel_tol=0, abs_tol=0.001), (caso, titulo, b.value)
        px, py, _ = ventana.dxf.center
        w, h = ventana.dxf.width / 2, ventana.dxf.height / 2
        assert px + w <= x1 or x2 <= px - w or py + h <= y1 or y2 <= py - h, (caso, titulo)
        cajas_papel.append((px - w, px + w, py - h, py + h))
    assert asignados == set(modelo)
    if caso not in {"E", "F", "I", "TomaGaleria", "TomaGaleriaCepis", "AforoParshall1pie", "ParshallDisenoIca"}:
        assert any(cotas for titulo, cotas in medidas_por_vista.items() if titulo.startswith("PLANTA")), caso
    if caso not in {"E", "F", "I", "TomaGaleria", "TomaGaleriaCepis", "AforoParshall1pie", "ParshallDisenoIca"}:
        assert any(cotas for titulo, cotas in medidas_por_vista.items() if titulo.startswith(("CORTE B", "CORTE C"))), caso
    if caso in {"CaidaVillon", "CaidaVillonObstaculos"}:
        assert escalas_por_vista["PLANTA"] == "Esc. 1:75"
        for titulo in ("PLANTA", "CORTE A–A · PERFIL DE LA CAÍDA"):
            rotulos = [(e.dxf.text, path.bbox(text2path.make_paths_from_entity(e)))
                       for e in por_vista[titulo] if e.dxftype() == "TEXT"]
            for (texto_a, caja_a), (texto_b, caja_b) in combinations(rotulos, 2):
                assert not caja_a.has_overlap(caja_b), (caso, titulo, texto_a, texto_b)
    if caso == "ParshallDisenoIca":
        perfil = por_vista["CORTE A–A · LONGITUDINAL"]
        rotulos = [e for e in perfil if e.dxftype() == "TEXT"]
        segmentos = [(a, b) for _, a, b in segmentos_dibujo(
            e for e in perfil if e.dxftype() == "LWPOLYLINE"
        )]
        for cota in ("Fondo E1", "Cresta E2", "X cresta", "y_arriba", "H canal", "BL"):
            assert any(e.dxf.text.startswith(f"{cota} = ") for e in rotulos), cota
        for rotulo in rotulos:
            # Los contornos incluyen la alineación, la altura y el giro del texto DXF.
            glifos = path.bbox(text2path.make_paths_from_entity(rotulo))
            assert glifos.has_data, rotulo.dxf.text
            caja_modelo[rotulo].extend((glifos.extmin, glifos.extmax))
            recorte = ClippingRect2d(Vec2(glifos.extmin), Vec2(glifos.extmax))
            assert not any(recorte.clip_line(a, b) for a, b in segmentos), (caso, rotulo.dxf.text, "cruza un trazo")
        for a, b in combinations(rotulos, 2):
            assert not caja_modelo[a].has_overlap(caja_modelo[b]), (caso, a.dxf.text, b.dxf.text)
    if caso == "AforoParshall1pie":
        cruces = []
        for titulo, cotas in {
            "PLANTA": ("A", "2/3A", "B", "T", "G", "D", "W", "C"),
            "CORTE A–A · LONGITUDINAL": ("E", "N", "K", "Ha", "X", "Y", "M"),
            "CORTE C–C · GARGANTA": ("W", "H muro", "y ref."),
        }.items():
            rotulos = [e for e in por_vista[titulo] if e.dxftype() == "TEXT"]
            textos = [e.dxf.text for e in rotulos]
            for a, b in combinations(rotulos, 2):
                assert not caja_modelo[a].has_overlap(caja_modelo[b]), (titulo, a.dxf.text, b.dxf.text)
            assert any(t.startswith("Esc. ") and " · V " not in t for t in textos), titulo
            for cota in cotas:
                assert any(t.startswith(f"{cota} = ") for t in textos), (titulo, cota)
            # Las líneas auxiliares de acotación están en capas de anotación.
            segmentos = list(segmentos_dibujo(
                e for e in por_vista[titulo] if e.dxf.layer in CAPAS_OBRA
            ))
            for rotulo in rotulos:
                if not any(rotulo.dxf.text.startswith(f"{cota} = ") for cota in cotas):
                    continue
                caja = caja_modelo[rotulo]
                recorte = ClippingRect2d(Vec2(caja.extmin), Vec2(caja.extmax))
                for capa, a, b in segmentos:
                    if recorte.clip_line(a, b):
                        cruces.append((titulo, rotulo.dxf.text, capa))
        assert not cruces, cruces
    for escalada in re.findall(r"(?:Esc\. (?:H )?| · V )1:(\d+)", html):
        assert int(escalada) in escalas
    for (x1, x2, y1, y2), (a1, a2, b1, b2) in combinations(cajas_papel, 2):
        assert x2 <= a1 or a2 <= x1 or y2 <= b1 or b2 <= y1

    rellenos = modelo.query('HATCH[layer=="C-ANNO-ISOM"]')
    assert rellenos and all(e.dxf.solid_fill and e.rgb for e in rellenos)
    contornos = ([
        e for e in por_vista["VISTA ISOMÉTRICA"] if e.dxftype() == "LWPOLYLINE"
    ] if caso.startswith("TomaGaleria") else modelo.query('LWPOLYLINE[layer=="C-ANNO-ISOM"]'))
    proyeccion = bbox.extents(contornos)
    assert proyeccion.has_data
    ancho, alto, _ = proyeccion.size * (ventanas[0].dxf.height / ventanas[0].dxf.view_height)
    assert ancho >= 0.6 * zona_isometrica["ancho"] or alto >= 0.6 * zona_isometrica["alto"], (caso, ancho, alto)
    if caso.startswith("TomaGaleria"):
        textos = {e.dxf.text for e in modelo.query("TEXT")}
        assert "Carga mín. = 0.30 m" in textos
        assert "Arenero = 0.60 m" in textos
        assert len(ventanas) == 7
        perfil = escalas_por_vista["CORTE A–A · PERFIL LONGITUDINAL"]
        escalas_perfil = re.match(r"Esc\. H 1:(\d+) · V 1:(\d+)", perfil)
        assert escalas_perfil, perfil
        assert escalas_por_vista["PLANTA · ESQUEMA"] == f"Esc. 1:{escalas_perfil[1]}"
        assert "ancho exagerado" in textos
        for titulo in ("CORTE B–B · ZANJA Y FORRO", "DETALLE DE CÁMARA", "DETALLE DE POZO"):
            assert re.fullmatch(r"Esc\. 1:\d+", escalas_por_vista[titulo]), titulo
        for titulo in ("VISTA ISOMÉTRICA", "DETALLE DEL DREN"):
            assert escalas_por_vista[titulo] == "Sin escala", titulo
        if caso == "TomaGaleriaCepis":
            assert len([t for t in textos if t.startswith("H muro =")]) >= 1
    if caso == "TomaCanalVillon":
        assert set(escalas_por_vista) == {
            "VISTA ISOMÉTRICA", "PLANTA", "CORTE A–A · EJE DEL TUBO",
            "CORTE B–B · CAJA DE ENTRADA", "CORTE C–C · CANAL LATERAL",
        }
        assert escalas_por_vista["VISTA ISOMÉTRICA"] == "Sin escala"
        perfil = por_vista["CORTE A–A · EJE DEL TUBO"]
        textos = [e.dxf.text for e in perfil if e.dxftype() == "TEXT"]
        for prefijo in ("Cota A", "Cota B", "Cota B′", "Cota C", "Cota D", "Cota E",
                        "SLAC", "SLAL", "Sme", "Sms", "h", "Δh", "L", "H muro"):
            assert any(texto.startswith(f"{prefijo} = ") for texto in textos), prefijo
    if caso.startswith("TomaGaleria") or caso in {"AlcantarillaVillon", "DesarenadorVillon"}:
        cruces = []
        for titulo, entidades in por_vista.items():
            segmentos = [] if caso == "DesarenadorVillon" else list(segmentos_dibujo(entidades))
            rotulos = [(e.dxf.text, path.bbox(text2path.make_paths_from_entity(e)))
                       for e in entidades if e.dxftype() == "TEXT"]
            for (a, caja_a), (b, caja_b) in combinations(rotulos, 2):
                assert not caja_a.has_overlap(caja_b), (caso, titulo, a, b)
            # Las llamadas y las cotas también pueden atravesar un rótulo.
            for rotulo, caja in rotulos:
                assert caja.has_data, (caso, titulo, rotulo)
                recorte = ClippingRect2d(Vec2(caja.extmin), Vec2(caja.extmax))
                capas = sorted({capa for capa, a, b in segmentos if recorte.clip_line(a, b)})
                if capas:
                    cruces.append((titulo, rotulo, capas))
        assert not cruces, (caso, cruces)
    if caso == "RapidaTrapezoidal":
        planta = por_vista["PLANTA · RÁPIDA COMPRIMIDA"]
        rotulos = [(e.dxf.text, path.bbox(text2path.make_paths_from_entity(e)))
                   for e in planta if e.dxftype() == "TEXT"]
        revisados = {"Ancho superior = 2.220 m", "b = 0.50 m", "Rápida", "A–A"}
        assert revisados <= {texto for texto, _ in rotulos}
        for (a, caja_a), (b, caja_b) in combinations(rotulos, 2):
            if a in revisados or b in revisados:
                assert not caja_a.has_overlap(caja_b), (caso, a, b)
    if caso == "RapidaLisa":
        perfil = next(vista for titulo, vista in por_vista.items() if titulo.startswith("CORTE A"))
        bloques = [list(e.get_points("xy")) for e in perfil
                   if e.dxftype() == "LWPOLYLINE" and e.dxf.layer == "C-CANL-REVS" and len(e) == 5]
        assert len(bloques) == 2
        assert all(tuple(p[0]) == tuple(p[-1]) and p[1][1] > p[0][1] for p in bloques)
    if caso == "RapidaUSBRIII":
        perfil = next(vista for titulo, vista in por_vista.items() if titulo.startswith("CORTE A"))
        assert sum(e.dxftype() == "TEXT" and e.dxf.text == "Corona de muro" for e in perfil) == 1
        cotas = [e.dxf.text for e in perfil if e.dxftype() == "TEXT" and e.dxf.layer == "C-ANNO-DIMS"]
        for prefijo in ("L_III =", "0.8·y₂ =", "h3 =", "h4 ="):
            assert any(cota.startswith(prefijo) for cota in cotas), prefijo
    hay_junta = bool(modelo.query('*[layer=="C-CANL-JNTA"]'))
    assert hay_junta == (caso in {"A", "C", "F", "I"})
    if caso in {"B", "G"}:
        assert not modelo.query('*[layer=="C-CANL-HTCH"]')
        corte = next(vista for titulo, vista in por_vista.items() if titulo.startswith("CORTE B"))
        assert not any(e.dxf.layer in {"C-CANL-REVS", "C-CANL-SECT"} for e in corte)
        assert sum(e.dxftype() == "LWPOLYLINE" and e.dxf.layer == "C-TOPO-EXST" for e in corte) == 3
    if caso == "I":
        assert cajetin.get_attrib_text("CONTENIDO") == "SECCIÓN TÍPICA DE CANAL PARABÓLICO · CONCRETO"
        cotas = [texto.dxf.text for texto in modelo.query('TEXT[layer=="C-ANNO-DIMS"]')]
        assert any(texto.startswith("x² = 2p·y, p = ") for texto in cotas)
        assert not any(texto.startswith(("b =", "1 :")) for texto in cotas)
    png = ruta.with_suffix(".png")
    matplotlib.qsave(layout, png, bg="#FFFFFF", dpi=150)
    print(f"Caso {caso}: {lamina} a {escala_texto}, auditoría sin errores, {len(ventanas)} vistas dentro de sus ventanas; {png.relative_to(APP)}")


def main():
    SALIDA.mkdir(exist_ok=True)
    datos_generados = json.loads(subprocess.check_output(["node", "-e", GENERAR], cwd=APP, text=True))
    for caso, datos in datos_generados["casos"].items():
        (SALIDA / f"caso_{caso}.dxf").write_text(datos["dxf"], encoding="utf-8")
        validar(caso, datos["escala"], datos["lamina"], datos["html"], datos_generados["escalas"], datos_generados["zonaIsometrica"])


if __name__ == "__main__":
    main()
