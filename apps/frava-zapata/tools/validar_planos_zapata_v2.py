#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina y la planilla de aceros de la zapata combinada y del cabezal de
pilotes (tarea 127). Codex no lo modifica.

Contrato: `node tools/planos_zapata.js entrada.json carpeta` acepta además `tipo` = combinada o cabezal, con
`datos` = la entrada de ese cálculo. Escribe <id>-zapata.dxf y <id>-aceros.csv.

Zapata combinada (m): planta L × B con L horizontal; las columnas con su centro en x = a1 y x = a1 + s desde el
borde izquierdo, sobre el eje longitudinal. Corte longitudinal L × h. La planilla lleva el acero longitudinal
inferior y superior (barras de L − 2·recubrimiento), el transversal bajo cada columna (barras de B −
2·recubrimiento), los ganchos que pida el anclaje y los pasadores; el transversal mínimo del resto se rotula por área, porque el cálculo no elige barras para él.

Cabezal (m): planta B × L con B horizontal (dirección X), columna centrada y un círculo por pilote, de su
diámetro, en la retícula centrada. Corte B × h. Planilla como la de la zapata aislada.

Uso: python3 tools/validar_planos_zapata_v2.py   (desde apps/frava-zapata) → termina con «N fallas».
"""
import json
import os
import re
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_planos_zapata as p1  # noqa: E402
import validar_zapata_v2 as v2  # noqa: E402

lam = p1.lam
TOL = 0.001
IDS = [('combinada-base', 'comb-base'), ('combinada-interior', 'comb-interior'), ('combinada-fy280', 'comb-fy280'),
       ('cabezal-2', 'cab-2'), ('cabezal-4', 'cab-4'), ('cabezal-6', 'cab-6'), ('cabezal-9', 'cab-9'), ('cabezal-union', 'cab-union-25')]
TRANSVERSALES = (('transversal1', 'Transversal columna 1'), ('transversal2', 'Transversal columna 2'))
LONGITUDINALES = (('longitudinalInferior', 'Longitudinal inferior'), ('longitudinalSuperior', 'Longitudinal superior'))


def casos():
    por_id = {c['id']: c for c in v2.casos()}
    return [{**por_id[pid], 'id': nuevo, 'proyecto': 'Edificio de prueba'} for nuevo, pid in IDS]


def planilla(caso):
    d = caso['datos']
    ref = v2.referencia({'tipo': caso['tipo'], 'datos': d})
    rec, db = d.get('recubrimiento', 75), d.get('diametro', 16)
    if caso['tipo'] == 'cabezal':
        return [(eje, db, ref['flexion' + eje]['barras'], p1.largo_barra(luz, rec, db, *[ref['anclaje' + eje]['tipo']] * 2))
                for eje, luz in (('X', ref['B']), ('Y', ref['L']))] + [p1.fila_pasadores('Pasadores', p1.vz.barras_union(ref))]
    filas = [(pos, db, ref[k]['barras'], p1.largo_barra(d['L'], rec, db, *(ref['anclaje' + k[12:] + n]['tipo'] for n in '12')))
             for k, pos in LONGITUDINALES]
    filas += [(pos, db, ref[k]['barras'], p1.largo_barra(d['B'], rec, db, *[ref['anclajeTransversal' + k[-1]]['tipo']] * 2))
              for k, pos in TRANSVERSALES]
    return filas + [p1.fila_pasadores('Pasadores C' + n, ref['pasadores' + n]) for n in '12']


def cajas_de(doc):
    return [lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC', cerradas=True)]


def comunes(doc, nombre, tx, pedidos, ref):
    for rotulo in ['PLANTA', 'CORTE A-A', 'VISTA ISOMÉTRICA'] + pedidos:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
    if not lam.hay_texto(tx, veredicto) or (ref['cumple'] and lam.hay_texto(tx, 'No cumple')):
        lam.falla(f'{nombre}: el veredicto de la lámina debe ser «{veredicto}»')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'S-CONC-RBAR']) < 4:
        lam.falla(f'{nombre}: se esperan en S-CONC-RBAR las barras de la planta y del corte')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')


def revisar_combinada(caso, doc, nombre):
    d = caso['datos']
    ref = v2.combinada(d)
    L, B, h, a1, s, db = d['L'], d['B'], d['h'], d['a1'], d['s'], d.get('diametro', 16)
    cajas = cajas_de(doc)
    planta = [c for c in cajas if abs(c[2] - c[0] - L) < TOL and abs(c[3] - c[1] - B) < TOL]
    if not planta:
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la planta ({L:.2f} × {B:.2f} m, L horizontal)')
    else:
        x0, y0 = planta[0][0], planta[0][1]
        for n, x, cx, cy in ((1, a1, d['c1x'], d['c1y']), (2, a1 + s, d['c2x'], d['c2y'])):
            if not any(abs(c[0] - (x0 + x - cx / 2)) < TOL and abs(c[2] - (x0 + x + cx / 2)) < TOL
                       and abs(c[1] - (y0 + B / 2 - cy / 2)) < TOL and abs(c[3] - (y0 + B / 2 + cy / 2)) < TOL for c in cajas):
                lam.falla(f'{nombre}: falta en S-CONC la columna {n} ({cx:.2f} × {cy:.2f} m) con su centro a {x:.2f} m '
                          'del borde izquierdo, sobre el eje longitudinal')
    if not p1.tiene_caja(cajas, L, h):
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado del corte longitudinal ({L:.2f} × {h:.2f} m)')
    pedidos = [f'{L:.2f}', f'{B:.2f}', f'{h:.2f}', f'{s:.2f}',
               f"Transversal en el resto: As ≥ {ref['transversalMinimo']:.0f} mm²/m"]
    pedidos += [f"{pos}: {ref[k]['barras']} Ø{db}" for k, pos in LONGITUDINALES]
    pedidos += [f"{pos}: {ref[k]['barras']} Ø{db} en {ref[k]['ancho']:.2f} m" for k, pos in TRANSVERSALES]
    comunes(doc, nombre, lam.textos(doc), pedidos, ref)


def revisar_cabezal(caso, doc, nombre):
    d = caso['datos']
    ref = v2.cabezal(d)
    B, L, h, dp, db = ref['B'], ref['L'], d['h'], d['dp'], d.get('diametro', 16)
    nx, ny, sx, sy = d['nx'], d['ny'], d.get('sx', 0), d.get('sy', 0)
    cajas = cajas_de(doc)
    planta = [c for c in cajas if abs(c[2] - c[0] - B) < TOL and abs(c[3] - c[1] - L) < TOL]
    if not planta:
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la planta ({B:.2f} × {L:.2f} m, B horizontal)')
    else:
        xc, yc = (planta[0][0] + planta[0][2]) / 2, (planta[0][1] + planta[0][3]) / 2
        if not any(abs(c[0] - (xc - d['cx'] / 2)) < TOL and abs(c[2] - (xc + d['cx'] / 2)) < TOL
                   and abs(c[1] - (yc - d['cy'] / 2)) < TOL and abs(c[3] - (yc + d['cy'] / 2)) < TOL for c in cajas):
            lam.falla(f"{nombre}: falta en S-CONC la columna centrada ({d['cx']:.2f} × {d['cy']:.2f} m)")
        cir = [(e.dxf.center.x - xc, e.dxf.center.y - yc) for e in doc.modelspace().query('CIRCLE[layer=="S-CONC"]')
               if abs(e.dxf.radius - dp / 2) < TOL]
        for i in range(nx):
            for j in range(ny):
                x, y = (i - (nx - 1) / 2) * sx, (j - (ny - 1) / 2) * sy
                if not any(abs(a - x) < TOL and abs(b - y) < TOL for a, b in cir):
                    lam.falla(f'{nombre}: falta en S-CONC el pilote en ({x:.2f}, {y:.2f}) m respecto del centro, como '
                              f'CIRCLE de diámetro {dp:.2f} m')
        if len(cir) != nx * ny:
            lam.falla(f'{nombre}: hay {len(cir)} pilotes dibujados en planta; se esperan {nx * ny}')
    if not p1.tiene_caja(cajas, B, h):
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado del corte ({B:.2f} × {h:.2f} m)')
    tx = lam.textos(doc)
    for eje in ('X', 'Y'):
        f = ref['flexion' + eje]
        if not any((m := re.search(rf'en {eje}: (\d+) Ø(\d+) c/(\d+(?:\.\d)?) cm', t)) and int(m.group(1)) == f['barras']
                   and int(m.group(2)) == db and abs(float(m.group(3)) - f['separacion'] / 10) <= 0.06 for t in tx):
            lam.falla(f"{nombre}: falta el rótulo «en {eje}: {f['barras']} Ø{db} c/{f['separacion'] / 10:.1f} cm»")
    pedidos = [f'{B:.2f}', f'{L:.2f}', f'{h:.2f}', f'{nx * ny} pilotes Ø{dp:.2f} m',
               f"Empotramiento del pilote {d.get('empotramiento', 100):.0f} mm", f"Reacción máxima {ref['Rmax']:.0f} kN"]
    p1.rotulo_union(ref, tx, nombre)
    comunes(doc, nombre, tx, pedidos, ref)


def main():
    p1.planilla = planilla                # revisar_csv de la versión 1 con la planilla de estos casos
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
        nombre = os.path.basename(dxf)
        r = lam.revisar_lamina(dxf, nombre, version='FRAVA Zapata v', capas=p1.CAPAS, indicadas=True)
        if r:
            (revisar_cabezal if caso['tipo'] == 'cabezal' else revisar_combinada)(caso, r[0], nombre)
            print(f'{nombre}: revisada')
        p1.revisar_csv(caso, tabla)
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
