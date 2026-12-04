"""Genera y verifica las láminas CR-01 de los casos de prueba."""
import json
import math
from pathlib import Path
import subprocess

import ezdxf
from ezdxf import bbox
from ezdxf.addons.drawing import matplotlib


APP = Path(__file__).resolve().parents[1]
SALIDA = APP / "tools" / "salida"
GENERAR = """
const { calcularCanal } = require('./src/calc/canal');
const { dxfLamina } = require('./src/draw/dxfLamina');
const { todos: casos } = require('./test/casosDxf');
console.log(JSON.stringify(Object.fromEntries(Object.entries(casos).map(([caso, entrada]) =>
  [caso, dxfLamina(calcularCanal(entrada))]))));
"""


def validar(caso, escala):
    ruta = SALIDA / f"caso_{caso}.dxf"
    doc = ezdxf.readfile(ruta)
    auditoria = doc.audit()
    assert not auditoria.errors, [(error.code, error.message) for error in auditoria.errors]
    layout = doc.active_layout()
    assert layout.name == "CR-01", layout.name
    ventana, = [
        vp for vp in layout.query('VIEWPORT[layer=="VIEWPORTS"]') if vp.dxf.id > 1
    ]
    assert math.isclose(ventana.dxf.height / ventana.dxf.view_height, 1000 / escala,
                        rel_tol=0, abs_tol=1e-6)
    cajetin, = layout.query('INSERT[name=="CAJETIN_FRAVA"]')
    assert sorted(a.dxf.tag for a in cajetin.attribs) == sorted(
        ["PROYECTO", "CONTENIDO", "ELABORADO", "ESCALA", "LAMINA", "FECHA"]
    )

    modelo = doc.modelspace()
    hay_junta = bool(layout.query('*[layer=="C-CANL-JNTA"]'))
    assert hay_junta == (caso in {"A", "C", "F", "I"})
    if caso in {"B", "G"}:
        assert not modelo.query('*[layer=="C-CANL-REVS"]')
        assert not modelo.query('*[layer=="C-CANL-HTCH"]')
        assert len(modelo.query('LWPOLYLINE[layer=="C-TOPO-EXST"]')) == 3
    if caso == "I":
        assert cajetin.get_attrib_text("CONTENIDO") == "SECCIÓN TÍPICA DE CANAL PARABÓLICO · CONCRETO"
        cotas = [texto.dxf.text for texto in modelo.query('TEXT[layer=="C-ANNO-DIMS"]')]
        assert any(texto.startswith("x² = 2p·y, p = ") for texto in cotas)
        assert not any(texto.startswith(("b =", "1 :")) for texto in cotas)
    limites = bbox.extents(modelo)
    centro = ventana.dxf.view_center_point
    semialto = ventana.dxf.view_height / 2
    semiancho = semialto * ventana.dxf.width / ventana.dxf.height
    assert limites.has_data
    for minimo, maximo, coordenada, semilado in zip(
        limites.extmin, limites.extmax, centro, (semiancho, semialto)
    ):
        assert coordenada - semilado - 1e-6 <= minimo <= maximo <= coordenada + semilado + 1e-6, (
            caso, minimo, maximo, coordenada, semilado
        )

    png = ruta.with_suffix(".png")
    matplotlib.qsave(layout, png, bg="#FFFFFF", dpi=150)
    print(f"Caso {caso}: CR-01 a 1:{escala}, auditoría sin errores, modelo dentro de la ventana; {png.relative_to(APP)}")


def main():
    SALIDA.mkdir(exist_ok=True)
    casos = json.loads(subprocess.check_output(["node", "-e", GENERAR], cwd=APP, text=True))
    for caso, datos in casos.items():
        (SALIDA / f"caso_{caso}.dxf").write_text(datos["dxf"], encoding="utf-8")
        validar(caso, datos["escala"])


if __name__ == "__main__":
    main()
