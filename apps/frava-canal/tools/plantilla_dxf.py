# -*- coding: utf-8 -*-
"""
Genera la plantilla DXF R2010 de la lámina común (A3 horizontal) que usa la app.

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
ALTURA_ESCALA_CENTINELA = 4.03125
VH_CENTINELA = 987654.25          # view_height a reemplazar
VCX_CENTINELA, VCY_CENTINELA = 876543.125, 765432.0625

CAPAS = {  # nombre NCS: (color ACI, centésimas de mm)
    "S-CONC": (7, 70),
    "S-CONC-RBAR": (1, 35),
    "S-STEL": (7, 70),
    "S-STEL-BRAC": (7, 35),
    "S-WOOD": (7, 70),
    "C-STRM-INVT": (5, 35),
    "C-ROAD-DTCH": (7, 70),
    "C-ROAD-PAVE": (7, 70),
    "C-ROAD-BASE": (7, 35),
    "C-ROAD-SUBB": (7, 35),
    "C-ROAD-JOIN": (7, 35),
    "C-ROAD-RBAR": (1, 35),
    "C-CANL-JNTA": (7, 13),
    "C-CANL-REVS": (7, 35),
    "C-CANL-SECT": (7, 70),
    "C-CANL-HTCH": (8, 13),
    "C-CANL-AGUA": (5, 18),
    "C-TOPO-EXST": (32, 18),
    "C-WALL-GABN": (7, 70),
    "C-TOPO-SLIP": (7, 35),
    "C-ANNO-DIMS": (7, 18),
    "C-ANNO-GRAF": (7, 35),
    "C-ANNO-MURO": (7, 35),
    "C-ANNO-TEXT": (7, 18),
    "C-ANNO-TTLB": (7, 35),
    "C-ANNO-ISOM": (7, 13),
    "VIEWPORTS": (8, 13),
}

N_FILAS = 14
# Paleta de src/ui/tema.js en true color. Los rellenos de material usan ACI por entidad.
COLORES = {"S-CONC-RBAR": "#B52323", "C-ROAD-RBAR": "#B52323", "C-STRM-INVT": "#0B6AA8",
           "C-TOPO-EXST": "#A8571B", "C-CANL-AGUA": "#0B6AA8"}


def txt(psp, s, x, y, h, capa="C-ANNO-TEXT", align=TextEntityAlignment.LEFT):
    return psp.add_text(s, height=h, dxfattribs={"layer": capa, "style": "FRAVA"}).set_placement((x, y), align=align)


def construir():
    doc = ezdxf.new("R2010", setup=True)
    # Evita confundir las muestras gráficas de los tipos de línea con marcas.
    for linetype in doc.linetypes:
        linetype.dxf.description = linetype.dxf.description.split("_", 1)[0].rstrip()
    doc.units = 6  # metros en el espacio modelo
    doc.header["$MEASUREMENT"] = 1
    doc.header["$LTSCALE"] = 1
    doc.header["$PSLTSCALE"] = 1
    doc.appids.new("FRAVA")
    for n, (c, peso) in CAPAS.items():
        capa = doc.layers.add(n, color=c, lineweight=peso)
        if n in COLORES:
            capa.dxf.true_color = int(COLORES[n][1:], 16)
    if "DASHED" not in doc.linetypes:
        doc.linetypes.new("DASHED", dxfattribs={"description": "Discontinuo", "pattern": [9, 6, -3]})
    doc.layers.get("VIEWPORTS").dxf.plot = 0
    doc.styles.add("FRAVA", font="LiberationSans-Regular.ttf")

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
    marca = {"layer": "C-ANNO-TEXT", "style": "FRAVA", "color": 255}
    blk.add_text("FRAVA", height=6.5, dxfattribs=marca).set_placement((19, 18), align=TextEntityAlignment.CENTER)
    txt(blk, "· REV.", 156, 7.5, 2.5)
    for s, x, y in [("PROYECTO", 41, 29), ("ELABORADO", 41, 13), ("ESCALA", 103, 13), ("LÁMINA · FECHA", 143, 13)]:
        blk.add_text(s, height=2.0, dxfattribs={**cap, "style": "FRAVA"}).set_placement((x, y))
    atributos = [("PROYECTO", 41, 23.5, 3.2), ("CONTENIDO", 41, 19.2, 2.3), ("ELABORADO", 41, 5.5, 2.6),
                 ("ESCALA", 103, 5, 4.0), ("LAMINA", 143, 7.5, 2.8), ("FECHA", 143, 3.5, 2.3)]
    for tag, x, y, hh in atributos:
        blk.add_attdef(tag, (x, y), height=hh, dxfattribs={**cap, "style": "FRAVA"})

    atributos_marca = [("HOJA", 11, 2.3), ("VERSION", 4, 2.0)]
    for tag, y, alto in atributos_marca:
        blk.add_attdef(tag, (19, y), height=alto, dxfattribs=marca).set_placement(
            (19, y), align=TextEntityAlignment.CENTER)
    blk.add_attdef("REV", (167, 7.5), height=2.5, dxfattribs={"layer": "C-ANNO-TEXT", "style": "FRAVA"})

    psp = doc.layouts.new("__LAMINA__")
    psp.page_setup(size=HOJA, margins=(MARGEN,) * 4, units="mm")
    psp.print_lineweights()
    psp.use_plot_styles(False)
    # en ezdxf el origen del papel es la esquina inferior izquierda del área útil
    o = -MARGEN
    psp.add_lwpolyline([(MARGEN + o, MARGEN + o), (HOJA[0] - MARGEN + o, MARGEN + o),
                        (HOJA[0] - MARGEN + o, HOJA[1] - MARGEN + o), (MARGEN + o, HOJA[1] - MARGEN + o)],
                       close=True, dxfattribs={"layer": "C-CANL-SECT"})
    Y = lambda y_desde_arriba: HOJA[1] - y_desde_arriba + o   # coordenada y desde el borde superior de la hoja
    X = lambda x: x + o

    txt(psp, "__TITULO__", X(18), Y(22), 3.5, "C-ANNO-TTLB")
    txt(psp, "__SUBTITULO__", X(18), Y(28), 2.8)
    txt(psp, "CUADRO DE DATOS HIDRÁULICOS", X(292), Y(26), 3)
    for i in range(N_FILAS):
        yy = Y(36 + i * 6.2)
        txt(psp, f"__L{i}__", X(292), yy, 2.6)
        txt(psp, f"__F{i}__", X(404), yy, 2.6, align=TextEntityAlignment.RIGHT)
        psp.add_line((X(290), yy - 1.8), (X(406), yy - 1.8), dxfattribs={"layer": "C-ANNO-TTLB"})
    # notas
    txt(psp, "NOTAS", X(16), Y(HOJA[1] - MARGEN - 46), 3)
    txt(psp, "__N0__", X(16), Y(HOJA[1] - MARGEN - 40), 2.5)

    vp = psp.add_viewport(center=(X(VP["cx"]), Y(VP["cy"])), size=(VP["w"], VP["h"]),
                          view_center_point=(VCX_CENTINELA, VCY_CENTINELA), view_height=VH_CENTINELA,
                          dxfattribs={"layer": "VIEWPORTS"})
    vp.dxf.flags |= 16384  # zoom bloqueado

    ins = psp.add_blockref("CAJETIN_FRAVA", (X(HOJA[0] - MARGEN - 180), Y(HOJA[1] - MARGEN)),
                           dxfattribs={"layer": "C-ANNO-TTLB"})
    ins.add_auto_attribs({a.dxf.tag: f"__{a.dxf.tag}__" for a in blk.attdefs()})

    ins.get_attrib("ESCALA").dxf.height = ALTURA_ESCALA_CENTINELA

    doc.layouts.set_active_layout("__LAMINA__")   # el archivo abre directo en la lámina
    doc.layouts.delete("Layout1")
    msp_handle = doc.modelspace().block_record_handle
    assert not doc.audit().has_errors
    return doc, msp_handle


def main():
    doc, msp_handle = construir()
    buf = io.StringIO()
    doc.write(buf)
    texto = buf.getvalue()
    for c in (VH_CENTINELA, VCX_CENTINELA, VCY_CENTINELA, ALTURA_ESCALA_CENTINELA):
        assert texto.count(repr(c)) == 1, (c, texto.count(repr(c)))
    seed = doc.header["$HANDSEED"]
    salida = Path(__file__).resolve().parents[1] / "src" / "draw" / "plantillaLamina.js"
    meta = {
        "capasTinta": [n for n, (aci, _) in CAPAS.items() if aci == 7],
        "vp": VP, "hoja": HOJA, "margen": MARGEN, "msp": msp_handle, "psp": doc.active_layout().block_record_handle, "handseed": seed,
        "centinelas": {"vh": repr(VH_CENTINELA), "vcx": repr(VCX_CENTINELA), "vcy": repr(VCY_CENTINELA), "alturaEscala": repr(ALTURA_ESCALA_CENTINELA)},
    }
    salida.write_text(
        "// GENERADO por tools/plantilla_dxf.py (ezdxf " + ezdxf.__version__ + "). No editar a mano.\n"
        f"module.exports = {{ meta: {json.dumps(meta)}, dxf: {json.dumps(texto, ensure_ascii=False)} }};\n",
        encoding="utf-8")
    print("plantilla:", salida, len(texto), "bytes; handseed", seed, "msp", msp_handle)


if __name__ == "__main__":
    main()
