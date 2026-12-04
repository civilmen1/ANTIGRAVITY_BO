"""Genera y valida tres láminas CR-01 con un lector DXF independiente."""
import json
import math
from pathlib import Path
import subprocess

import ezdxf
from ezdxf import bbox
from ezdxf.addons.drawing import Frontend, RenderContext, config
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
import matplotlib

matplotlib.use("Agg")
from matplotlib import pyplot as plt

RAIZ = Path(__file__).resolve().parents[1]
SALIDA = RAIZ / "tools" / "salida"
ATRIBUTOS = {"PROYECTO", "CONTENIDO", "ELABORADO", "ESCALA", "LAMINA", "FECHA"}

GENERAR = """
const fs = require('node:fs');
const { calcularCanal } = require('./src/calc/canal');
const { dxfLamina } = require('./src/draw/dxfLamina');
const casos = require('./test/casos-dxf.json');
const escalas = {};
for (const [nombre, entrada] of Object.entries(casos)) {
  const r = calcularCanal(entrada);
  if (!r.ok) throw new Error(nombre + ': ' + r.errores.join(', '));
  const { escala, dxf } = dxfLamina(r, { proyecto: 'CANAL DE RIEGO', usuario: 'FRAVA' });
  fs.writeFileSync('tools/salida/caso_' + nombre + '.dxf', dxf, 'utf8');
  escalas[nombre] = escala;
}
console.log(JSON.stringify(escalas));
"""


def validar(nombre, escala):
    archivo = SALIDA / f"caso_{nombre}.dxf"
    doc = ezdxf.readfile(archivo)
    auditor = doc.audit()
    assert not auditor.errors and not auditor.fixes, (archivo, auditor.errors, auditor.fixes)
    assert doc.dxfversion == "AC1024" and doc.units == 6
    papel = doc.layouts.active_layout()
    assert papel.name == "CR-01"
    assert math.isclose(papel.dxf.paper_width, 420) and math.isclose(papel.dxf.paper_height, 297)
    # ID 1 corresponde a la vista general del papel, creada por page_setup.
    vp, = [v for v in papel.query("VIEWPORT") if v.dxf.layer == "VIEWPORTS" and v.dxf.id > 1]
    assert math.isclose(vp.dxf.height / vp.dxf.view_height, 1000 / escala, rel_tol=0, abs_tol=1e-6)
    cajetin, = papel.query('INSERT[name=="CAJETIN_FRAVA"]')
    campos = {a.dxf.tag: a.dxf.text for a in cajetin.attribs}
    assert set(campos) == ATRIBUTOS and campos["ESCALA"] == f"1:{escala}" and campos["LAMINA"] == "CR-01"

    centro = vp.dxf.view_center_point
    xc, yc = centro.x, centro.y
    dy = vp.dxf.view_height / 2
    dx = dy * vp.dxf.width / vp.dxf.height
    caja = bbox.extents(doc.modelspace(), fast=False)
    assert caja.has_data
    eps = 1e-6
    assert xc - dx - eps <= caja.extmin.x <= caja.extmax.x <= xc + dx + eps, (nombre, caja, xc, dx)
    assert yc - dy - eps <= caja.extmin.y <= caja.extmax.y <= yc + dy + eps, (nombre, caja, yc, dy)

    figura = plt.figure(facecolor="white")
    try:
        eje = figura.add_axes([0, 0, 1, 1])
        ajustes = config.Configuration(background_policy=config.BackgroundPolicy.WHITE)
        Frontend(RenderContext(doc), MatplotlibBackend(eje), config=ajustes).draw_layout(papel, finalize=True)
        figura.set_size_inches(420 / 25.4, 297 / 25.4)
        # El origen de la plantilla está en la esquina del margen de 10 mm.
        eje.set(xlim=(-10, 410), ylim=(-10, 287))
        eje.set_aspect("equal", adjustable="box")
        eje.set_axis_off()
        figura.savefig(archivo.with_suffix(".png"), dpi=160)
        figura.savefig(archivo.with_suffix(".pdf"))
    finally:
        plt.close(figura)
    print(f"{nombre}: A3, 1:{escala}, cajetín y encuadre; auditoría sin errores ni reparaciones")


def main():
    SALIDA.mkdir(parents=True, exist_ok=True)
    proceso = subprocess.run(["node", "-e", GENERAR], cwd=RAIZ, check=True, stdout=subprocess.PIPE, text=True)
    for nombre, escala in json.loads(proceso.stdout).items():
        validar(nombre, escala)


if __name__ == "__main__":
    main()
