# -*- coding: utf-8 -*-
"""
Planilla 2026 — Zapata aislada céntrica de hormigón armado.

Flujo integrado:  datos (Excel) -> cálculo ACI 318-19/25 (SI) -> memoria (Excel)
                  -> lámina DXF R2010 A3 a 1:25 con cajetín por atributos -> PNG de control.

Uso:
    python zapata_aislada.py                       # usa datos por defecto
    python zapata_aislada.py --xlsx datos.xlsx     # lee la hoja DATOS (columna A clave, B valor)
    python zapata_aislada.py --salida carpeta/

AVISO: prototipo de demostración. Las verificaciones siguen ACI 318-19 (sin cambios
de fondo en 318-25 para estas cláusulas según la investigación adjunta, a confirmar
contra el texto oficial). Un ingeniero responsable debe revisar el resultado.
"""
from __future__ import annotations

import argparse
import math
from dataclasses import dataclass, asdict
from datetime import date
from pathlib import Path

import ezdxf
from ezdxf.enums import TextEntityAlignment

# ----------------------------------------------------------------- lámina
ESCALA = 25                 # 1:25
UNIDAD_MODELO_MM = 1.0      # 1 unidad de modelspace = 1 mm
HOJA_MM = (420, 297)        # A3 horizontal
MARGEN_MM = 10
H_TEXTO_MM = 2.5            # texto normal ploteado
H_TITULO_MM = 3.5           # subtítulo ploteado

CAPAS = {                   # nombre NCS: (color ACI, linetype)
    "S-FNDN-CONC": (7, "CONTINUOUS"),   # contorno hormigón
    "S-FNDN-RBAR": (1, "CONTINUOUS"),   # armadura
    "S-COLS-CONC": (4, "CONTINUOUS"),   # pedestal / columna
    "S-GRID-CNTR": (6, "CENTER"),       # ejes
    "C-TOPO-EXST": (3, "DASHED"),       # nivel de terreno
    "S-ANNO-DIMS": (2, "CONTINUOUS"),   # cotas
    "S-ANNO-TEXT": (7, "CONTINUOUS"),   # textos
    "S-ANNO-TTLB": (5, "CONTINUOUS"),   # marco y cajetín
    "VIEWPORTS":   (8, "CONTINUOUS"),   # marcos de ventana (no plotear)
}


def h_modelo(h_mm: float) -> float:
    """Altura ploteada (mm de papel) -> unidades de modelspace (mm reales)."""
    return h_mm * ESCALA / UNIDAD_MODELO_MM


# ----------------------------------------------------------------- datos
@dataclass
class Datos:
    proyecto: str = "PROYECTO DEMOSTRATIVO"
    elemento: str = "Z-1"
    PD_kN: float = 600.0        # carga muerta de servicio
    PL_kN: float = 300.0        # carga viva de servicio
    qadm_kPa: float = 200.0     # presión admisible neta
    fc_MPa: float = 21.0        # f'c
    fy_MPa: float = 420.0       # fy
    c1_mm: float = 400.0        # columna dirección x
    c2_mm: float = 400.0        # columna dirección y
    h_mm: float = 500.0         # canto de zapata
    recub_mm: float = 75.0      # recubrimiento (hormigón contra terreno, ACI 20.5.1.3.1)
    db_mm: float = 16.0         # diámetro de barra
    Df_mm: float = 1500.0       # profundidad de fundación
    paso_mm: float = 50.0       # redondeo de dimensiones en planta


def leer_xlsx(ruta: Path) -> Datos:
    from openpyxl import load_workbook
    ws = load_workbook(ruta, data_only=True)["DATOS"]
    d = Datos()
    for clave, valor, *_ in ws.iter_rows(min_row=2, values_only=True):
        if clave and hasattr(d, clave) and valor is not None:
            tipo = type(getattr(d, clave))
            setattr(d, clave, tipo(valor))
    return d


# ----------------------------------------------------------------- cálculo
@dataclass
class Resultado:
    B_mm: float
    L_mm: float
    d_mm: float
    qu_kPa: float
    Pu_kN: float
    # punzonamiento
    bo_mm: float
    lambda_s: float
    Vu2_kN: float
    phiVc2_kN: float
    # corte una dirección
    Vu1_kN: float
    phiVc1_kN: float
    # flexión
    Mu_kNm: float
    As_req_mm2: float
    As_min_mm2: float
    n_barras: int
    sep_mm: float
    ok: bool
    notas: list


PHI_V = 0.75
PHI_M = 0.90


def calcular(d: Datos) -> Resultado:
    notas = []
    P = d.PD_kN + d.PL_kN
    Pu = max(1.4 * d.PD_kN, 1.2 * d.PD_kN + 1.6 * d.PL_kN)        # ACI 318 5.3.1
    A_req = P / d.qadm_kPa * 1e6                                    # mm2
    B = math.ceil(math.sqrt(A_req) / d.paso_mm) * d.paso_mm
    L = B
    qu = Pu / (B * L) * 1e6                                         # kPa
    dd = d.h_mm - d.recub_mm - d.db_mm                              # canto útil medio
    sfc = min(math.sqrt(d.fc_MPa), 8.3)                             # ACI 22.5.3.1

    # --- punzonamiento (ACI 318-19 22.6.5.2, con factor de tamaño λs 22.5.5.1.3)
    bo = 2 * (d.c1_mm + dd) + 2 * (d.c2_mm + dd)
    lam_s = min(1.0, math.sqrt(2 / (1 + 0.004 * dd)))
    beta = max(d.c1_mm, d.c2_mm) / min(d.c1_mm, d.c2_mm)
    alfa_s = 40
    vc = min(0.33 * lam_s * sfc,
             0.17 * (1 + 2 / beta) * lam_s * sfc,
             0.083 * (2 + alfa_s * dd / bo) * lam_s * sfc)          # MPa
    phiVc2 = PHI_V * vc * bo * dd / 1e3                              # kN
    A_crit = (d.c1_mm + dd) * (d.c2_mm + dd)
    Vu2 = qu * (B * L - A_crit) / 1e6
    notas.append("λs aplicado de forma conservadora en punzonamiento.")

    # --- flexión en cara de columna (ACI 13.2.7.1)
    vuelo = (L - d.c1_mm) / 2
    Mu = qu * B * vuelo ** 2 / 2 / 1e9                               # kN·m
    Mu_Nmm = Mu * 1e6
    # As de bloque rectangular: Mu = φ As fy (d - a/2), a = As fy / (0.85 f'c B)
    k = 0.85 * d.fc_MPa * B
    disc = 1 - 2 * Mu_Nmm / (PHI_M * k * dd ** 2)
    if disc < 0:
        raise ValueError("Sección insuficiente a flexión: aumentar h.")
    As_req = k * dd / d.fy_MPa * (1 - math.sqrt(disc))
    As_min = 0.0018 * B * d.h_mm                                     # ACI 7.6.1.1 / 8.6.1.1
    As = max(As_req, As_min)
    a_bar = math.pi * d.db_mm ** 2 / 4
    n = math.ceil(As / a_bar)
    sep = (B - 2 * d.recub_mm - d.db_mm) / (n - 1)
    sep_max = min(3 * d.h_mm, 450)                                   # ACI 8.7.2.2 / 7.7.2.3
    if sep > sep_max:
        n = math.ceil((B - 2 * d.recub_mm - d.db_mm) / sep_max) + 1
        sep = (B - 2 * d.recub_mm - d.db_mm) / (n - 1)
        notas.append(f"Nº de barras gobernado por separación máxima {sep_max:.0f} mm.")
    As_prov = n * a_bar
    rho_w = As_prov / (B * dd)

    # --- corte en una dirección a d de la cara (ACI 22.5.5.1, sin Av,min -> ec. c)
    x1 = vuelo - dd
    Vu1 = max(0.0, qu * B * x1 / 1e6)
    vc1 = 0.66 * lam_s * rho_w ** (1 / 3) * sfc
    vc1 = min(vc1, 0.42 * sfc)
    phiVc1 = PHI_V * vc1 * B * dd / 1e3

    ok = Vu2 <= phiVc2 and Vu1 <= phiVc1
    if not ok:
        notas.append("NO CUMPLE corte: aumentar canto h y recalcular.")
    return Resultado(B, L, dd, qu, Pu, bo, lam_s, Vu2, phiVc2, Vu1, phiVc1,
                     Mu, As_req, As_min, n, sep, ok, notas)


def dimensionar(d: Datos, max_iter: int = 30) -> tuple[Datos, Resultado]:
    """Aumenta h en 50 mm hasta cumplir corte (lo que haría el ingeniero a mano)."""
    for _ in range(max_iter):
        r = calcular(d)
        if r.ok:
            return d, r
        d.h_mm += 50
    raise RuntimeError("No converge: revisar datos.")


# ----------------------------------------------------------------- Excel
def escribir_xlsx(d: Datos, r: Resultado, ruta: Path) -> None:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill

    wb = Workbook()
    ws = wb.active
    ws.title = "DATOS"
    ws.append(["clave", "valor", "unidad / descripción"])
    unidades = {"PD_kN": "kN", "PL_kN": "kN", "qadm_kPa": "kPa", "fc_MPa": "MPa",
                "fy_MPa": "MPa", "c1_mm": "mm", "c2_mm": "mm", "h_mm": "mm (final)",
                "recub_mm": "mm", "db_mm": "mm", "Df_mm": "mm", "paso_mm": "mm"}
    for k, v in asdict(d).items():
        ws.append([k, v, unidades.get(k, "")])
    entrada = PatternFill("solid", fgColor="FFF2CC")
    for row in ws.iter_rows(min_row=2, min_col=2, max_col=2):
        row[0].fill = entrada

    wr = wb.create_sheet("RESULTADOS")
    wr.append(["magnitud", "valor", "unidad", "referencia"])
    filas = [
        ("B = L", r.B_mm, "mm", "P/qadm"),
        ("d (canto útil)", r.d_mm, "mm", ""),
        ("Pu", r.Pu_kN, "kN", "ACI 318 5.3.1"),
        ("qu", r.qu_kPa, "kPa", ""),
        ("bo", r.bo_mm, "mm", "ACI 22.6.4"),
        ("λs", r.lambda_s, "-", "ACI 22.5.5.1.3"),
        ("Vu punzonamiento", r.Vu2_kN, "kN", ""),
        ("φVc punzonamiento", r.phiVc2_kN, "kN", "ACI 22.6.5.2"),
        ("Vu una dirección", r.Vu1_kN, "kN", ""),
        ("φVc una dirección", r.phiVc1_kN, "kN", "ACI 22.5.5.1(c)"),
        ("Mu cara columna", r.Mu_kNm, "kN·m", "ACI 13.2.7.1"),
        ("As requerida", r.As_req_mm2, "mm²", ""),
        ("As mínima", r.As_min_mm2, "mm²", "0.0018 Ag"),
        ("Barras por dirección", r.n_barras, "u", f"Ø{d.db_mm:.0f}"),
        ("Separación", r.sep_mm, "mm", ""),
        ("Verificación", "CUMPLE" if r.ok else "NO CUMPLE", "", ""),
    ]
    for f in filas:
        wr.append([f[0], round(f[1], 2) if isinstance(f[1], float) else f[1], f[2], f[3]])
    for n in r.notas:
        wr.append(["nota", n])
    for hoja in (ws, wr):
        for c in hoja[1]:
            c.font = Font(bold=True)
        hoja.column_dimensions["A"].width = 26
        hoja.column_dimensions["B"].width = 16
        hoja.column_dimensions["C"].width = 14
        hoja.column_dimensions["D"].width = 22
    wb.save(ruta)


# ----------------------------------------------------------------- DXF
def nuevo_documento():
    doc = ezdxf.new("R2010", setup=True)
    doc.units = 4                                  # 4 = milímetros
    for nombre, (color, lt) in CAPAS.items():
        doc.layers.add(nombre, color=color, linetype=lt)
    doc.layers.get("VIEWPORTS").dxf.plot = 0       # no plotear marcos
    ds = doc.dimstyles.new("COTA_1_25")
    ds.dxf.dimscale = ESCALA                       # cotas legibles a 1:25
    ds.dxf.dimtxt = H_TEXTO_MM
    ds.dxf.dimasz = 2.0
    ds.dxf.dimexo = 1.0
    ds.dxf.dimexe = 1.5
    ds.dxf.dimgap = 0.8
    ds.dxf.dimdec = 0
    ds.dxf.dimtad = 1
    ds.dxf.dimtsz = 1.0                            # trazo oblicuo (arquitectónico)
    ds.dxf.dimclrd = 2
    ds.dxf.dimclre = 2
    return doc


def _texto(msp, s, pos, h_mm=H_TEXTO_MM, capa="S-ANNO-TEXT", align=TextEntityAlignment.LEFT):
    msp.add_text(s, height=h_modelo(h_mm), dxfattribs={"layer": capa, "style": "OpenSans"}
                 ).set_placement(pos, align=align)


def _rect(msp, x0, y0, x1, y1, capa):
    msp.add_lwpolyline([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], close=True,
                       dxfattribs={"layer": capa})


def dibujar_modelo(doc, d: Datos, r: Resultado):
    """Geometría a escala real (mm). Planta centrada en (0,0); corte desplazado en x."""
    msp = doc.modelspace()
    B, L, h = r.B_mm, r.L_mm, d.h_mm
    c1, c2, rc, db = d.c1_mm, d.c2_mm, d.recub_mm, d.db_mm
    dim = dict(dimstyle="COTA_1_25", dxfattribs={"layer": "S-ANNO-DIMS"})
    off = h_modelo(8)                              # 8 mm de papel entre cota y pieza

    # ---------------- PLANTA
    _rect(msp, -B / 2, -L / 2, B / 2, L / 2, "S-FNDN-CONC")
    _rect(msp, -c1 / 2, -c2 / 2, c1 / 2, c2 / 2, "S-COLS-CONC")
    msp.add_hatch(color=4, dxfattribs={"layer": "S-COLS-CONC"}).paths.add_polyline_path(
        [(-c1 / 2, -c2 / 2), (c1 / 2, -c2 / 2), (c1 / 2, c2 / 2), (-c1 / 2, c2 / 2)], is_closed=True)
    ext = h_modelo(5)
    msp.add_line((-B / 2 - ext, 0), (B / 2 + ext, 0), dxfattribs={"layer": "S-GRID-CNTR"})
    msp.add_line((0, -L / 2 - ext), (0, L / 2 + ext), dxfattribs={"layer": "S-GRID-CNTR"})
    # parrilla de barras (líneas de eje de barra)
    x_ini = -B / 2 + rc + db / 2
    for i in range(r.n_barras):
        x = x_ini + i * r.sep_mm
        msp.add_line((x, -L / 2 + rc), (x, L / 2 - rc), dxfattribs={"layer": "S-FNDN-RBAR"})
        msp.add_line((-B / 2 + rc, x), (B / 2 - rc, x), dxfattribs={"layer": "S-FNDN-RBAR"})
    msp.add_linear_dim(base=(0, -L / 2 - off), p1=(-B / 2, -L / 2), p2=(B / 2, -L / 2), **dim).render()
    msp.add_linear_dim(base=(-B / 2 - off, 0), p1=(-B / 2, -L / 2), p2=(-B / 2, L / 2),
                       angle=90, **dim).render()
    _texto(msp, "PLANTA", (0, L / 2 + h_modelo(10)), H_TITULO_MM,
           align=TextEntityAlignment.BOTTOM_CENTER)
    _texto(msp, f"{r.n_barras} %%c{db:.0f} c/{r.sep_mm / 10:.1f} cm (ambas direcciones)",
           (0, -L / 2 - h_modelo(18)), align=TextEntityAlignment.TOP_CENTER)

    # ---------------- CORTE A-A (desplazado)
    X0 = B + h_modelo(45)                          # separación entre vistas
    y_base = -L / 2 + h_modelo(12)                 # fondo de zapata
    xs0, xs1 = X0 - B / 2, X0 + B / 2
    _rect(msp, xs0, y_base, xs1, y_base + h, "S-FNDN-CONC")
    # pedestal hasta terreno
    y_tn = y_base + d.Df_mm
    _rect(msp, X0 - c1 / 2, y_base + h, X0 + c1 / 2, y_tn + h_modelo(10), "S-COLS-CONC")
    msp.add_line((xs0 - h_modelo(10), y_tn), (X0 - c1 / 2, y_tn), dxfattribs={"layer": "C-TOPO-EXST"})
    msp.add_line((X0 + c1 / 2, y_tn), (xs1 + h_modelo(10), y_tn), dxfattribs={"layer": "C-TOPO-EXST"})
    _texto(msp, "N.T.N.", (xs1 + h_modelo(2), y_tn + h_modelo(1.5)))
    # hormigón pobre 50 mm
    _rect(msp, xs0, y_base - 50, xs1, y_base, "S-FNDN-CONC")
    # armadura inferior: barra con ganchos y puntos de barras perpendiculares
    yb = y_base + rc + db / 2
    gancho = 12 * db
    msp.add_lwpolyline([(xs0 + rc, yb + gancho), (xs0 + rc, yb), (xs1 - rc, yb), (xs1 - rc, yb + gancho)],
                       dxfattribs={"layer": "S-FNDN-RBAR", "const_width": db})
    for i in range(r.n_barras):
        x = xs0 + rc + db / 2 + i * r.sep_mm
        msp.add_circle((x, yb + db), db / 2, dxfattribs={"layer": "S-FNDN-RBAR"})
    msp.add_line((X0, y_base - h_modelo(5)), (X0, y_tn + h_modelo(14)), dxfattribs={"layer": "S-GRID-CNTR"})
    msp.add_linear_dim(base=(X0, y_base - 50 - off), p1=(xs0, y_base - 50), p2=(xs1, y_base - 50), **dim).render()
    msp.add_linear_dim(base=(xs1 + off, 0), p1=(xs1, y_base), p2=(xs1, y_base + h), angle=90, **dim).render()
    msp.add_linear_dim(base=(xs0 - off, 0), p1=(xs0, y_base), p2=(xs0, y_tn), angle=90, **dim).render()
    _texto(msp, "CORTE A-A", (X0, y_tn + h_modelo(16)), H_TITULO_MM,
           align=TextEntityAlignment.BOTTOM_CENTER)
    _texto(msp, "H° pobre e=5 cm", (X0, y_base - 50 - h_modelo(18)), align=TextEntityAlignment.TOP_CENTER)

    # centro y extensión de lo dibujado (para el viewport)
    xmin, xmax = -B / 2 - h_modelo(25), xs1 + h_modelo(25)
    ymin = min(-L / 2, y_base) - h_modelo(30)
    ymax = max(L / 2, y_tn) + h_modelo(25)
    return ((xmin + xmax) / 2, (ymin + ymax) / 2), (xmax - xmin, ymax - ymin)


def cajetin(doc, ancho=180, alto=32):
    blk = doc.blocks.new(name="CAJETIN")
    cap = {"layer": "S-ANNO-TTLB"}
    blk.add_lwpolyline([(0, 0), (ancho, 0), (ancho, alto), (0, alto)], close=True, dxfattribs=cap)
    blk.add_line((0, alto / 2), (ancho, alto / 2), dxfattribs=cap)
    for x in (ancho * 0.45, ancho * 0.7):
        blk.add_line((x, 0), (x, alto / 2), dxfattribs=cap)
    campos = [("PROYECTO", 3, alto / 2 + 9, 3.0), ("CONTENIDO", 3, alto / 2 + 3, 2.5),
              ("LAMINA", 3, 5, 2.5), ("ESCALA", ancho * 0.45 + 3, 5, 2.5),
              ("FECHA", ancho * 0.7 + 3, 5, 2.5)]
    for tag, x, y, hh in campos:
        blk.add_attdef(tag, (x, y), height=hh, dxfattribs={**cap, "style": "OpenSans"})


def crear_lamina(doc, d: Datos, r: Resultado, centro, extension):
    psp = doc.layouts.new("EST-01")
    psp.page_setup(size=HOJA_MM, margins=(MARGEN_MM,) * 4, units="mm")
    au, hu = HOJA_MM[0] - 2 * MARGEN_MM, HOJA_MM[1] - 2 * MARGEN_MM
    cap = {"layer": "S-ANNO-TTLB"}
    psp.add_lwpolyline([(0, 0), (au, 0), (au, hu), (0, hu)], close=True,
                       dxfattribs={**cap, "const_width": 0.5})

    # ventana: tamaño en papel = extensión del modelo / escala
    w_mm = extension[0] / ESCALA / UNIDAD_MODELO_MM
    h_mm = extension[1] / ESCALA / UNIDAD_MODELO_MM
    alto_caj = 32
    cx, cy = 8 + w_mm / 2, alto_caj + 8 + (hu - alto_caj - 8) / 2
    view_height = h_mm * ESCALA * UNIDAD_MODELO_MM   # escala = h_papel / view_height
    vp = psp.add_viewport(center=(cx, cy), size=(w_mm, h_mm), view_center_point=centro,
                          view_height=view_height, dxfattribs={"layer": "VIEWPORTS"})
    vp.dxf.flags |= 16384                            # bloquear zoom de la ventana

    # cuadro de notas a la derecha de la ventana
    xn = 8 + w_mm + 8
    yn = hu - 10
    notas = [
        "NOTAS GENERALES",
        f"1. Hormigón f'c = {d.fc_MPa:.0f} MPa; acero fy = {d.fy_MPa:.0f} MPa.",
        f"2. Recubrimiento libre {d.recub_mm:.0f} mm (hormigón contra terreno).",
        f"3. Presión admisible neta qa = {d.qadm_kPa:.0f} kPa (verificar en obra).",
        f"4. Cargas: PD = {d.PD_kN:.0f} kN, PL = {d.PL_kN:.0f} kN, Pu = {r.Pu_kN:.0f} kN.",
        f"5. Punzonamiento: Vu = {r.Vu2_kN:.0f} kN <= phiVc = {r.phiVc2_kN:.0f} kN.",
        f"6. Corte 1 dir.: Vu = {r.Vu1_kN:.0f} kN <= phiVc = {r.phiVc1_kN:.0f} kN.",
        f"7. Mu = {r.Mu_kNm:.0f} kN·m; As = {r.n_barras} %%c{d.db_mm:.0f} por dirección.",
        "8. Cotas en milímetros. Diseño según ACI 318-19.",
        "9. Lámina generada por código: revisar y firmar.",
    ]
    for i, linea in enumerate(notas):
        psp.add_text(linea, height=H_TITULO_MM if i == 0 else H_TEXTO_MM,
                     dxfattribs={"layer": "S-ANNO-TEXT", "style": "OpenSans"}
                     ).set_placement((xn, yn - i * 6), align=TextEntityAlignment.LEFT)

    psp.add_blockref("CAJETIN", (au - 182, 2), dxfattribs=cap).add_auto_attribs({
        "PROYECTO": d.proyecto,
        "CONTENIDO": f"ZAPATA AISLADA {d.elemento} - PLANTA Y CORTE",
        "LAMINA": "EST-01",
        "ESCALA": f"1:{ESCALA}",
        "FECHA": date.today().strftime("%d-%m-%Y"),
    })
    return psp, view_height, h_mm


def generar(d: Datos, salida: Path) -> dict:
    salida.mkdir(parents=True, exist_ok=True)
    d, r = dimensionar(d)
    escribir_xlsx(d, r, salida / f"zapata_{d.elemento}.xlsx")

    doc = nuevo_documento()
    centro, ext = dibujar_modelo(doc, d, r)
    cajetin(doc)
    psp, vh, h_vp = crear_lamina(doc, d, r, centro, ext)
    escala_real = vh / h_vp
    assert abs(escala_real - ESCALA) < 1e-6, escala_real
    auditor = doc.audit()
    if auditor.has_errors:
        for e in auditor.errors:
            print(e)
        raise SystemExit("DXF con errores estructurales")
    dxf = salida / f"zapata_{d.elemento}.dxf"
    doc.saveas(dxf)
    try:                                           # DWG solo si ODA File Converter está instalado
        from ezdxf.addons import odafc
        if odafc.is_installed():
            odafc.export_dwg(doc, str(dxf.with_suffix(".dwg")), version="R2018")
    except Exception as exc:                       # el DXF queda como salida garantizada
        print("DWG no generado:", exc)
    return {"datos": d, "resultado": r, "dxf": dxf}


def render_png(dxf: Path, png: Path, layout="EST-01"):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from ezdxf.addons.drawing import RenderContext, Frontend
    from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
    doc = ezdxf.readfile(dxf)
    fig = plt.figure(figsize=(HOJA_MM[0] / 25.4, HOJA_MM[1] / 25.4))
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_facecolor("white")
    Frontend(RenderContext(doc), MatplotlibBackend(ax)).draw_layout(doc.layouts.get(layout), finalize=True)
    fig.savefig(png, dpi=150, facecolor="white")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--xlsx", type=Path)
    ap.add_argument("--salida", type=Path, default=Path("salida"))
    a = ap.parse_args()
    datos = leer_xlsx(a.xlsx) if a.xlsx else Datos()
    out = generar(datos, a.salida)
    r = out["resultado"]
    print(f"B=L={r.B_mm:.0f} mm  h={out['datos'].h_mm:.0f} mm  {r.n_barras} Ø{out['datos'].db_mm:.0f} c/{r.sep_mm:.0f} mm")
    render_png(out["dxf"], out["dxf"].with_suffix(".png"))
    print("ok:", out["dxf"])
