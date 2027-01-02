#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina de juntas del pavimento de hormigón y de su planilla (tarea 128).
Codex no lo modifica.

Contrato: `node tools/planos_pavimento.js entrada.json carpeta` acepta además `tipo` = `juntas`, con
  {id, proyecto, tipo: 'juntas', via: {carriles, anchoCarril}, L, pasadores: {…}, amarre: {…}}
donde `pasadores` y `amarre` son las entradas de esos dos cálculos (con el mismo espesor h) y L es la longitud de
losa (m). Escribe <id>-juntas.dxf y <id>-juntas.csv.

PLANTA (m): tres losas seguidas, rectángulo cerrado 3·L × (carriles · anchoCarril) en C-ROAD-PAVE, con L horizontal.
En C-ROAD-JOIN, una LINE por junta: las transversales interiores (x = L y x = 2·L, de borde a borde) y las
longitudinales entre carriles (y = i · anchoCarril, de extremo a extremo).
En C-ROAD-RBAR, una LINE por barra:
  - pasadores: horizontales, de la longitud de la tabla, centrados en cada junta transversal interior; en cada carril
    n = redondeo(anchoCarril / separación), el primero a media separación del borde del carril;
  - barras de amarre: verticales, de su longitud, centradas en cada junta longitudinal; en cada losa
    nt = entero((L − 0,80) / separación) + 1 barras centradas en la losa, de modo que ninguna queda a menos de
    0,40 m de una junta transversal (INVIAS, citado en codex/fuentes/v2-pavimento.md, c.4).
Dos detalles (junta transversal y junta longitudinal): rectángulo cerrado de alto h en C-ROAD-PAVE con la barra como
LINE horizontal de su longitud a media altura en C-ROAD-RBAR.

Planilla por kilómetro de calzada: losas = techo(1000 / L).

Uso: python3 tools/validar_planos_pavimento_v2.py   (desde apps/frava-pavimento) → termina con «N fallas».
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
import validar_pavimento_v2 as v2  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

CAPAS = {'C-ROAD-PAVE': 70, 'C-ROAD-JOIN': 35, 'C-ROAD-RBAR': 35}
TOL = 0.001
ENCABEZADO = ['Elemento', 'Diametro_mm', 'Separacion_cm', 'Longitud_m', 'Cantidad_por_km', 'Peso_kg_por_km']


def casos():
    def caso(cid, carriles, ancho, L, h, k, dia_amarre, fy, **pas):
        return {'id': cid, 'proyecto': 'Tramo de prueba', 'tipo': 'juntas', 'via': {'carriles': carriles, 'anchoCarril': ancho},
                'L': L, 'pasadores': {'h': h, 'E': 28, 'nu': 0.15, 'k': k, 'P': 40, 'fc': 28, 'ancho': ancho, **pas},
                'amarre': {'h': h, 'W': ancho, 'diametro': dia_amarre, 'fy': fy}}
    return [caso('juntas-dos-carriles', 2, 3.60, 4.50, 0.25, 27, 12.7, 414),
            caso('juntas-cuatro-carriles', 4, 3.65, 4.00, 0.28, 54, 15.9, 414),
            caso('juntas-un-carril', 1, 3.60, 3.50, 0.20, 40, 12.7, 414),
            caso('juntas-losa-corta', 2, 3.00, 3.00, 0.18, 40, 12.7, 276, separacion=0.25),
            caso('juntas-barra-fina', 3, 3.50, 4.50, 0.23, 27, 9.5, 276, diametro=25.0)]


def geometria(caso):
    via, L = caso['via'], caso['L']
    rp, ra = v2.pasadores(caso['pasadores']), v2.amarre(caso['amarre'])
    dp = caso['pasadores'].get('diametro', rp['diametroTabla'])
    sp = caso['pasadores'].get('separacion', 0.30)
    da, sa, la = caso['amarre'].get('diametro', 12.7), ra['separacion'], ra['longitud']
    nt = int(math.floor((L - 0.80) / sa + 1e-9)) + 1
    return {'carriles': via['carriles'], 'ancho': via['anchoCarril'], 'L': L, 'h': caso['pasadores']['h'], 'rp': rp, 'ra': ra,
            'dp': dp, 'sp': sp, 'lp': rp['longitudTabla'], 'np': rp['pasadores'], 'da': da, 'sa': sa, 'la': la, 'nt': nt}


def peso(db, largo):
    return math.pi * (db / 1000) ** 2 / 4 * 7850 * largo


def planilla(g):
    losas = math.ceil(1000 / g['L'] - 1e-9)
    filas = [('Pasadores', g['dp'], g['sp'], g['lp'], losas * g['carriles'] * g['np'])]
    if g['carriles'] > 1:
        filas.append(('Barras de amarre', g['da'], g['sa'], g['la'], losas * (g['carriles'] - 1) * g['nt']))
    return filas


def lineas(doc, capa):
    return [((e.dxf.start.x, e.dxf.start.y), (e.dxf.end.x, e.dxf.end.y)) for e in doc.modelspace().query(f'LINE[layer=="{capa}"]')]


def hay_linea(ls, a, b):
    return any((math.dist(p, a) < TOL and math.dist(q, b) < TOL) or (math.dist(p, b) < TOL and math.dist(q, a) < TOL)
               for p, q in ls)


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Pavimento v', capas=CAPAS, indicadas=True)
    if not r:
        return
    doc = r[0]
    g = geometria(caso)
    L, W, n, h = g['L'], g['ancho'], g['carriles'], g['h']
    cajas = [lam.caja_de(p) for p in lam.polilineas(doc, 'C-ROAD-PAVE', cerradas=True)]
    planta = [c for c in cajas if abs(c[2] - c[0] - 3 * L) < TOL and abs(c[3] - c[1] - n * W) < TOL]
    juntas, barras = lineas(doc, 'C-ROAD-JOIN'), lineas(doc, 'C-ROAD-RBAR')
    if not planta:
        lam.falla(f'{nombre}: falta en C-ROAD-PAVE la planta cerrada de tres losas ({3 * L:.2f} × {n * W:.2f} m)')
    else:
        x0, y0 = planta[0][0], planta[0][1]
        esperadas = 0
        for j in (1, 2):
            x = x0 + j * L
            if not hay_linea(juntas, (x, y0), (x, y0 + n * W)):
                lam.falla(f'{nombre}: falta en C-ROAD-JOIN la junta transversal a {j * L:.2f} m, de borde a borde')
            for c in range(n):
                for i in range(g['np']):
                    y = y0 + c * W + g['sp'] / 2 + i * g['sp']
                    esperadas += 1
                    if not hay_linea(barras, (x - g['lp'] / 2, y), (x + g['lp'] / 2, y)):
                        lam.falla(f"{nombre}: falta en C-ROAD-RBAR el pasador {i + 1} del carril {c + 1} en la junta a "
                                  f"{j * L:.2f} m (LINE de {g['lp']:.2f} m centrada en la junta, a {y - y0:.3f} m del borde)")
        for c in range(1, n):
            y = y0 + c * W
            if not hay_linea(juntas, (x0, y), (x0 + 3 * L, y)):
                lam.falla(f'{nombre}: falta en C-ROAD-JOIN la junta longitudinal a {c * W:.2f} m del borde')
            for losa in range(3):
                ini = losa * L + (L - (g['nt'] - 1) * g['sa']) / 2
                for i in range(g['nt']):
                    x = x0 + ini + i * g['sa']
                    esperadas += 1
                    if not hay_linea(barras, (x, y - g['la'] / 2), (x, y + g['la'] / 2)):
                        lam.falla(f"{nombre}: falta en C-ROAD-RBAR la barra de amarre {i + 1} de la losa {losa + 1} en la "
                                  f"junta longitudinal a {c * W:.2f} m (LINE de {g['la']:.2f} m, a {x - x0:.3f} m del inicio)")
        dentro = [b for b in barras if x0 - TOL <= min(b[0][0], b[1][0]) and max(b[0][0], b[1][0]) <= x0 + 3 * L + TOL
                  and y0 - TOL <= min(b[0][1], b[1][1]) and max(b[0][1], b[1][1]) <= y0 + n * W + TOL]
        if len(dentro) != esperadas:
            lam.falla(f'{nombre}: la planta tiene {len(dentro)} barras en C-ROAD-RBAR; se esperan {esperadas}')
    detalles = [c for c in cajas if abs(c[3] - c[1] - h) < TOL and c not in planta]
    for que, largo in (('pasador', g['lp']),) + ((('barra de amarre', g['la']),) if n > 1 else ()):
        if not any(abs(p[1] - q[1]) < TOL and abs(abs(p[0] - q[0]) - largo) < TOL
                   and any(abs(p[1] - (c[1] + h / 2)) < TOL and c[0] < min(p[0], q[0]) and max(p[0], q[0]) < c[2] for c in detalles)
                   for p, q in barras):
            lam.falla(f'{nombre}: falta el detalle de la junta con el {que} de {largo:.2f} m a media altura de una losa de '
                      f'{h:.2f} m (rectángulo cerrado en C-ROAD-PAVE y LINE horizontal en C-ROAD-RBAR)')
    tx = lam.textos(doc)
    pedidos = ['PLANTA', 'JUNTA TRANSVERSAL', f'{L:.2f}', f'{W:.2f}', f'h = {h:.2f} m',
               f"Pasadores lisos Ø{g['dp']:.1f} mm c/{g['sp'] * 100:.4g} cm, L = {g['lp']:.2f} m",
               f"Esfuerzo portante {g['rp']['esfuerzo']:.1f} MPa"]
    if n > 1:
        pedidos += ['JUNTA LONGITUDINAL', f"Barras de amarre corrugadas Ø{g['da']:.1f} mm c/{g['sa'] * 100:.4g} cm, L = {g['la']:.2f} m",
                    '0.40 m']
    for rotulo in pedidos:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    veredicto = 'Cumple' if g['rp']['cumple'] else 'No cumple'
    if not lam.hay_texto(tx, veredicto) or (g['rp']['cumple'] and lam.hay_texto(tx, 'No cumple')):
        lam.falla(f'{nombre}: el veredicto del pasador debe ser «{veredicto}»')
    print(f'{nombre}: revisada')


def revisar_csv(caso, ruta):
    nombre = os.path.basename(ruta)
    with open(ruta, encoding='utf-8-sig', newline='') as f:
        filas = list(csv.reader(f))
    if not filas or [c.strip() for c in filas[0]] != ENCABEZADO:
        lam.falla(f"{nombre}: la primera fila debe ser {','.join(ENCABEZADO)}")
        return
    tabla = {f[0].strip(): f[1:] for f in filas[1:] if len(f) >= 6}
    g = geometria(caso)
    total = 0.0
    for elem, db, sep, largo, cant in planilla(g):
        kg = cant * peso(db, largo)
        total += kg
        try:
            v = [float(x) for x in tabla[elem]]
            ok = (abs(v[0] - db) < 0.06 and abs(v[1] - sep * 100) < 0.006 and abs(v[2] - largo) < 0.006 and v[3] == cant
                  and abs(v[4] - kg) < 0.6 + 0.002 * kg)
        except (KeyError, ValueError):
            ok = False
        if not ok:
            lam.falla(f'{nombre}: fila {elem} = {tabla.get(elem)}; se espera Ø{db}, c/{sep * 100:.4g} cm, {largo:.2f} m, {cant} por km '
                      f'y {kg:.0f} kg')
    if g['carriles'] == 1 and 'Barras de amarre' in tabla:
        lam.falla(f'{nombre}: con un solo carril no hay junta longitudinal ni barras de amarre')
    try:
        ok = abs(float(tabla['Total'][4]) - total) < 1.5 + 0.002 * total
    except (KeyError, ValueError, IndexError):
        ok = False
    if not ok:
        lam.falla(f"{nombre}: la fila Total debe dar {total:.0f} kg por km (es {tabla.get('Total')})")
    print(f'{nombre}: revisado')


def main():
    lista = casos()
    for c in lista:
        g = geometria(c)
        print(c['id'], [(e, d, s, round(l, 2), n) for e, d, s, l, n in planilla(g)], 'nt', g['nt'], 'np', g['np'], g['rp']['cumple'])
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_pavimento')
    os.makedirs(carpeta, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_pavimento.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            lam.falla(f'tools/planos_pavimento.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        dxf = os.path.join(carpeta, f"{caso['id']}-juntas.dxf")
        tabla = os.path.join(carpeta, f"{caso['id']}-juntas.csv")
        if not (os.path.isfile(dxf) and os.path.isfile(tabla)):
            lam.falla(f"{caso['id']}: falta la lámina o la planilla de juntas")
            continue
        revisar_dxf(caso, dxf)
        revisar_csv(caso, tabla)
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
