"""Audita y renderiza cada hoja DXF de los casos de aducción, tanque y cámara rompe-presión."""
from itertools import combinations
import json
from pathlib import Path
import subprocess

import ezdxf
from ezdxf import bbox
from ezdxf.math import BoundingBox
from ezdxf.addons.drawing import matplotlib

APP = Path(__file__).resolve().parents[1]
SALIDA = APP / "tools" / "salida"


def validar(ruta, datos):
    tipo = datos["tipo"]
    assert tipo in ("aduccion", "obra"), tipo
    es_aduccion = tipo == "aduccion"
    if es_aduccion:
        escala = datos["escalaH"]
        texto_escala = f"H 1:{escala} · V 1:{datos['escalaV']}"
    else:
        escala = datos["escala"]
        texto_escala = f"1:{escala}"
    doc = ezdxf.readfile(ruta)
    auditoria = doc.audit()
    assert not auditoria.errors, [(error.code, error.message) for error in auditoria.errors]
    layout = doc.active_layout()
    cajetin, = layout.query('INSERT[name=="CAJETIN_FRAVA"]')
    assert cajetin.get_attrib_text("ESCALA") == texto_escala
    ventanas = [vp for vp in layout.query("VIEWPORT") if vp.dxf.id > 1]
    assert ventanas
    entidades = list(doc.modelspace())
    assert entidades
    asignadas = set()
    cajas_obra = []
    for vp in ventanas:
        px, py, _ = vp.dxf.center
        assert 0 <= px - vp.dxf.width / 2 <= px + vp.dxf.width / 2 <= 400
        assert 0 <= py - vp.dxf.height / 2 <= py + vp.dxf.height / 2 <= 277
        cx, cy, _ = vp.dxf.view_center_point
        semialto = vp.dxf.view_height / 2
        semiancho = semialto * vp.dxf.width / vp.dxf.height
        factor = vp.dxf.height / vp.dxf.view_height
        assert abs(1 / factor - escala / 1000) < 1e-8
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
            if not es_aduccion and entidad.dxftype() == "TEXT":
                caja_papel = BoundingBox(
                    (px + (x - cx) * factor, py + (y - cy) * factor)
                    for x, y, _ in (caja.extmin, caja.extmax)
                )
                cajas_obra.append((entidad.dxf.text, caja_papel))
    assert asignadas == set(entidades)
    if es_aduccion:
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
    else:
        cajas = cajas_obra
        rotulos_bloque = [e for e in cajetin.virtual_entities() if e.dxftype() == "TEXT"]
        for rotulo in [*layout.query("TEXT"), *cajetin.attribs, *rotulos_bloque]:
            if rotulo.dxf.text.strip():
                caja = bbox.extents([rotulo])
                assert caja.has_data, (ruta.name, rotulo.dxf.text)
                cajas.append((rotulo.dxf.text, caja))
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
        validar(ruta, datos)


if __name__ == "__main__":
    main()
