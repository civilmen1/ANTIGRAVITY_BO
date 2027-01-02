#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina y la planilla de aceros de la viga T, L, T aislada y de la viga
con acero en dos capas (tarea 125). Codex no lo modifica.

Contrato: `node tools/planos_viga.js entrada.json carpeta` acepta además casos {id, proyecto, luz, flexionT,
cortante}: `flexionT` es la entrada del cálculo `flexionT` y `cortante` trae {Vu} y, si se quiere, fyt y ramas.
Escribe <id>-viga.dxf y <id>-aceros.csv, como en la versión 1.

Cortante: se calcula con el motor de la versión 1 sobre el alma (b = bw) y con la altura útil del centroide del
acero que da `flexionT` (se le pasa la altura equivalente h − (d1 − d), que con una sola capa es h).

Convención de la sección (m): la cara inferior del alma abajo; en T y aislada el ala centrada sobre el alma; en L
el ala sale hacia la derecha. El ancho de ala dibujado es el efectivo bf del cálculo.

Uso: python3 tools/validar_planos_viga_v2.py   (desde apps/frava-viga) → termina con «N fallas».
"""
import json
import math
import os
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_planos_viga as p1  # noqa: E402
import validar_viga_v2 as v2  # noqa: E402

lam, vv = p1.lam, p1.vv
TOL = 0.001
IDS = [('viga-t', 't-ala', 250), ('viga-t-dos-capas', 't-dos-capas', 380), ('viga-l', 'l-borde', 200),
       ('viga-aislada', 'aislada-diseno', 260), ('viga-rect-dos-capas', 'rect-dos-capas', 520)]


def casos():
    por_id = {c['id']: c for c in v2.casos()}
    lista = []
    for nuevo, pid, Vu in IDS:
        d = dict(por_id[pid]['datos'])
        lista.append({'id': nuevo, 'proyecto': 'Edificio de prueba', 'luz': float(d.get('L', 7)), 'flexionT': d,
                      'cortante': {'Vu': Vu}})
    return lista


def referencias(caso):
    d = caso['flexionT']
    fle, s = v2.flexionT(d), v2.seccion(d)
    c = dict(b=s['bw'], h=s['h'] - (s['d1'] - fle['d']), fc=s['fc'], fy=s['fy'], recubrimiento=d.get('recubrimiento', 40),
             estribo=d.get('estribo', 10), diametro=s['db'], **caso['cortante'])
    return fle, s, vv.cortante(c)


def planilla(caso):
    fle, s, cor = referencias(caso)
    d = caso['flexionT']
    rec, est = d.get('recubrimiento', 40), d.get('estribo', 10)
    filas = [('Inferior', s['db'], sum(fle['barras']), caso['luz'])]
    if cor['s']:
        perimetro = 2 * ((s['bw'] - 2 * rec) + (s['h'] - 2 * rec)) / 1000
        filas.append(('Estribo', est, int(math.floor(caso['luz'] * 1000 / cor['s'] + 1e-9)) + 1, perimetro))
    return filas


def contorno(s):
    """Vértices de la sección (m) desde la esquina inferior izquierda de su caja."""
    bw, bf, h, hf = (s[k] / 1000 for k in ('bw', 'bf', 'h', 'hf'))
    if s['forma'] == 'rectangular':
        return [(0, 0), (bw, 0), (bw, h), (0, h)], 0.0
    x0 = 0.0 if s['forma'] == 'L' else (bf - bw) / 2
    pts = [(x0, 0), (x0 + bw, 0), (x0 + bw, h - hf), (bf, h - hf), (bf, h), (0, h)]
    if x0 > 0:
        pts += [(0, h - hf), (x0, h - hf)]
    return pts, x0


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Viga v', capas=p1.CAPAS, indicadas=True)
    if not r:
        return
    doc, d = r[0], caso['flexionT']
    fle, s, cor = referencias(caso)
    bw, bf, h, hf, luz = s['bw'] / 1000, s['bf'] / 1000, s['h'] / 1000, s['hf'] / 1000, caso['luz']
    rec, est, db = d.get('recubrimiento', 40), d.get('estribo', 10), s['db']
    sep = d.get('separacionCapas', 25)
    vert, x0 = contorno(s)
    esperada = p1_area(vert)
    origen = None
    for p in lam.polilineas(doc, 'S-CONC', cerradas=True):
        c = lam.caja_de(p)
        rel = [(q[0] - c[0], q[1] - c[1]) for q in p]
        if abs(p1_area(p) - esperada) < 1e-4 and all(any(abs(a - x) < TOL and abs(b - y) < TOL for a, b in rel) for x, y in vert):
            origen = (c[0], c[1])
    if origen is None:
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la sección {s["forma"]} (ala efectiva '
                  f'{bf:.2f} m, alma {bw:.2f} m, h {h:.2f} m, hf {hf:.2f} m; el ala de la L sale a la derecha)')
    if not any(abs(c[2] - c[0] - luz) < TOL and abs(c[3] - c[1] - h) < TOL
               for c in (lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC', cerradas=True))):
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la viga en alzado ({luz:.2f} × {h:.2f} m)')
    n1, n2 = fle['barras']
    barras = [(e.dxf.center.x, e.dxf.center.y) for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]')
              if abs(e.dxf.radius - db / 2000) < 1e-4]
    if len(barras) != n1 + n2:
        lam.falla(f'{nombre}: hay {len(barras)} círculos de Ø{db} en S-CONC-RBAR; se esperan {n1 + n2} barras')
    elif origen is not None:
        y1 = (rec + est + db / 2) / 1000
        y2 = y1 + (db + sep) / 1000
        rel = [(x - origen[0], y - origen[1]) for x, y in barras]
        c1 = [q for q in rel if abs(q[1] - y1) < TOL]
        c2 = [q for q in rel if abs(q[1] - y2) < TOL]
        if len(c1) != n1 or len(c2) != n2:
            lam.falla(f'{nombre}: las barras deben ir {n1} en la capa inferior (eje a {y1 * 1000:.1f} mm del fondo) y '
                      f'{n2} en la segunda (eje a {y2 * 1000:.1f} mm); hay {len(c1)} y {len(c2)}')
        izq, der = x0 + (rec + est + db / 2) / 1000, x0 + bw - (rec + est + db / 2) / 1000
        if any(q[0] < izq - TOL or q[0] > der + TOL for q in rel):
            lam.falla(f'{nombre}: todas las barras deben quedar dentro del estribo del alma')
        elif c1 and (abs(min(q[0] for q in c1) - izq) > TOL or abs(max(q[0] for q in c1) - der) > TOL):
            lam.falla(f'{nombre}: las barras extremas de la capa inferior van en las esquinas del estribo')
    tx = lam.textos(doc)
    pedidos = ['SECCIÓN', 'ALZADO', 'VISTA ISOMÉTRICA', f'{h:.2f}', f'{luz:.2f}', f'{n1 + n2} Ø{db}']
    pedidos += [f'{bw:.2f}'] if s['forma'] == 'rectangular' else [f'bf = {bf:.2f}', f'bw = {bw:.2f}', f'hf = {hf:.2f}']
    if n2:
        pedidos.append(f'{n1} + {n2} en dos capas')
    eb, eh = bw - 2 * rec / 1000, h - 2 * rec / 1000
    cerradas = [lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC-RBAR', cerradas=True)]
    if cor['s']:
        pedidos.append(f"Estribos Ø{est} c/{cor['s'] / 10:g} cm")
        if not any(abs(c[2] - c[0] - eb) < TOL and abs(c[3] - c[1] - eh) < TOL for c in cerradas):
            lam.falla(f'{nombre}: falta en S-CONC-RBAR el estribo cerrado del alma ({eb:.3f} × {eh:.3f} m, cara exterior)')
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


def p1_area(pts):
    return abs(sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1]
                   for k in range(len(pts)))) / 2


def main():
    p1.planilla = planilla                # revisar_csv de la versión 1 con la planilla de estos casos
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
        p1.revisar_csv(caso, tabla)
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
