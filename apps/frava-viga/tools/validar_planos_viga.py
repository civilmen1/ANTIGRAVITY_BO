#!/usr/bin/env python3
"""Validador independiente de la lámina y de la planilla de aceros de FRAVA Viga (tarea 107).
Lo escribe Claude; Codex no lo modifica.

Comprueba:
  - la lámina A3 con las reglas comunes de apps/frava-vial/tools/validar_planos_vial.py (R2010, cajetín, escalas
    normalizadas, texto ≥ 2.0 mm, grosores ISO 128, sin solapes), con cajetín «Indicadas» y un rótulo de escala por
    ventana;
  - la sección con sus barras y su estribo, el alzado con los estribos y la vista isométrica contra
    validar_viga.py;
  - la planilla de aceros en CSV.

Contrato: `node tools/planos_viga.js entrada.json carpeta` escribe, por caso, <id>-viga.dxf y <id>-aceros.csv.
Uso: python3 tools/validar_planos_viga.py   (desde apps/frava-viga) → termina con «N fallas».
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
import validar_viga as vv  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

CAPAS = {'S-CONC': 70, 'S-CONC-RBAR': 35}
TOL = 0.001


def casos():
    base = {'b': 300, 'h': 500, 'fc': 25, 'fy': 420}
    ancha = {'b': 400, 'h': 700, 'fc': 28, 'fy': 420, 'diametro': 25, 'estribo': 10}
    return [{'id': 'viga-base', 'proyecto': 'Edificio de prueba', 'luz': 6.0,
             'flexion': dict(base, Mu=150), 'cortante': dict(base, Vu=180)},
            {'id': 'viga-ancha', 'proyecto': 'Edificio de prueba', 'luz': 8.0,
             'flexion': dict(ancha, Mu=520), 'cortante': dict(ancha, Vu=420)},
            {'id': 'viga-sin-estribos', 'proyecto': 'Edificio de prueba', 'luz': 3.0,
             'flexion': dict(base, Mu=40, diametro=12), 'cortante': dict(base, Vu=25, diametro=12)}]


def referencias(caso):
    return vv.flexion(caso['flexion']), vv.cortante(caso['cortante'])


def peso_barra(db, largo):
    return math.pi * (db / 1000) ** 2 / 4 * 7850 * largo          # kg, acero de 7850 kg/m³


def planilla(caso):
    """[(posición, diámetro mm, cantidad, longitud m)]: barras rectas y estribos sin ganchos."""
    fle, cor = referencias(caso)
    d = caso['flexion']
    rec, est = d.get('recubrimiento', 40), d.get('estribo', 10)
    filas = [('Inferior', d.get('diametro', 16), fle['barras'], caso['luz'])]
    if cor['s']:
        perimetro = 2 * ((d['b'] - 2 * rec) + (d['h'] - 2 * rec)) / 1000
        filas.append(('Estribo', est, int(math.floor(caso['luz'] * 1000 / cor['s'] + 1e-9)) + 1, perimetro))
    return filas


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Viga v', capas=CAPAS, indicadas=True)
    if not r:
        return
    doc = r[0]
    fle, cor = referencias(caso)
    d = caso['flexion']
    b, h, luz = d['b'] / 1000, d['h'] / 1000, caso['luz']
    rec, est, db = d.get('recubrimiento', 40), d.get('estribo', 10), d.get('diametro', 16)
    cajas = [lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC', cerradas=True)]
    for que, ancho, alto in (('la sección', b, h), ('la viga en alzado', luz, h)):
        if not any(abs(c[2] - c[0] - ancho) < TOL and abs(c[3] - c[1] - alto) < TOL for c in cajas):
            lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de {que} ({ancho:.2f} × {alto:.2f} m)')
    barras = [e for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]') if abs(e.dxf.radius - db / 2000) < 1e-4]
    if len(barras) != fle['barras']:
        lam.falla(f"{nombre}: hay {len(barras)} círculos de Ø{db} en S-CONC-RBAR; se esperan {fle['barras']} barras")
    tx = lam.textos(doc)
    pedidos = ['SECCIÓN', 'ALZADO', 'VISTA ISOMÉTRICA', f'{b:.2f}', f'{h:.2f}', f'{luz:.2f}', f"{fle['barras']} Ø{db}"]
    eb, eh = b - 2 * rec / 1000, h - 2 * rec / 1000
    cerradas = [lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC-RBAR', cerradas=True)]
    hay_estribo = any(abs(c[2] - c[0] - eb) < TOL and abs(c[3] - c[1] - eh) < TOL for c in cerradas)
    if cor['s']:
        pedidos.append(f"Estribos Ø{est} c/{cor['s'] / 10:g} cm")
        if not hay_estribo:
            lam.falla(f'{nombre}: falta en S-CONC-RBAR el estribo cerrado ({eb:.3f} × {eh:.3f} m, cara exterior)')
        n = int(math.floor(luz * 1000 / cor['s'] + 1e-9)) + 1
        verticales = 0
        for p in lam.polilineas(doc, 'S-CONC-RBAR', cerradas=False):
            c = lam.caja_de(p)
            verticales += len(p) == 2 and abs(c[2] - c[0]) < 1e-6 and abs(c[3] - c[1] - eh) < TOL
        verticales += sum(1 for e in doc.modelspace().query('LINE[layer=="S-CONC-RBAR"]')
                          if abs(e.dxf.start.x - e.dxf.end.x) < 1e-6 and abs(abs(e.dxf.start.y - e.dxf.end.y) - eh) < TOL)
        if verticales != n:
            lam.falla(f'{nombre}: el alzado tiene {verticales} estribos dibujados; se esperan {n}')
    else:
        pedidos.append('Sin estribos por cálculo')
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
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_viga')
    os.makedirs(carpeta, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_viga.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            lam.falla(f'tools/planos_viga.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        dxf = os.path.join(carpeta, f"{caso['id']}-viga.dxf")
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
