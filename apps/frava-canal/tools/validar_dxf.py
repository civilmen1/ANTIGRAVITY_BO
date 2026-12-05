"""Genera y verifica las láminas A3 de los casos de prueba."""
from itertools import combinations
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
const { calcularResalto } = require('./src/calc/resalto');
const { calcularAforo } = require('./src/calc/aforos');
const { calcularRemansoUI, INICIAL_REMANSO } = require('./src/ui/herramientas');
const { calcularToma } = require('./src/calc/tomas');
const { calcularRapida, calcularEscalonada, calcularCaidaVertical } = require('./src/calc/rapidas');
const planos = require('./src/draw/planos');
const salidas = Object.fromEntries(Object.entries(casos).map(([caso, entrada]) =>
  [caso, { ...dxfLamina(calcularCanal(entrada)), lamina: 'CR-01' }]));
for (const [caso, modulo, resultado, lamina] of [
  ['Resalto', 'Resalto', calcularResalto({ seccion: 'rectangular', dims: { b: 2 }, Q: 5, y1: 0.4 }), 'RE-01'],
  ['Remanso', 'Remanso', calcularRemansoUI(INICIAL_REMANSO), 'RM-01'],
  ['Aforo', 'Aforo', calcularAforo({ tipo: 'francis', L: 1, h: 0.2 }), 'AF-01'],
  ['Compuerta', 'Aforo', calcularAforo({ tipo: 'compuerta', b: 2, y1: 1.5, a: 0.2 }), 'AF-01'],
  ['Orificio', 'Aforo', calcularAforo({ tipo: 'orificio', diametro: 0.2, h: 0.4 }), 'AF-01'],
  ['OrificioRect', 'Aforo', calcularAforo({ tipo: 'orificio', forma: 'rectangular', ancho: 0.3,
    alto: 0.15, h: 0.4 }), 'AF-01'],
  ['Parshall', 'Aforo', calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.2 }), 'AF-01'],
  ['Thomson', 'Aforo', calcularAforo({ tipo: 'thomson', h: 0.3 }), 'AF-01'],
  ['FrancisConMuro', 'Aforo', calcularAforo({ tipo: 'francis', L: 1, h: 0.2, P: 0.5 }), 'AF-01'],
  ['ThomsonConMuro', 'Aforo', calcularAforo({ tipo: 'thomson', h: 0.3, P: 0.5 }), 'AF-01'],
  ['Creager', 'Aforo', calcularAforo({ tipo: 'creager', L: 10, h: 1, P: 4, Hd: 1 }), 'AF-01'],
  ['CrestaAncha', 'Aforo', calcularAforo({ tipo: 'crestaAncha', b: 2, Lc: 1, h: 0.30, P: 0.5 }), 'AF-01'],
  ['Lateral', 'Aforo', calcularAforo({ tipo: 'lateral', B: 2, P: 0.5, Q1: 2, y1: 1, L: 1, Cm: 0.6 }), 'AF-01'],
  ['TomaLateral', 'Toma', calcularToma({ tipo: 'lateral', Q: 2.8, H: 1, Z: 0.10, M: 2.037,
    K: 0.85, Vr: 0.218, Vc: 1, anchoCanal: 1.30, azud: { L: 40, P: 3, Qcrecida: 400, dn: 2.5 } }), 'TO-01'],
  ['TomaTirolesa', 'Toma', calcularToma({ tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20,
    mu: 0.62, b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20 }), 'TO-01'],
  ['TomaGaleria', 'Toma', calcularToma({ tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 20 }), 'TO-01'],
  ['RapidaLisa', 'Rapida', calcularRapida({ Q: 4.46, b: 2.5, n: 0.015, S0: 0.27,
    y0: 0.69, dx: 0.7164, longitud: 22 * 0.7164, cotaInicio: 300, dn: 1 }), 'RA-01'],
  ['RapidaEscalonada', 'Rapida', calcularEscalonada({ Q: 0.20583255, b: 0.6, h: 0.5,
    l: 0.6667, alturaTotal: 5 }), 'RA-01'],
  ['RapidaCaida', 'Rapida', calcularCaidaVertical({ Q: 1, b: 1, dz: 2 }), 'RA-01'],
]) {
  const { escala } = planos[`lamina${modulo}Html`](resultado);
  salidas[caso] = { escala, dxf: planos[`dxf${modulo}`](resultado), lamina };
}
console.log(JSON.stringify({ casos: salidas, zonaIsometrica: planos.ZONA_ISOMETRICA }));
"""


def comprobar_rotulos_separados(entidades):
    cajas = [(entidad.dxf.text, bbox.extents([entidad])) for entidad in entidades]
    for (a, caja_a), (b, caja_b) in combinations(cajas, 2):
        assert any(caja_a.extmax[eje] <= caja_b.extmin[eje]
                   or caja_b.extmax[eje] <= caja_a.extmin[eje] for eje in (0, 1)), (a, b)


def validar(caso, escala, lamina, zona_isometrica):
    ruta = SALIDA / f"caso_{caso}.dxf"
    doc = ezdxf.readfile(ruta)
    auditoria = doc.audit()
    assert not auditoria.errors, [(error.code, error.message) for error in auditoria.errors]
    layout = doc.active_layout()
    assert layout.name == lamina, layout.name
    ventana, = [
        vp for vp in layout.query('VIEWPORT[layer=="VIEWPORTS"]') if vp.dxf.id > 1
    ]
    escala_h = escala["escalaH"] if isinstance(escala, dict) else escala
    assert math.isclose(ventana.dxf.height / ventana.dxf.view_height, 1000 / escala_h,
                        rel_tol=0, abs_tol=1e-6)
    cajetin, = layout.query('INSERT[name=="CAJETIN_FRAVA"]')
    assert sorted(a.dxf.tag for a in cajetin.attribs) == sorted(
        ["PROYECTO", "CONTENIDO", "ELABORADO", "ESCALA", "LAMINA", "FECHA"]
    )

    assert cajetin.get_attrib_text("LAMINA") == lamina
    escala_texto = (f"H 1:{escala_h} · V 1:{escala['escalaV']}"
                    if isinstance(escala, dict) else f"1:{escala}")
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
        if lamina in {"TO-01", "RA-01"} and caso != "TomaGaleria":
            cuadro = {texto.dxf.text: texto for texto in layout.query("TEXT")
                      if texto.dxf.insert.x == 282 and texto.dxf.insert.y <= 251}
            adicionales = {
                "TomaLateral": ["Coeficiente M", "Coeficiente K", "Azud C / Ka (verif.)", "k contraído / Kc (sel.)"],
                "TomaTirolesa": ["L contraste (French)"],
            }.get(caso, [])
            assert set(adicionales) <= cuadro.keys()
            por_ordenada = {texto.dxf.insert.y: texto for texto in layout.query("TEXT")
                            if texto.dxf.insert.x == 394}
            destacados = [texto for nombre, texto in cuadro.items() if nombre.startswith("ALTURA DE MURO")]
            assert destacados
            for texto in [*destacados, *(cuadro[nombre] for nombre in adicionales)]:
                valor = por_ordenada[texto.dxf.insert.y]
                assert min(texto.dxf.height, valor.dxf.height) >= 2.6, (texto.dxf.text, valor.dxf.text)
        if caso == "Creager":
            ecuacion, = [
                texto.dxf.text for texto in layout.query("TEXT") if "Perfil WES:" in texto.dxf.text
            ]
            assert ecuacion.isascii()
            assert "x^ 1.85 = 2*Hd^ 0.85*y" in ecuacion

    modelo = doc.modelspace()
    assert all(e.dxf.linetype in doc.linetypes for e in modelo)
    if lamina in {"CR-01", "RE-01", "RM-01", "AF-01", "TO-01", "RA-01"}:
        assert "C-ANNO-ISOM" in doc.layers
        rellenos = modelo.query('HATCH[layer=="C-ANNO-ISOM"]')
        assert rellenos and all(entidad.dxf.solid_fill and entidad.rgb for entidad in rellenos)
        contornos = modelo.query('LWPOLYLINE[layer=="C-ANNO-ISOM"]')
        proyeccion = bbox.extents(contornos)
        assert proyeccion.has_data
        ancho, alto, _ = proyeccion.size * (1000 / escala_h)
        assert ancho >= 0.6 * zona_isometrica["ancho"] or alto >= 0.6 * zona_isometrica["alto"], (caso, ancho, alto)
        textos = modelo.query("TEXT")
        rotulos = [t.dxf.text for t in textos]
        for titulo in ("VISTA ISOMÉTRICA", "PLANTA", "CORTE A–A", "CORTE B–B"):
            assert any(texto.startswith(titulo) for texto in rotulos), titulo
        comprobar_rotulos_separados([
            t for t in textos if t.dxf.layer != "C-ANNO-ISOM"
            and (t.dxf.text.startswith(("A–A", "B–B", "C–C", "D–D", "Tc =")) or t.dxf.text == "Flujo")
        ])
        comprobar_rotulos_separados([
            t for t in textos if t.dxf.text.startswith(("H muro =", "BL =", "1 :"))
        ])
    if caso == "TomaGaleria":
        curva, = [
            list(linea.get_points("xy"))
            for linea in modelo.query('LWPOLYLINE[layer=="C-CANL-AGUA"]')
            if len(linea) == 21
        ]
        assert all(math.isclose(izq[1], der[1]) for izq, der in zip(curva, reversed(curva)))
        assert curva[10][1] < curva[0][1]
    if caso == "RapidaLisa":
        contornos = [
            list(linea.get_points("xy"))
            for linea in modelo.query('LWPOLYLINE[layer=="C-CANL-REVS"]')
            if len(linea) == 5 and linea[0][:2].tolist() == linea[-1][:2].tolist()
            and -42 < 1000 * linea[0][1] / escala_h < -18
        ]
        assert len(contornos) == 2
        assert all(poligono[1][1] > poligono[0][1] for poligono in contornos)
    hay_junta = bool(layout.query('*[layer=="C-CANL-JNTA"]'))
    assert hay_junta == (caso in {"A", "C", "F", "I"})
    if caso in {"B", "G"}:
        assert not modelo.query('*[layer=="C-CANL-HTCH"]')
        # La planta tiene contornos esquemáticos. Verifica el revestimiento en el corte.
        techo_corte = -50 * escala_h / 1000
        trazos_corte = [
            linea for linea in modelo.query("LWPOLYLINE")
            if max(y for _, y in linea.get_points("xy")) < techo_corte
        ]
        assert not any(linea.dxf.layer == "C-CANL-REVS" for linea in trazos_corte)
        assert sum(linea.dxf.layer == "C-TOPO-EXST" for linea in trazos_corte) == 3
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
    print(f"Caso {caso}: {lamina} a {escala_texto}, auditoría sin errores, modelo dentro de la ventana; {png.relative_to(APP)}")


def main():
    SALIDA.mkdir(exist_ok=True)
    datos_generados = json.loads(subprocess.check_output(["node", "-e", GENERAR], cwd=APP, text=True))
    for caso, datos in datos_generados["casos"].items():
        (SALIDA / f"caso_{caso}.dxf").write_text(datos["dxf"], encoding="utf-8")
        validar(caso, datos["escala"], datos["lamina"], datos_generados["zonaIsometrica"])


if __name__ == "__main__":
    main()
