"""Contraste de textos y líneas de los DXF sobre el fondo oscuro de AutoCAD y sobre papel blanco.

Uso:  python3 tools/validar_color_dxf.py [app ...]     (desde la raíz; sin argumentos, las diez apps)
El color 7 es blanco sobre fondo oscuro y negro sobre blanco. Un true color no se adapta.
Cada texto se compara con el relleno que tiene debajo o, si no hay, con el fondo. En una línea basta
con que se distinga de uno de sus dos lados.
"""
import collections
import os
from pathlib import Path
import subprocess
import sys
import tempfile

import ezdxf
from ezdxf import bbox
from ezdxf.colors import aci2rgb, int2rgb

RAIZ = Path(__file__).resolve().parents[1]
APPS = "canal agua vial pavimento muro zapata columna viga losa mezclas".split()
OSCURO, BLANCO = (33, 40, 48), (255, 255, 255)
MIN_TEXTO, MIN_LINEA = 2.5, 1.8


def luminancia(rgb):
    c = [v / 255 for v in rgb]
    r, g, b = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
    return .2126 * r + .7152 * g + .0722 * b


def contraste(a, b):
    a, b = sorted((luminancia(a), luminancia(b)))
    return (b + .05) / (a + .05)


def color(e, doc, fondo):
    if e.dxf.hasattr("true_color"):
        return tuple(int2rgb(e.dxf.true_color))
    aci = e.dxf.get("color", 256)
    if aci == 256:
        if e.dxf.layer not in doc.layers:
            return BLANCO if fondo == OSCURO else (0, 0, 0)
        capa = doc.layers.get(e.dxf.layer)
        if capa.dxf.hasattr("true_color"):
            return tuple(int2rgb(capa.dxf.true_color))
        aci = abs(capa.dxf.color)
    if aci in (0, 7):
        return BLANCO if fondo == OSCURO else (0, 0, 0)
    return tuple(aci2rgb(aci))


def dentro(p, anillos):
    x, y = p
    r = False
    for a in anillos:
        for (x1, y1), (x2, y2) in zip(a, a[1:] + a[:1]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                r = not r
    return r


def anillos(h):
    r = []
    for camino in h.paths:
        if hasattr(camino, "vertices"):
            r.append([(v[0], v[1]) for v in camino.vertices])
    return r


def segmentos(e):
    if e.dxftype() == "LINE":
        return [(tuple(e.dxf.start)[:2], tuple(e.dxf.end)[:2])]
    p = [(x, y) for x, y in e.get_points("xy")]
    return list(zip(p, p[1:] + (p[:1] if e.closed else [])))


def revisar(doc, espacio, fondo):
    fallas = collections.Counter()
    rellenos = []

    def debajo(p):
        for (x0, y0, x1, y1), a, c in reversed(rellenos):
            if x0 <= p[0] <= x1 and y0 <= p[1] <= y1 and dentro(p, a):
                return c
        return fondo

    entidades = []
    for e in espacio:
        entidades += list(e.virtual_entities()) + list(e.attribs) if e.dxftype() == "INSERT" else [e]
    for e in entidades:
        t = e.dxftype()
        if e.dxf.layer not in doc.layers:
            fallas["capa sin declarar", e.dxf.layer, ""] += 1
        if t == "HATCH":
            a = anillos(e)
            v = [p for r in a for p in r]
            if v and e.dxf.solid_fill:
                xs, ys = zip(*v)
                rellenos.append(((min(xs), min(ys), max(xs), max(ys)), a, color(e, doc, fondo)))
        elif t in ("TEXT", "ATTRIB") and e.dxf.text.strip():
            caja = bbox.extents([e], fast=True)
            if caja.has_data and contraste(color(e, doc, fondo), debajo(tuple(caja.center)[:2])) < MIN_TEXTO:
                fallas["texto", e.dxf.layer, e.dxf.text[:30]] += 1
        elif t in ("LINE", "LWPOLYLINE") and e.dxf.layer != "VIEWPORTS":
            c = color(e, doc, fondo)
            mal = 0
            s = segmentos(e)
            for (x1, y1), (x2, y2) in s:
                largo = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** .5
                if not largo:
                    continue
                n = (-(y2 - y1) / largo * 1e-4 * max(1, largo), (x2 - x1) / largo * 1e-4 * max(1, largo))
                m = ((x1 + x2) / 2, (y1 + y2) / 2)
                lados = [debajo((m[0] + k * n[0], m[1] + k * n[1])) for k in (1, -1)]
                # Las aristas interiores de un sólido sombreado no se juzgan, salvo en color 7.
                if fondo not in lados and e.dxf.hasattr("true_color"):
                    continue
                mal += all(contraste(c, lado) < MIN_LINEA for lado in lados)
            if s and mal > len(s) / 2:
                fallas["línea", e.dxf.layer, str(c)] += 1
    return fallas


def main():
    total = 0
    for app in sys.argv[1:] or APPS:
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(["npm", "test"], cwd=RAIZ / f"apps/frava-{app}", capture_output=True, env={
                **os.environ, "CAPTURA_DXF": tmp, "NODE_OPTIONS": f"--require {RAIZ / 'tools/captura_dxf.js'}"})
            rutas = sorted(Path(tmp).glob("*.dxf"))
            por_app, malos = collections.Counter(), 0
            for ruta in rutas:
                doc = ezdxf.readfile(ruta)
                f = revisar(doc, doc.modelspace(), OSCURO) + revisar(doc, doc.modelspace(), BLANCO)
                f += revisar(doc, doc.active_layout(), BLANCO)
                malos += bool(f)
                por_app += f
            print(f"{app}: {len(rutas)} DXF, {malos} con fallas")
            if not rutas and app != "mezclas":
                print(f"FALLA {app}: no se capturó ningún DXF")
                total += 1
            for k, n in por_app.most_common(8):
                print("   ", n, *k, sep=" · ")
            total += malos
    print(f"{total} fallas")
    return bool(total)


if __name__ == "__main__":
    sys.exit(main())
