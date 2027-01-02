#!/usr/bin/env python3
"""Validador independiente de la lámina y de la planilla de aceros de FRAVA Losa (tarea 110).
Lo escribe Claude; Codex no lo modifica.

Comprueba:
  - la lámina A3 con las reglas comunes de apps/frava-vial/tools/validar_planos_vial.py (R2010, cajetín, escalas
    normalizadas, texto ≥ 2.0 mm, grosores ISO 128, sin solapes), con cajetín «Indicadas» y un rótulo de escala por
    ventana;
  - la planta del panel con una barra representativa por cada grupo de armado, la sección y la vista isométrica,
    contra validar_losa.py;
  - la planilla de aceros en CSV.

Convención de la planta: el lado largo (lb) va horizontal y el corto (la) vertical. Los bordes largos son el de abajo
y el de arriba; los cortos, el izquierdo y el derecho. Con un solo borde largo continuo, es el de arriba; con un solo
borde corto continuo, es el derecho: la misma convención del esquema de bordes de la memoria (tarea 109).

Contrato: `node tools/planos_losa.js entrada.json carpeta` escribe, por caso, <id>-losa.dxf y <id>-aceros.csv.
Uso: python3 tools/validar_planos_losa.py   (desde apps/frava-losa) → termina con «N fallas».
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
import validar_losa as vl  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

CAPAS = {'S-CONC': 70, 'S-CONC-RBAR': 35}
TOL = 0.001


def casos():
    base = {'h': 150, 'fc': 25, 'cargaMuerta': 1.5, 'cargaViva': 3.0}
    return [{'id': 'losa-interior', 'proyecto': 'Edificio de prueba', 'extensionSuperior': 1.00,
             'panel': dict(base, la=4.0, lb=5.0, caso=2)},
            {'id': 'losa-esquina', 'proyecto': 'Edificio de prueba', 'extensionSuperior': 0.75,
             'panel': dict(base, la=3.0, lb=6.0, caso=4)},
            {'id': 'losa-borde', 'proyecto': 'Edificio de prueba', 'extensionSuperior': 1.10,
             'panel': {'la': 4.5, 'lb': 6.0, 'caso': 6, 'h': 180, 'fc': 28, 'diametro': 12, 'cargaMuerta': 2.0,
                       'cargaViva': 5.0}}]


def cantidad(largo, s):
    return int(math.floor(largo * 1000 / s + 1e-9)) + 1


def grupos(caso):
    """Grupos de armado: (posición, rótulo en la lámina, clave del armado, diámetro, cantidad, longitud m, trazos).
    Cada trazo es (x1, y1, x2, y2) de la barra representativa, relativo a la esquina inferior izquierda del panel."""
    d = caso['panel']
    r = vl.panel(d)
    la, lb, ext, db = d['la'], d['lb'], caso['extensionSuperior'], d.get('diametro', 10)
    na, nb = vl.CONTINUOS[d['caso']]
    arm = r['armado']
    g = [('Inferior corta', 'aPos', cantidad(lb, arm['aPos']['s']), la, 'v', [None]),
         ('Inferior larga', 'bPos', cantidad(la, arm['bPos']['s']), lb, 'h', [None])]
    largos = ['arriba', 'abajo']
    cortos = ['derecha', 'izquierda']
    for pos, clave, bordes, largo_borde, sentido in (
            ('Superior corta continua', 'aNeg', largos[:na], lb, 'v'),
            ('Superior corta discontinua', 'aNegDiscontinuo', largos[na:], lb, 'v'),
            ('Superior larga continua', 'bNeg', cortos[:nb], la, 'h'),
            ('Superior larga discontinua', 'bNegDiscontinuo', cortos[nb:], la, 'h')):
        if bordes:
            g.append((pos, clave, len(bordes) * cantidad(largo_borde, arm[clave]['s']), ext, sentido, bordes))
    return r, [(pos, clave, db, n, largo, sentido, bordes, arm[clave]['s']) for pos, clave, n, largo, sentido, bordes in g]


def piezas_esquina(caso, r):
    """Barras de esquina: (posición, cantidad, longitud m, separación). Cada capa llena un cuadrado de lb/5 por esquina."""
    e = r.get('esquinas')
    if e is None:
        return []
    nombres = (('superiorA', 'Esquina superior corta'), ('superiorB', 'Esquina superior larga'),
               ('inferiorA', 'Esquina inferior corta'), ('inferiorB', 'Esquina inferior larga'))
    return [(n, len(e['cuales']) * cantidad(e['lado'], e[k]['s']), e['lado'], e[k]['s']) for k, n in nombres if e[k]['s']]


def peso_barra(db, largo):
    return math.pi * (db / 1000) ** 2 / 4 * 7850 * largo          # kg, acero de 7850 kg/m³


def trazos_rbar(doc):
    """Segmentos rectos de dos puntos en S-CONC-RBAR: [(x1, y1, x2, y2)]."""
    seg = []
    for p in lam.polilineas(doc, 'S-CONC-RBAR', cerradas=False):
        if len(p) == 2:
            seg.append((p[0][0], p[0][1], p[1][0], p[1][1]))
    for e in doc.modelspace().query('LINE[layer=="S-CONC-RBAR"]'):
        seg.append((e.dxf.start.x, e.dxf.start.y, e.dxf.end.x, e.dxf.end.y))
    return seg


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Losa v', capas=CAPAS, indicadas=True)
    if not r:
        return
    doc = r[0]
    d = caso['panel']
    la, lb, h, ext = d['la'], d['lb'], d['h'], caso['extensionSuperior']
    res, gr = grupos(caso)
    cajas = [lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC', cerradas=True)]
    planta = [c for c in cajas if abs(c[2] - c[0] - lb) < TOL and abs(c[3] - c[1] - la) < TOL]
    if not planta:
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la planta ({lb:.2f} × {la:.2f} m, lb horizontal)')
    if not any(abs(c[2] - c[0] - la) < TOL and abs(c[3] - c[1] - h / 1000) < TOL for c in cajas):
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la sección por la luz corta ({la:.2f} × {h / 1000:.2f} m)')
    tx = lam.textos(doc)
    seg = trazos_rbar(doc)
    if planta:
        x0, y0 = planta[0][0], planta[0][1]

        def hay(sentido, largo, borde):
            for x1, y1, x2, y2 in seg:
                if sentido == 'v':
                    if abs(x1 - x2) > 1e-6 or abs(abs(y2 - y1) - largo) > TOL or not (x0 - TOL <= x1 <= x0 + lb + TOL):
                        continue
                    lo = min(y1, y2) - y0
                    if (borde is None and abs(lo) < TOL) or (borde == 'abajo' and abs(lo) < TOL) or \
                            (borde == 'arriba' and abs(lo + largo - la) < TOL):
                        return True
                else:
                    if abs(y1 - y2) > 1e-6 or abs(abs(x2 - x1) - largo) > TOL or not (y0 - TOL <= y1 <= y0 + la + TOL):
                        continue
                    lo = min(x1, x2) - x0
                    if (borde is None and abs(lo) < TOL) or (borde == 'izquierda' and abs(lo) < TOL) or \
                            (borde == 'derecha' and abs(lo + largo - lb) < TOL):
                        return True
            return False

        for pos, clave, db, n, largo, sentido, bordes, s in gr:
            for borde in bordes:
                if not hay(sentido, largo, borde):
                    donde = 'de borde a borde' if borde is None else f'desde el borde de {borde}'
                    lam.falla(f'{nombre}: falta en S-CONC-RBAR la barra representativa «{pos}» '
                              f"({'vertical' if sentido == 'v' else 'horizontal'}, {largo:.2f} m, {donde})")
    pedidos = ['PLANTA', 'SECCIÓN', 'VISTA ISOMÉTRICA', f'{lb:.2f}', f'{la:.2f}', f'h = {h} mm', f'{ext:.2f}']
    for pos, clave, db, n, largo, sentido, bordes, s in gr:
        pedidos.append(f'{pos}: Ø{db} c/{s / 10:g} cm')
    esq = piezas_esquina(caso, res)
    for pos, n, largo, s in esq:
        pedidos.append(f'{pos}: Ø{db} c/{s / 10:g} cm')
    if esq:
        pedidos.append(f"{res['esquinas']['lado']:.2f}")
    elif any('squina' in t for t in map(str, tx)):
        lam.falla(f'{nombre}: el caso {d["caso"]} no tiene esquinas exteriores')
    if planta:
        for cual in (res['esquinas'] or {'cuales': []})['cuales']:
            lado = res['esquinas']['lado']
            u = x0 + (lb - lado if 'E' in cual else 0)
            v = y0 + (la - lado if 'N' in cual else 0)
            dentro = [p for p in seg if u - TOL <= min(p[0], p[2]) and max(p[0], p[2]) <= u + lado + TOL
                      and v - TOL <= min(p[1], p[3]) and max(p[1], p[3]) <= v + lado + TOL]
            for sentido, largo in (('v', lambda p: abs(p[3] - p[1])), ('h', lambda p: abs(p[2] - p[0]))):
                if not any(abs(largo(p) - lado) < TOL for p in dentro):
                    lam.falla(f'{nombre}: en la planta falta una barra {sentido} de {lado:.2f} m en la esquina {cual}')
    na, nb = vl.CONTINUOS[d['caso']]
    if na + nb:
        pedidos.append('Borde continuo')
    if na + nb < 4:
        pedidos.append('Borde discontinuo')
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
    res, gr = grupos(caso)
    lista = [(pos, db, n, largo) for pos, clave, db, n, largo, *_ in gr]
    lista += [(pos, gr[0][2], n, largo) for pos, n, largo, s in piezas_esquina(caso, res)]
    for pos, db, n, largo in lista:
        peso = n * peso_barra(db, largo)
        total += peso
        try:
            v = [float(x) for x in tabla[pos]]
            ok = v[0] == db and v[1] == n and abs(v[2] - largo) < 0.006 and abs(v[3] - peso) < 0.06 + 0.002 * peso
        except (KeyError, ValueError):
            ok = False
        if not ok:
            lam.falla(f'{nombre}: fila {pos} = {tabla.get(pos)}; se espera Ø{db}, {n} piezas de {largo:.2f} m y {peso:.1f} kg')
    sobran = set(tabla) - {g[0] for g in lista} - {'Total'}
    if sobran:
        lam.falla(f'{nombre}: filas que no corresponden a este caso de bordes: {sorted(sobran)}')
    try:
        ok = abs(float(tabla['Total'][3]) - total) < 0.15 + 0.002 * total
    except (KeyError, ValueError):
        ok = False
    if not ok:
        lam.falla(f"{nombre}: la fila Total debe dar {total:.1f} kg (es {tabla.get('Total')})")
    print(f'{nombre}: revisado')


def main():
    lista = casos()
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_losa')
    os.makedirs(carpeta, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_losa.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            lam.falla(f'tools/planos_losa.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        dxf = os.path.join(carpeta, f"{caso['id']}-losa.dxf")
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
