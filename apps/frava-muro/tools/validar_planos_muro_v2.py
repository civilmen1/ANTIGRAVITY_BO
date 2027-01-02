#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina del armado del muro en voladizo (tareas 123 y 191). Codex no lo modifica.

Contrato: `node tools/planos_muro.js entrada.json carpeta` acepta además `tipo` = armado, con `datos` = la entrada
del cálculo `armado`, y escribe <id>-armado.dxf y, si todo el acero cabe, <id>-armado.csv.

Comprueba, con las reglas comunes de lámina y la convención de validar_planos_muro.py (frente a la izquierda,
relleno a la derecha, metros):
  - el contorno del muro en S-CONC y la línea del relleno en C-TOPO-EXST;
  - en S-CONC-RBAR, las barras principales en su cara de tracción, con el eje a recubrimiento + Ø/2 de esa cara:
      pantalla → tramo vertical junto a la cara del relleno, desde la zapata hasta 10 cm de la corona o más, y su pata
                 horizontal de 12db apoyada sobre las dos parrillas de abajo (inferior y temperatura);
      puntera  → barra inferior de lado a lado de la zapata;
      talón    → barra de lado a lado en la cara que da el cálculo, con ganchos donde el anclaje es 'gancho';
    y las barras en corte como círculos de su diámetro, por dentro de las barras que cruzan (no encima de ellas):
    horizontales a recubrimiento + Ø vertical + Ø/2 de cada cara, y temperatura a recubrimiento + Ø zapata + Ø/2;
  - los rótulos «Ø16 c/13 cm» de las armaduras, materiales, recubrimientos, veredicto, traslapo y la nota de la planilla;
  - la planilla por metro de muro (CSV), con las longitudes por el eje de la barra e incluidos los ganchos.
Los valores salen de validar_muro_v2.py.

Uso: python3 tools/validar_planos_muro_v2.py   (desde apps/frava-muro) → termina con «N fallas».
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
import validar_planos_muro as p1  # noqa: E402  (deja listo el camino a las reglas comunes)
import validar_muro_v2 as v2  # noqa: E402

lam = p1.lam
TOL = 0.002
CAPAS = {'S-CONC': 70, 'S-CONC-RBAR': 35, 'C-TOPO-EXST': 18}
IDS = {'armado-base': 'arm-base', 'armado-inclinado': 'arm-inclinado', 'armado-una-capa': 'arm-una-capa',
       'armado-zapata-delgada': 'arm-zapata-delgada', 'armado-fy280': 'arm-fy280',
       'armado-sismo': 'arm-kh', 'armado-gancho': 'arm-triangular', 'armado-pata-talon': 'arm-pata-al-talon'}


def casos():
    por_id = {c['id']: c for c in v2.casos()}
    return [{'id': nuevo, 'tipo': 'armado', 'proyecto': 'Obra de prueba', 'datos': dict(por_id[pid]['datos'])}
            for nuevo, pid in IDS.items()]


def segmentos(doc, origen):
    """Tramos rectos en S-CONC-RBAR, relativos a la esquina inferior izquierda del muro."""
    out = []
    for p in lam.polilineas(doc, 'S-CONC-RBAR'):
        out += [(*p[k], *p[k + 1]) for k in range(len(p) - 1)]
    for e in doc.modelspace().query('LINE[layer=="S-CONC-RBAR"]'):
        out.append((e.dxf.start.x, e.dxf.start.y, e.dxf.end.x, e.dxf.end.y))
    return [(a - origen[0], b - origen[1], c - origen[0], d - origen[1]) for a, b, c, d in out]


def hay_vertical(segs, x, y1, y2):
    return any(abs(a - x) < TOL and abs(c - x) < TOL and min(b, d) <= y1 + TOL and max(b, d) >= y2 - TOL
               for a, b, c, d in segs)


def hay_horizontal(segs, y, x1, x2):
    return any(abs(b - y) < TOL and abs(d - y) < TOL and min(a, c) <= x1 + TOL and max(a, c) >= x2 - TOL
               for a, b, c, d in segs)


def exterior(db):
    return (5 if db > 25 else 4) * db


def planilla(d, ref):
    """[(posición, Ø, separación, barras por metro, longitud m)] por metro de muro; None si algo no cabe."""
    H, B, hz = d['H'], d['B'], d['espesorZapata']
    rp, rz = d.get('recubrimientoPantalla', 50), d.get('recubrimientoZapata', 75)
    dbp, dbz = d.get('diametroPantalla', 16), d.get('diametroZapata', 16)
    dbh, dbt = d.get('diametroHorizontal', 12), d.get('diametroTemperatura', 12)
    P, F, Hz, Pu, Ta, Te = (ref[k] for k in ('pantalla', 'frente', 'horizontal', 'puntera', 'talonZapata', 'temperatura'))
    if any(e and e['separacion'] is None for e in (P, F, Hz, Pu, Ta, Te)) or P['anclaje']['sentido'] is None:
        return None

    def recta(e):
        n = sum(e[k]['tipo'] == 'gancho' for k in ('anclaje', 'anclajeInterior'))
        return B - 2 * rz / 1000 + n * (math.pi / 2 * (exterior(dbz) - dbz / 2) + 12 * dbz - exterior(dbz)) / 1000

    def hileras(largo, s):
        return math.floor(largo / s + 1e-9) + 1
    filas = [('Pantalla', dbp, P['separacion'], 1000 / P['separacion'], P['anclaje']['longitud'] / 1000)]
    if F:
        filas.append(('Cara frontal', dbh, F['separacion'], 1000 / F['separacion'], F['longitud'] / 1000))
    filas.append(('Horizontal', dbh, Hz['separacion'],
                  Hz['capas'] * hileras((H - hz) * 1000 - 2 * rp - dbh, Hz['separacion']), 1.0))
    filas.append(('Puntera', dbz, Pu['separacion'], 1000 / Pu['separacion'], recta(Pu)))
    filas.append(('Talón', dbz, Ta['separacion'], 1000 / Ta['separacion'], recta(Ta)))
    filas.append(('Temperatura', dbt, Te['separacion'], Te['capas'] * hileras(B * 1000 - 2 * rz - dbt, Te['separacion']), 1.0))
    return filas


CABECERA = ['Posicion', 'Diametro_mm', 'Separacion_cm', 'Barras_por_m', 'Longitud_m', 'Peso_kg_m']


def revisar_csv(caso, ruta):
    d = caso['datos']
    esperadas = planilla(d, v2.armado(d))
    nombre = os.path.basename(ruta)
    if esperadas is None:
        if os.path.isfile(ruta):
            lam.falla(f'{nombre}: no debe haber planilla si el acero no cabe')
        return
    if not os.path.isfile(ruta):
        lam.falla(f'{nombre}: falta la planilla')
        return
    with open(ruta, encoding='utf-8-sig', newline='') as f:
        filas = [x for x in csv.reader(f) if x]
    if filas[0] != CABECERA:
        lam.falla(f'{nombre}: la primera fila debe ser {",".join(CABECERA)}')
        return
    tabla = {x[0].strip(): x[1:] for x in filas[1:]}
    if set(tabla) != {x[0] for x in esperadas} | {'Total'}:
        lam.falla(f'{nombre}: posiciones {sorted(tabla)}, se esperaban {sorted(x[0] for x in esperadas)} y Total')
        return
    total = 0.0
    for pos, db, sep, n, largo in esperadas:
        peso = n * largo * math.pi * (db / 1000) ** 2 / 4 * 7850
        total += peso
        try:
            v = [float(x) for x in tabla[pos]]
            bien = v[0] == db and abs(v[1] - sep / 10) < 1e-9 and abs(v[2] - n) < 0.006 and abs(v[3] - largo) < 0.006 and abs(v[4] - peso) < 0.02 + 0.002 * peso
        except (ValueError, IndexError):
            bien = False
        if not bien:
            lam.falla(f'{nombre}: fila {pos} = {tabla[pos]}; se espera Ø{db} c/{sep / 10:g} cm, {n:.2f} por metro, {largo:.2f} m, {peso:.2f} kg/m')
    try:
        if abs(float(tabla['Total'][-1]) - total) > 0.05 + 0.002 * total:
            raise ValueError
    except ValueError:
        lam.falla(f'{nombre}: el total debe ser {total:.2f} kg/m, es {tabla["Total"]}')
    print(f'{nombre}: revisado')


def revisar(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Muro v', capas=CAPAS, indicadas=True)
    if not r:
        return
    doc, d = r[0], caso['datos']
    ref = v2.armado(d)
    H, B, p, tc, tb, hz = d['H'], d['B'], d['puntera'], d['espesorCorona'], d['espesorBase'], d['espesorZapata']
    rp, rz = d.get('recubrimientoPantalla', 50), d.get('recubrimientoZapata', 75)
    dbp, dbz = d.get('diametroPantalla', 16), d.get('diametroZapata', 16)
    dbh, dbt = d.get('diametroHorizontal', 12), d.get('diametroTemperatura', 12)
    vert = [(0, 0), (B, 0), (B, hz), (p + tb, hz), (p + tb, H), (p + tb - tc, H)]
    if p > 0:
        vert.append((p, hz))
    vert.append((0, hz))
    origen = p1.contorno(doc, nombre, 'S-CONC', vert, 'el muro en voladizo')
    p1.relleno(doc, nombre, origen, p + tb, H, d.get('i', 0), B)
    tx = lam.textos(doc)
    if origen is not None:
        segs = segmentos(doc, origen)
        x = p + tb - (rp + dbp / 2) / 1000
        if not hay_vertical(segs, x, hz, H - 0.10):
            lam.falla(f'{nombre}: falta en S-CONC-RBAR la barra vertical de la pantalla en x = {x:.3f} m (cara del '
                      f'relleno, recubrimiento {rp} mm), desde y ≤ {hz:.2f} hasta y ≥ {H - 0.10:.2f}')
        P, tz = ref['pantalla'], ref['talonZapata']
        sentido = P['anclaje']['sentido']
        if sentido and P['separacion']:
            radio, y = (exterior(dbp) - dbp / 2) / 1000, (rz + dbz + dbt + dbp / 2) / 1000
            u = (x - radio - 12 * dbp / 1000, x - radio) if sentido == 'puntera' else (x + radio, x + radio + 12 * dbp / 1000)
            if not hay_horizontal(segs, y, *u):
                lam.falla(f'{nombre}: falta la pata de la barra de la pantalla en y = {y:.3f} m, de x = {u[0]:.3f} a {u[1]:.3f} '
                          f'(hacia {"la puntera" if sentido == "puntera" else "el talón"})')
        abajo, arriba = (rz + dbz / 2) / 1000, hz - (rz + dbz / 2) / 1000
        doblada = lambda e, k: exterior(dbz) / 1000 if e[k]['tipo'] == 'gancho' else 0          # noqa: E731
        for que, e, y, izq, der in (('de la puntera', ref['puntera'], abajo, 'anclaje', 'anclajeInterior'),
                                    ('del talón', tz, arriba if tz['cara'] == 'superior' else abajo, 'anclajeInterior', 'anclaje')):
            if e['separacion'] is None:
                continue
            x1, x2 = rz / 1000 + doblada(e, izq), B - rz / 1000 - doblada(e, der)
            if not hay_horizontal(segs, y, x1, x2):
                lam.falla(f'{nombre}: falta en S-CONC-RBAR la barra {que} en y = {y:.3f} m, de x = {x1:.3f} a {x2:.3f}')
            for extremo, k, xg in (('izquierdo', izq, (rz + dbz / 2) / 1000), ('derecho', der, B - (rz + dbz / 2) / 1000)):
                if e[k]['tipo'] == 'gancho':
                    a = exterior(dbz) - dbz / 2
                    y1, y2 = (y + a / 1000, y + (a + 12 * dbz) / 1000) if y == abajo else (y - (a + 12 * dbz) / 1000, y - a / 1000)
                    if not hay_vertical(segs, xg, y1, y2):
                        lam.falla(f'{nombre}: falta el gancho {extremo} de la barra {que}, de 12db')
        if not lam.hay_texto(tx, f'cara {tz["cara"]}'):
            lam.falla(f'{nombre}: falta decir que el talón se arma en la «cara {tz["cara"]}»')
        circulos = [(e.dxf.center.x - origen[0], e.dxf.center.y - origen[1], e.dxf.radius)
                    for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]')]
        xh = p + tb - (rp + dbp + dbh / 2) / 1000
        nh = sum(abs(c[2] - dbh / 2000) < 1e-4 and abs(c[0] - xh) < TOL and c[1] > hz for c in circulos)
        if ref['horizontal']['separacion'] and nh < 3:
            lam.falla(f'{nombre}: faltan barras horizontales Ø{dbh} en corte en x = {xh:.3f} m, por dentro de las verticales')
        todas = sum(abs(c[2] - dbh / 2000) < 1e-4 and c[1] > hz for c in circulos)
        if ref['horizontal']['capas'] == 2 and todas < 2 * nh:
            lam.falla(f'{nombre}: la segunda capa de barras horizontales debe tener {nh} barras en corte')
        for y in [(rz + dbz + dbt / 2) / 1000, hz - (rz + dbz + dbt / 2) / 1000][:ref['temperatura']['capas']]:
            nt = sum(abs(c[2] - dbt / 2000) < 1e-4 and abs(c[1] - y) < TOL for c in circulos)
            if nt < 3:
                lam.falla(f'{nombre}: faltan barras de temperatura Ø{dbt} en corte en y = {y:.3f} m')
    partes = [('Pantalla', dbp, ref['pantalla']), ('Horizontal', dbh, ref['horizontal']), ('Puntera', dbz, ref['puntera']),
              ('Talón', dbz, ref['talonZapata']), ('Temperatura', dbt, ref['temperatura']),
              ('Cara frontal', dbh, ref['frente'])]
    for que, db, parte in partes:
        if not parte:
            continue
        if parte.get('separacion') is None:      # el acero no cabe: la lámina lo dice en lugar de dar una separación
            if not lam.hay_texto(tx, f'{que}: no cabe'):
                lam.falla(f'{nombre}: falta el rótulo «{que}: no cabe»')
            continue
        rotulo = f'Ø{db} c/{parte["separacion"] / 10:g} cm'
        if not lam.hay_texto(tx, que) or not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo de «{que}» con «{rotulo}»')
    fijos = ['SECCIÓN', 'VISTA ISOMÉTRICA', f'{H:.2f}', f'{B:.2f}', f'{hz:.2f}', f"f'c = {d.get('fc', 21):g} MPa",
             f"fy = {d.get('fy', 420):g} MPa", f'Recubrimiento de pantalla {rp} mm', f'Recubrimiento de zapata {rz} mm',
             'ACI 318-08', 'clase B', 'incluyen su gancho']
    if ref['horizontal']['capas'] == 2:
        fijos.append('dos capas')
    for rotulo in fijos:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
    if not lam.hay_texto(tx, veredicto) or (ref['cumple'] and lam.hay_texto(tx, 'No cumple')):
        lam.falla(f'{nombre}: el veredicto de la lámina debe ser «{veredicto}»')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')
    print(f'{nombre}: revisada')


def main():
    lista = casos()
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_muro')
    os.makedirs(carpeta, exist_ok=True)
    for caso in lista:
        viejo = os.path.join(carpeta, f"{caso['id']}-armado.csv")
        if os.path.isfile(viejo):
            os.remove(viejo)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_muro.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            lam.falla(f'tools/planos_muro.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        dxf = os.path.join(carpeta, f"{caso['id']}-armado.dxf")
        if not os.path.isfile(dxf):
            lam.falla(f"{caso['id']}: falta la lámina {os.path.basename(dxf)}")
            continue
        revisar(caso, dxf)
        revisar_csv(caso, dxf[:-3] + 'csv')
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
