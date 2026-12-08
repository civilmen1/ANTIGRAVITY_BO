"""Audita y renderiza cada hoja DXF de los casos de aducción."""
from itertools import combinations
import json
from pathlib import Path
import subprocess

import ezdxf
from ezdxf import bbox
from ezdxf.addons.drawing import matplotlib

APP = Path(__file__).resolve().parents[1]
SALIDA = APP / "tools" / "salida"


def validar(ruta, escala_h, escala_v):
    doc = ezdxf.readfile(ruta)
    auditoria = doc.audit()
    assert not auditoria.errors, [(error.code, error.message) for error in auditoria.errors]
    layout = doc.active_layout()
    cajetin, = layout.query('INSERT[name=="CAJETIN_FRAVA"]')
    assert cajetin.get_attrib_text("ESCALA") == f"H 1:{escala_h} · V 1:{escala_v}"
    ventanas = [vp for vp in layout.query("VIEWPORT") if vp.dxf.id > 1]
    assert ventanas
    entidades = list(doc.modelspace())
    assert entidades
    asignadas = set()
    for vp in ventanas:
        px, py, _ = vp.dxf.center
        assert 0 <= px - vp.dxf.width / 2 <= px + vp.dxf.width / 2 <= 400
        assert 0 <= py - vp.dxf.height / 2 <= py + vp.dxf.height / 2 <= 277
        cx, cy, _ = vp.dxf.view_center_point
        semialto = vp.dxf.view_height / 2
        semiancho = semialto * vp.dxf.width / vp.dxf.height
        assert abs(vp.dxf.view_height / vp.dxf.height - escala_h / 1000) < 1e-8
        for entidad in entidades:
            caja = bbox.extents([entidad])
            if not caja.has_data or not cx - semiancho <= caja.center.x <= cx + semiancho:
                continue
            assert entidad not in asignadas
            asignadas.add(entidad)
            for eje, (centro, semi) in enumerate(((cx, semiancho), (cy, semialto))):
                assert centro - semi - 1e-6 <= caja.extmin[eje] <= caja.extmax[eje] <= centro + semi + 1e-6, (
                    ruta.name, entidad.dxftype(), entidad.dxf.get("text") if entidad.dxftype() == "TEXT" else entidad.dxf.layer,
                    eje, caja.extmin[eje], caja.extmax[eje], centro - semi, centro + semi,
                )
    assert asignadas == set(entidades)
    # Las nueve divisiones horizontales de la guitarra abarcan casi toda la ventana.
    divisiones = []
    for linea in doc.modelspace().query("LWPOLYLINE"):
        puntos = list(linea.get_points("xy"))
        if len(puntos) == 2 and puntos[0][1] == puntos[1][1] and puntos[1][0] - puntos[0][0] > 1.9 * semiancho:
            divisiones.append(puntos[0][1])
    assert len(divisiones) == 9, (ruta.name, divisiones)
    cajas = []
    for rotulo in doc.modelspace().query("TEXT"):
        caja = bbox.extents([rotulo])
        if min(divisiones) <= caja.center.y <= max(divisiones):
            cajas.append((rotulo.dxf.text, caja))
    assert len(cajas) > 8, ruta.name
    for (a, caja_a), (b, caja_b) in combinations(cajas, 2):
        assert not caja_a.has_overlap(caja_b), (ruta.name, a, b)
    png = ruta.with_suffix(".png")
    matplotlib.qsave(layout, png, bg="#FFFFFF", dpi=150)
    print(f"{ruta.stem}: auditoría sin errores, dibujo dentro de la ventana, {png.relative_to(APP)}")


def main():
    SALIDA.mkdir(exist_ok=True)
    casos = json.loads(subprocess.check_output(["node", "tools/casos_agua.js"], cwd=APP, text=True))
    for datos in casos:
        ruta = SALIDA / f'{datos["caso"]}_{datos["codigo"]}.dxf'
        ruta.write_text(datos["dxf"], encoding="utf-8")
        validar(ruta, datos["escalaH"], datos["escalaV"])


if __name__ == "__main__":
    main()
