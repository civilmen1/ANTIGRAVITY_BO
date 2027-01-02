#!/usr/bin/env python3
"""Validador independiente de la lámina y de la planilla de aceros de FRAVA Zapata (tarea 101).
Lo escribe Claude; Codex no lo modifica.

Comprueba:
  - la lámina A3 con las reglas comunes de apps/frava-vial/tools/validar_planos_vial.py (R2010, cajetín, escalas
    normalizadas, texto ≥ 2.0 mm, grosores ISO 128, sin solapes), con cajetín «Indicadas» y un rótulo de escala por
    ventana;
  - la planta, el corte y la vista isométrica contra validar_zapata.py;
  - la planilla de aceros en CSV.

Contrato: `node tools/planos_zapata.js entrada.json carpeta` escribe, por caso, <id>-zapata.dxf y <id>-aceros.csv.
Uso: python3 tools/validar_planos_zapata.py   (desde apps/frava-zapata) → termina con «N fallas».
"""
import csv
import json
import math
import os
import re
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(os.path.dirname(APP), 'frava-vial', 'tools'))
import validar_zapata as vz  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

CAPAS = {'S-CONC': 70, 'S-CONC-RBAR': 35}
TOL = 0.001


def casos():
    por_id = {c['id']: c for c in vz.casos()}
    return [{**por_id['zap-base'], 'id': 'zapata-centrada', 'proyecto': 'Edificio de prueba'},
            {**por_id['zap-rectangular'], 'id': 'zapata-rectangular', 'proyecto': 'Edificio de prueba'},
            {**por_id['dim-base'], 'id': 'zapata-dimensionada', 'proyecto': 'Edificio de prueba'},
            {**por_id['union-base'], 'id': 'zapata-union', 'proyecto': 'Edificio de prueba'},
            {**por_id['union-dos'], 'id': 'zapata-union-dos', 'proyecto': 'Edificio de prueba'}]


def geometria(caso):
    """Referencia y dimensiones adoptadas (las del dato o las del dimensionado)."""
    ref = vz.referencia({'tipo': caso['tipo'], 'datos': caso['datos']})
    d = caso['datos']
    B, L, h = (ref[k] if caso['tipo'] == 'dimensionar' else d[k] for k in ('B', 'L', 'h'))
    return ref, B, L, h, d['cx'], d['cy'], d.get('recubrimiento', 75), d.get('diametro', 16)


def peso_barra(db, largo):
    return math.pi * (db / 1000) ** 2 / 4 * 7850 * largo          # kg, acero de 7850 kg/m³


def doblez(db):
    """Alto exterior del doblez de 90° (diámetro interior 6db; 8db con más de 25 mm, tabla C.7.2) y desarrollo del arco."""
    interior = 6 * db if db <= 25 else 8 * db
    return interior / 2 + db, math.pi / 2 * (interior + db) / 2


def largo_barra(luz, rec, db, *tipos):
    """Longitud por el eje (m) con el tipo de anclaje de cada extremo. El gancho cambia el doblez por arco + 12db (C.7.1.2)."""
    exterior, arco = doblez(db)
    return luz - 2 * rec / 1000 + sum(t == 'gancho' for t in tipos) * (arco + 12 * db - exterior) / 1000


def fila_pasadores(pos, p):
    """Tramo recto dentro de la base, doblez con pata de 12db y traslapo sobre la cara superior."""
    dp = p['diametro']
    return (pos, dp, p['barras'], (p['disponible'] + p['traslapo'] + doblez(dp)[1] + 12 * dp) / 1000)


def rotulo_union(ref, tx, nombre):
    """Con tracción en la unión la lámina dice cuántas barras hay en cada cara (tarea 210)."""
    u = ref.get('unionMomento')
    if u and u['barras']:
        for t in (f"{u['barras']} Ø{u['diametro']}", f"{u['nx']} por cara X", f"{u['ny']} por cara Y"):
            if not any(t in x for x in tx):
                lam.falla(f'{nombre}: falta el rótulo «{t}» de la unión')
        if any('calculista' in x and 'tracción' in x for x in tx):
            lam.falla(f'{nombre}: la nota todavía manda calcular la unión aparte')


def planilla(caso):
    """[(posición, diámetro mm, cantidad, longitud m)] con ganchos y pasadores (tarea 190)."""
    ref, B, L, h, cx, cy, rec, db = geometria(caso)
    return [(eje, db, ref['flexion' + eje]['barras'], largo_barra(luz, rec, db, *[ref['anclaje' + eje]['tipo']] * 2))
            for eje, luz in (('X', B), ('Y', L))] + [fila_pasadores('Pasadores', vz.barras_union(ref))]


def tiene_caja(cajas, ancho, alto):
    return any(abs(c[2] - c[0] - ancho) < TOL and abs(c[3] - c[1] - alto) < TOL for c in cajas)


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Zapata v', capas=CAPAS, indicadas=True)
    if not r:
        return
    doc = r[0]
    ref, B, L, h, cx, cy, rec, db = geometria(caso)
    cajas = [lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC', cerradas=True)]
    for que, ancho, alto in (('la zapata en planta', B, L), ('la columna en planta', cx, cy), ('la zapata en corte', B, h)):
        if not tiene_caja(cajas, ancho, alto):
            lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de {que} ({ancho:.2f} × {alto:.2f} m)')
    barras = [e for e in doc.modelspace() if e.dxf.layer == 'S-CONC-RBAR']
    if len(barras) < 4:
        lam.falla(f'{nombre}: hay {len(barras)} trazos en S-CONC-RBAR; se esperan las barras de la planta y del corte')
    tx = lam.textos(doc)
    for rotulo in ('PLANTA', 'CORTE A-A', 'VISTA ISOMÉTRICA', f'{B:.2f}', f'{L:.2f}', f'{h:.2f}'):
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')
    for eje in ('X', 'Y'):
        f = ref['flexion' + eje]
        hallado = False
        for t in tx:
            m = re.search(rf'en {eje}: (\d+) Ø(\d+) c/(\d+(?:\.\d)?) cm', t)
            if m and int(m.group(1)) == f['barras'] and int(m.group(2)) == db and abs(float(m.group(3)) - f['separacion'] / 10) <= 0.06:
                hallado = True
        if not hallado:
            lam.falla(f"{nombre}: falta el rótulo «en {eje}: {f['barras']} Ø{db} c/{f['separacion'] / 10:.1f} cm»")
    rotulo_union(ref, tx, nombre)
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
            lam.falla(f'{nombre}: fila {pos} = {tabla.get(pos)}; se espera Ø{db}, {n} barras de {largo:.2f} m y {peso:.1f} kg')
    try:
        ok = abs(float(tabla['Total'][3]) - total) < 0.15 + 0.002 * total
    except (KeyError, ValueError):
        ok = False
    if set(tabla) != {p[0] for p in planilla(caso)} | {'Total'}:
        lam.falla(f'{nombre}: posiciones {sorted(tabla)} distintas de las esperadas')
    if not ok:
        lam.falla(f"{nombre}: la fila Total debe dar {total:.1f} kg (es {tabla.get('Total')})")
    print(f'{nombre}: revisado')


def main():
    lista = casos()
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_zapata')
    os.makedirs(carpeta, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_zapata.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            lam.falla(f'tools/planos_zapata.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        dxf = os.path.join(carpeta, f"{caso['id']}-zapata.dxf")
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
