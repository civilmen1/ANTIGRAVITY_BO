# -*- coding: utf-8 -*-
"""
Genera la plantilla DXF R2010 de la lámina CR-01 (A3 horizontal) que usa la app.

La app (JavaScript) no tiene una librería fiable para escribir layouts, viewports y
bloques con atributos, así que la estructura se fabrica aquí con ezdxf y se guarda como
texto con marcas (__TOKEN__ y números centinela) que la app reemplaza:
  - escala y centro de la ventana (view_height y view_center_point),
  - atributos del cajetín, cuadro de datos y notas,
  - geometría del espacio modelo (se inserta antes del fin de la sección ENTITIES).

Uso:  python tools/plantilla_dxf.py   ->  src/draw/plantillaLamina.js
"""
import io
import json
from pathlib import Path

import ezdxf
from ezdxf.enums import TextEntityAlignment

HOJA = (420, 297)
MARGEN = 10
VP = {"cx": 18 + 131, "cy": 40 + 75, "w": 262, "h": 150}  # centro de la zona de la sección, mm desde arriba-izquierda de la hoja
VH_CENTINELA = 987654.25          # view_height a reemplazar
VCX_CENTINELA, VCY_CENTINELA = 876543.125, 765432.0625

CAPA_JUNTA = "C-CANL-JNTA"

CAPAS = {  # nombre NCS: (color ACI, linetype)
    CAPA_JUNTA: (7, "CONTINUOUS"),
    "C-CANL-REVS": (7, "CONTINUOUS"),
    "C-CANL-HTCH": (8, "CONTINUOUS"),
    "C-CANL-AGUA": (5, "CONTINUOUS"),
    "C-TOPO-EXST": (32, "CONTINUOUS"),
    "C-ANNO-DIMS": (1, "CONTINUOUS"),
    "C-ANNO-TEXT": (7, "CONTINUOUS"),
    "C-ANNO-TTLB": (7, "CONTINUOUS"),
    "VIEWPORTS": (8, "CONTINUOUS"),
}

FILAS = ["Sección", "Criterio de diseño", "Caudal de diseño Q", "Pendiente S", "Rugosidad n (Manning)", "Talud z (H:V)",
         "__L6__", "Tirante normal y", "Tirante crítico yc", "Bordo libre BL",
         "Altura total H", "Velocidad V", "Froude Fr", "Régimen"]
N_NOTAS = 6
# Paleta de src/ui/tema.js en true color. Los rellenos de material usan ACI por entidad.
COLORES = {"C-TOPO-EXST": "#A8571B", "C-CANL-AGUA": "#0B6AA8"}


def txt(psp, s, x, y, h, capa="C-ANNO-TEXT", align=TextEntityAlignment.LEFT):
    return psp.add_text(s, height=h, dxfattribs={"layer": capa, "style": "FRAVA"}).set_placement((x, y), align=align)


def construir():
    doc = ezdxf.new("R2010", setup=True)
    # Evita confundir las muestras gráficas de los tipos de línea con marcas.
    for linetype in doc.linetypes:
        linetype.dxf.description = linetype.dxf.description.split("_", 1)[0].rstrip()
    doc.units = 6  # metros en el espacio modelo
    doc.header["$MEASUREMENT"] = 1
    for n, (c, lt) in CAPAS.items():
        capa = doc.layers.add(n, color=c, linetype=lt)
        if n not in {"C-CANL-HTCH", "VIEWPORTS"}:
            capa.dxf.true_color = int(COLORES.get(n, "#0E1B26")[1:], 16)
    if "DASHED" not in doc.linetypes:
        doc.linetypes.new("DASHED", dxfattribs={"description": "Discontinuo", "pattern": [9, 6, -3]})
    doc.layers.get("VIEWPORTS").dxf.plot = 0
    doc.styles.add("FRAVA", font="arial.ttf")

    # Cajetín: bloque con atributos (180 x 34 mm de papel)
    blk = doc.blocks.new("CAJETIN_FRAVA")
    cap = {"layer": "C-ANNO-TTLB"}
    blk.add_lwpolyline([(0, 0), (180, 0), (180, 34), (0, 34)], close=True, dxfattribs=cap)
    blk.add_line((38, 0), (38, 34), dxfattribs=cap)
    blk.add_line((38, 17), (180, 17), dxfattribs=cap)
    blk.add_line((100, 0), (100, 17), dxfattribs=cap)
    blk.add_line((140, 0), (140, 17), dxfattribs=cap)
    h = blk.add_hatch(color=250, dxfattribs=cap)
    h.paths.add_polyline_path([(0, 0), (38, 0), (38, 34), (0, 34)], is_closed=True)
    for s, x, y, hh in [("FRAVA", 19, 15, 6.5), ("app 01 de 10", 19, 8, 2.2)]:
        blk.add_text(s, height=hh, dxfattribs={**cap, "style": "FRAVA", "color": 255}).set_placement(
            (x, y), align=TextEntityAlignment.CENTER)
    for s, x, y in [("PROYECTO", 41, 29), ("ELABORADO", 41, 13), ("ESCALA", 103, 13), ("LÁMINA · FECHA", 143, 13)]:
        blk.add_text(s, height=2.0, dxfattribs={**cap, "style": "FRAVA"}).set_placement((x, y))
    atributos = [("PROYECTO", 41, 23.5, 3.2), ("CONTENIDO", 41, 19.2, 2.3), ("ELABORADO", 41, 5.5, 2.6),
                 ("ESCALA", 103, 5, 4.0), ("LAMINA", 143, 8.5, 3.4), ("FECHA", 143, 3.5, 2.3)]
    for tag, x, y, hh in atributos:
        blk.add_attdef(tag, (x, y), height=hh, dxfattribs={**cap, "style": "FRAVA"})

    psp = doc.layouts.new("CR-01")
    psp.page_setup(size=HOJA, margins=(MARGEN,) * 4, units="mm")
    # en ezdxf el origen del papel es la esquina inferior izquierda del área útil
    o = -MARGEN
    psp.add_lwpolyline([(MARGEN + o, MARGEN + o), (HOJA[0] - MARGEN + o, MARGEN + o),
                        (HOJA[0] - MARGEN + o, HOJA[1] - MARGEN + o), (MARGEN + o, HOJA[1] - MARGEN + o)],
                       close=True, dxfattribs={"layer": "C-ANNO-TTLB", "const_width": 0.7})
    Y = lambda y_desde_arriba: HOJA[1] - y_desde_arriba + o   # coordenada y desde el borde superior de la hoja
    X = lambda x: x + o

    txt(psp, "SECCIÓN TÍPICA", X(18), Y(22), 6)
    txt(psp, "__SUBTITULO__", X(18), Y(28), 2.8)
    txt(psp, "CUADRO DE DATOS HIDRÁULICOS", X(292), Y(26), 3)
    for i, f in enumerate(FILAS):
        yy = Y(36 + i * 6.2)
        txt(psp, f, X(292), yy, 2.6)
        txt(psp, f"__F{i}__", X(404), yy, 2.6, align=TextEntityAlignment.RIGHT)
        psp.add_line((X(290), yy - 1.8), (X(406), yy - 1.8), dxfattribs={"layer": "C-ANNO-TTLB"})
    # detalle de junta (sin escala)
    jx, jy = X(292), Y(138)
    txt(psp, "DETALLE DE JUNTA", jx, jy + 6, 3, CAPA_JUNTA)
    txt(psp, "S/E", jx + 62, jy + 6, 2.3, CAPA_JUNTA)
    for x0 in (0, 52):
        psp.add_lwpolyline([(jx + x0, jy), (jx + x0 + 50, jy), (jx + x0 + 50, jy - 12), (jx + x0, jy - 12)],
                           close=True, dxfattribs={"layer": CAPA_JUNTA})
    sello = psp.add_hatch(color=7, dxfattribs={"layer": CAPA_JUNTA})
    sello.paths.add_polyline_path([(jx + 50, jy), (jx + 52, jy), (jx + 52, jy - 4), (jx + 50, jy - 4)], is_closed=True)
    psp.add_line((jx + 51, jy - 2), (jx + 70, jy + 2), dxfattribs={"layer": CAPA_JUNTA, "color": 1})
    txt(psp, "sello elastomérico 1 cm", jx + 71, jy + 1.5, 2.3, CAPA_JUNTA).dxf.color = 1
    txt(psp, "__JUNTA__", jx, jy - 17, 2.3, CAPA_JUNTA)
    # notas
    txt(psp, "NOTAS", X(16), Y(HOJA[1] - MARGEN - 46), 3)
    for i in range(N_NOTAS):
        txt(psp, f"__N{i}__", X(16), Y(HOJA[1] - MARGEN - 40 + i * 5.2), 2.5)

    vp = psp.add_viewport(center=(X(VP["cx"]), Y(VP["cy"])), size=(VP["w"], VP["h"]),
                          view_center_point=(VCX_CENTINELA, VCY_CENTINELA), view_height=VH_CENTINELA,
                          dxfattribs={"layer": "VIEWPORTS"})
    vp.dxf.flags |= 16384  # zoom bloqueado

    ins = psp.add_blockref("CAJETIN_FRAVA", (X(HOJA[0] - MARGEN - 180), Y(HOJA[1] - MARGEN)),
                           dxfattribs={"layer": "C-ANNO-TTLB"})
    ins.add_auto_attribs({t: f"__{t}__" for t, *_ in atributos})

    doc.layouts.set_active_layout("CR-01")   # el archivo abre directo en la lámina
    doc.layouts.delete("Layout1")
    msp_handle = doc.modelspace().block_record_handle
    assert not doc.audit().has_errors
    return doc, msp_handle


def main():
    doc, msp_handle = construir()
    buf = io.StringIO()
    doc.write(buf)
    texto = buf.getvalue()
    for c in (VH_CENTINELA, VCX_CENTINELA, VCY_CENTINELA):
        assert texto.count(repr(c)) == 1, (c, texto.count(repr(c)))
    seed = doc.header["$HANDSEED"]
    salida = Path(__file__).resolve().parents[1] / "src" / "draw" / "plantillaLamina.js"
    meta = {
        "vp": VP, "hoja": HOJA, "msp": msp_handle, "handseed": seed, "capaJunta": CAPA_JUNTA,
        "centinelas": {"vh": repr(VH_CENTINELA), "vcx": repr(VCX_CENTINELA), "vcy": repr(VCY_CENTINELA)},
    }
    salida.write_text(
        "// GENERADO por tools/plantilla_dxf.py (ezdxf " + ezdxf.__version__ + "). No editar a mano.\n"
        f"module.exports = {{ meta: {json.dumps(meta)}, dxf: {json.dumps(texto, ensure_ascii=False)} }};\n",
        encoding="utf-8")
    print("plantilla:", salida, len(texto), "bytes; handseed", seed, "msp", msp_handle)


if __name__ == "__main__":
    main()
