#!/usr/bin/env python3
"""Validador independiente de la lámina y de la planilla de aceros de FRAVA Columna (tarea 104).
Lo escribe Claude; Codex no lo modifica.

Comprueba:
  - la lámina A3 con las reglas comunes de apps/frava-vial/tools/validar_planos_vial.py (R2010, cajetín, escalas
    normalizadas, texto ≥ 2.0 mm, grosores ISO 128, sin solapes), con cajetín «Indicadas» y un rótulo de escala por
    ventana;
  - la sección con sus barras y su estribo, el diagrama de interacción y la vista isométrica contra
    validar_columna.py;
  - la planilla de aceros en CSV.

Contrato: `node tools/planos_columna.js entrada.json carpeta` escribe, por caso, <id>-columna.dxf y <id>-aceros.csv.
Uso: python3 tools/validar_planos_columna.py   (desde apps/frava-columna) → termina con «N fallas».
"""
import csv
import json
import math
import os
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(os.path.dirname(APP), 'frava-vial', 'tools'))
import validar_columna as vc  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

CAPAS = {'S-CONC': 70, 'S-CONC-RBAR': 35, 'C-ANNO-GRAF': 35}
TOL = 0.001


def casos():
    por_id = {c['id']: c for c in vc.casos()}
    obra = {'proyecto': 'Edificio de prueba', 'altura': 3.0, 'separacionEstribos': 150}
    rect = dict(por_id['dia-fc35']['datos'], armado={'barrasX': 4, 'barrasY': 3, 'diametro': 25, 'recubrimiento': 40,
                                                     'estribo': 10})
    return [{**por_id['dia-control'], 'id': 'columna-diagrama', **obra},
            {**por_id['ver-uniaxial'], 'id': 'columna-uniaxial', **obra},
            {'tipo': 'diagrama', 'datos': rect, 'id': 'columna-rectangular', **obra, 'altura': 4.2,
             'separacionEstribos': 200}]


def armado(caso):
    a = caso['datos']['armado']
    return a['barrasX'], a['barrasY'], a['diametro'], a.get('recubrimiento', 40), a.get('estribo', 10)


def peso_barra(db, largo):
    return math.pi * (db / 1000) ** 2 / 4 * 7850 * largo          # kg, acero de 7850 kg/m³


def planilla(caso):
    """[(posición, diámetro mm, cantidad, longitud m)]: barras rectas, estribos y grapas (C.7.10.5.3) sin ganchos."""
    nx, ny, db, rec, est = armado(caso)
    b, h = caso['datos']['b'], caso['datos']['h']
    perimetro = 2 * ((b - 2 * rec) + (h - 2 * rec)) / 1000
    niveles = int(math.floor(caso['altura'] * 1000 / caso['separacionEstribos'] + 1e-9)) + 1
    grapas = []
    for eje, n, lado, largo in (('X', nx, b, h), ('Y', ny, h, b)):
        libre = (lado - 2 * (rec + est + db / 2)) / (n - 1) - db
        k = n - 2 if libre > 150 else (n - 2) // 2
        if k:
            grapas.append((f'Grapa {eje}', est, k * niveles, (largo - 2 * rec) / 1000))
    return [('Longitudinal', db, 2 * nx + 2 * (ny - 2), caso['altura']),
            ('Estribo', est, niveles, perimetro)] + grapas


def ajuste(xs, ys):
    """Recta y = a + k·x por mínimos cuadrados; devuelve (k, mayor residuo relativo al rango de y)."""
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    k = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx
    a = my - k * mx
    rango = (max(ys) - min(ys)) or 1.0
    return k, max(abs(y - a - k * x) for x, y in zip(xs, ys)) / rango


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Columna v', capas=CAPAS, indicadas=True)
    if not r:
        return
    doc = r[0]
    ref = vc.diagrama(caso['datos'])
    nx, ny, db, rec, est = armado(caso)
    b, h = caso['datos']['b'] / 1000, caso['datos']['h'] / 1000
    # Sección: contorno, estribo por su cara exterior y un círculo por barra.
    if not any(abs(c[2] - c[0] - b) < TOL and abs(c[3] - c[1] - h) < TOL
               for c in (lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC', cerradas=True))):
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la sección ({b:.2f} × {h:.2f} m)')
    eb, eh = b - 2 * rec / 1000, h - 2 * rec / 1000
    if not any(abs(c[2] - c[0] - eb) < TOL and abs(c[3] - c[1] - eh) < TOL
               for c in (lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC-RBAR', cerradas=True))):
        lam.falla(f'{nombre}: falta en S-CONC-RBAR el estribo cerrado ({eb:.3f} × {eh:.3f} m, cara exterior)')
    total = 2 * nx + 2 * (ny - 2)
    barras = [e for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]') if abs(e.dxf.radius - db / 2000) < 1e-4]
    if len(barras) != total:
        lam.falla(f'{nombre}: hay {len(barras)} círculos de Ø{db} en S-CONC-RBAR; se esperan {total} barras')
    # Diagrama: la curva nominal, 26 vértices en el orden del motor, a escala lineal en cada eje.
    curvas = [p for p in lam.polilineas(doc, 'C-ANNO-GRAF') if len(p) == len(ref['curva'])]
    bien = False
    for p in curvas:
        kx, rx = ajuste([q['Mn'] for q in ref['curva']], [v[0] for v in p])
        ky, ry = ajuste([q['Pn'] for q in ref['curva']], [v[1] for v in p])
        bien = bien or (kx > 0 and ky > 0 and rx < 0.01 and ry < 0.01)
    if not bien:
        lam.falla(f'{nombre}: falta en C-ANNO-GRAF la curva nominal Pn–Mn con sus {len(ref["curva"])} puntos a escala')
    if len(lam.polilineas(doc, 'C-ANNO-GRAF')) < 2:
        lam.falla(f'{nombre}: falta en C-ANNO-GRAF la curva de diseño φPn–φMn')
    tx = lam.textos(doc)
    pedidos = ['SECCIÓN', 'DIAGRAMA DE INTERACCIÓN', 'VISTA ISOMÉTRICA', f'{b:.2f}', f'{h:.2f}',
               f'{total} Ø{db}', f"Estribos Ø{est} c/{caso['separacionEstribos'] / 10:g} cm",
               f"φPn,máx = {ref['phiPnMax']:.0f} kN", 'φMn (kN·m)', 'φPn (kN)']
    if caso['tipo'] == 'verificar':
        pedidos.append(f"Pu = {caso['datos']['Pu']:.0f} kN")
    for rotulo in pedidos:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')
    print(f'{nombre}: revisada')


def revisar_csv(caso, ruta):
    nombre = os.path.basename(ruta)
    with open(ruta, encoding='utf-8-sig', newline='') as f:
        filas = list(csv.reader(f))
    if not filas or [c.strip() for c in filas[0]] != ['Posicion', 'Diametro_mm', 'Cantidad', 'Longitud_m', 'Peso_kg']:
        lam.falla(f'{nombre}: la primera fila debe ser Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg')
        return
    tabla = {f[0].strip(): f[1:] for f in filas[1:] if len(f) >= 5}
    total = 0.0
    for pos, db, n, largo in planilla(caso):
        peso = n * peso_barra(db, largo)
        total += peso
        try:
            v = [float(x) for x in tabla[pos]]
            ok = v[0] == db and v[1] == n and abs(v[2] - largo) < 0.006 and abs(v[3] - peso) < 0.06 + 0.002 * peso
        except (KeyError, ValueError):
            ok = False
        if not ok:
            lam.falla(f'{nombre}: fila {pos} = {tabla.get(pos)}; se espera Ø{db}, {n} piezas de {largo:.2f} m y {peso:.1f} kg')
    try:
        ok = abs(float(tabla['Total'][3]) - total) < 0.15 + 0.002 * total
    except (KeyError, ValueError):
        ok = False
    if not ok:
        lam.falla(f"{nombre}: la fila Total debe dar {total:.1f} kg (es {tabla.get('Total')})")
    print(f'{nombre}: revisado')


def main():
    lista = casos()
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_columna')
    os.makedirs(carpeta, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_columna.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            lam.falla(f'tools/planos_columna.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        dxf = os.path.join(carpeta, f"{caso['id']}-columna.dxf")
        tabla = os.path.join(carpeta, f"{caso['id']}-aceros.csv")
        if not (os.path.isfile(dxf) and os.path.isfile(tabla)):
            lam.falla(f"{caso['id']}: falta la lámina o la planilla de aceros")
            continue
        revisar_dxf(caso, dxf)
        revisar_csv(caso, tabla)
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
