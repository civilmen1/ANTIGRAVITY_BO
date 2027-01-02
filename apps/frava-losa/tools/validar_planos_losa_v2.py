#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina y la planilla de aceros de la losa maciza en una dirección y de la
losa nervada (tarea 126). Codex no lo modifica.

Contrato: `node tools/planos_losa.js entrada.json carpeta` acepta además casos
{id, proyecto, tipo, ancho, extensionSuperior, datos}: `tipo` = unaDireccion o nervada, `datos` = la entrada de ese
cálculo, `ancho` = dimensión de la losa perpendicular a la luz (m) y `extensionSuperior` = longitud de las barras
superiores desde la cara del apoyo (m, dato del calculista). Escribe <id>-losa.dxf y <id>-aceros.csv.

Losa en una dirección: sección por la luz, contorno ln × h con el origen abajo a la izquierda. El apoyo exterior (o
el empotramiento del voladizo) queda a la izquierda y el apoyo interior a la derecha; el tramo interior tiene apoyo
interior en los dos extremos. Barras con el eje a recubrimiento + Ø/2 de su cara:
  inferior, de apoyo a apoyo; superior interior y superior exterior, de largo `extensionSuperior` desde su apoyo;
  en voladizo, la superior en todo el vuelo (en la planilla, vuelo + `extensionSuperior` de anclaje en el tramo
  vecino). El acero de temperatura va en corte, como círculos.

Losa nervada: sección transversal de tres módulos (ancho 3·s), con un nervio centrado en cada módulo. Barras
inferiores de cada nervio como círculos a recubrimiento + Ø/2 del fondo. El acero superior del nervio y el de la
loseta se rotulan por su área, porque el cálculo no elige barras para ellos; no entran en la planilla.

Uso: python3 tools/validar_planos_losa_v2.py   (desde apps/frava-losa) → termina con «N fallas».
"""
import json
import os
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_planos_losa as p1  # noqa: E402
import validar_losa_v2 as v2  # noqa: E402

lam = p1.lam
TOL = 0.001
IDS = [('maciza-simple', 'mac-simple', 5.0, 0.0), ('maciza-voladizo', 'mac-voladizo', 4.0, 1.0),
       ('maciza-extremo', 'az-mac-28', 6.0, 1.2), ('maciza-interior', 'mac-interior-corta', 5.0, 0.8),
       ('nervada-simple', 'ner-simple', 4.8, 0.0), ('nervada-extremo', 'ner-extremo', 6.0, 1.4),
       ('nervada-columna', 'az-ner-17', 7.2, 1.5)]


def casos():
    por_id = {c['id']: c for c in v2.casos()}
    return [{'id': nuevo, 'proyecto': 'Edificio de prueba', 'tipo': por_id[pid]['tipo'], 'ancho': ancho,
             'extensionSuperior': ext, 'datos': dict(por_id[pid]['datos'])} for nuevo, pid, ancho, ext in IDS]


def grupos(caso):
    """(resultado, [(posición, None, diámetro, cantidad, longitud m, trazos, None, separación)]).
    En la maciza, cada trazo es (x1, x2, cara) de la barra en la sección; en la nervada no hay trazos."""
    d, ancho, ext = caso['datos'], caso['ancho'], caso['extensionSuperior']
    db, ln = d.get('diametro', 10 if caso['tipo'] == 'unaDireccion' else 12), d['ln']
    if caso['tipo'] == 'nervada':
        r = v2.nervada(d)
        pos = r['nervio']['positivo']
        nervios = round(ancho * 1000 / d['s'])
        g = [('Nervio inferior', None, db, nervios * pos['barras'], ln, [], None, None)] if pos and pos.get('barras') else []
        return r, g
    r = v2.unaDireccion(d)
    f, tramo, g = r['franjas'], d['tramo'], []
    if f['positivo']:
        s = f['positivo']['s']
        g.append(('Inferior', None, db, p1.cantidad(ancho, s), ln, [(0, ln, 'abajo')], None, s))
    if f['negativoInterior']:
        s = f['negativoInterior']['s']
        if tramo == 'voladizo':
            g.append(('Superior interior', None, db, p1.cantidad(ancho, s), ln + ext, [(0, ln, 'arriba')], None, s))
        else:
            trazos = [(ln - ext, ln, 'arriba')] + ([(0, ext, 'arriba')] if tramo == 'interior' else [])
            g.append(('Superior interior', None, db, len(trazos) * p1.cantidad(ancho, s), ext, trazos, None, s))
    if f['negativoExterior']:
        s = f['negativoExterior']['s']
        g.append(('Superior exterior', None, db, p1.cantidad(ancho, s), ext, [(0, ext, 'arriba')], None, s))
    s = r['temperatura']['s']
    g.append(('Temperatura', None, db, p1.cantidad(ln, s), ancho, [], None, s))
    return r, g


def area(pts):
    return abs(sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1]
                   for k in range(len(pts)))) / 2


def comunes(doc, nombre, tx, pedidos, res):
    for rotulo in ['SECCIÓN', 'VISTA ISOMÉTRICA'] + pedidos:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    veredicto = 'Cumple' if res['cumple'] else 'No cumple'
    if not lam.hay_texto(tx, veredicto) or (res['cumple'] and lam.hay_texto(tx, 'No cumple')):
        lam.falla(f'{nombre}: el veredicto de la lámina debe ser «{veredicto}»')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')


def revisar_maciza(caso, doc, nombre):
    d = caso['datos']
    res, gr = grupos(caso)
    ln, h, rec, db = d['ln'], d['h'] / 1000, d.get('recubrimiento', 20), d.get('diametro', 10)
    cajas = [c for c in (lam.caja_de(p) for p in lam.polilineas(doc, 'S-CONC', cerradas=True))
             if abs(c[2] - c[0] - ln) < TOL and abs(c[3] - c[1] - h) < TOL]
    if not cajas:
        lam.falla(f'{nombre}: falta en S-CONC el contorno cerrado de la sección por la luz ({ln:.2f} × {h:.2f} m)')
    else:
        x0, y0 = cajas[0][0], cajas[0][1]
        seg = p1.trazos_rbar(doc)
        ys = {'abajo': (rec + db / 2) / 1000, 'arriba': h - (rec + db / 2) / 1000}
        for pos, _, _, _, _, trazos, _, _ in gr:
            for x1, x2, cara in trazos:
                if not any(abs(a[1] - a[3]) < 1e-6 and abs(a[1] - y0 - ys[cara]) < TOL
                           and abs(min(a[0], a[2]) - x0 - x1) < TOL and abs(max(a[0], a[2]) - x0 - x2) < TOL for a in seg):
                    lam.falla(f'{nombre}: falta en S-CONC-RBAR la barra «{pos}» de x = {x1:.2f} a {x2:.2f} m, con el eje '
                              f'a {ys[cara] * 1000:.0f} mm del fondo')
        circulos = sum(1 for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]') if abs(e.dxf.radius - db / 2000) < 1e-4)
        if circulos < 3:
            lam.falla(f'{nombre}: el acero de temperatura debe ir en corte (al menos 3 círculos de Ø{db} en S-CONC-RBAR)')
    pedidos = [f'{ln:.2f}', f"h = {d['h']} mm"] + [f'{g[0]}: Ø{g[2]} c/{g[7] / 10:g} cm' for g in gr]
    if d['tramo'] != 'simple':
        pedidos.append(f"{caso['extensionSuperior']:.2f}")
    comunes(doc, nombre, lam.textos(doc), pedidos, res)


def revisar_nervada(caso, doc, nombre):
    d = caso['datos']
    res, gr = grupos(caso)
    s, h, hf, bw = d['s'] / 1000, d['h'] / 1000, d['hf'] / 1000, d['bw'] / 1000
    rec, db = d.get('recubrimiento', 20), d.get('diametro', 12)
    esperada = 3 * (s * hf + bw * (h - hf))
    origen = None
    for p in lam.polilineas(doc, 'S-CONC', cerradas=True):
        c = lam.caja_de(p)
        if abs(c[2] - c[0] - 3 * s) < TOL and abs(c[3] - c[1] - h) < TOL and abs(area(p) - esperada) < 1e-4:
            origen = (c[0], c[1])
    if origen is None:
        lam.falla(f'{nombre}: falta en S-CONC la sección transversal de tres módulos ({3 * s:.2f} × {h:.2f} m, área '
                  f'{esperada:.4f} m²: loseta de {hf * 1000:.0f} mm y tres nervios de {bw * 1000:.0f} mm centrados)')
    pos = res['nervio']['positivo']
    if origen is not None and pos and pos.get('barras'):
        y = (rec + db / 2) / 1000
        cir = [(e.dxf.center.x - origen[0], e.dxf.center.y - origen[1])
               for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]') if abs(e.dxf.radius - db / 2000) < 1e-4]
        for k in range(3):
            xc = (k + 0.5) * s
            n = sum(1 for x, yy in cir if abs(x - xc) <= bw / 2 - (rec + db / 2) / 1000 + TOL and abs(yy - y) < TOL)
            if n != pos['barras']:
                lam.falla(f"{nombre}: el nervio {k + 1} debe tener {pos['barras']} círculo(s) de Ø{db} con el eje a "
                          f'{y * 1000:.0f} mm del fondo y dentro del recubrimiento lateral (hay {n})')
    pedidos = [f"h = {d['h']} mm", f"hf = {d['hf']} mm", f"bw = {d['bw']} mm", f"s = {d['s']} mm", f"{d['ln']:.2f}",
               f"Loseta: As ≥ {res['loseta']['As']:.0f} mm²/m, s ≤ {res['loseta']['sMax'] / 10:g} cm"]
    if pos and pos.get('barras'):
        pedidos.append(f"Nervio: {pos['barras']} Ø{db}")
    for clave, que in (('negativoInterior', 'Superior interior'), ('negativoExterior', 'Superior exterior')):
        f = res['nervio'][clave]
        if f and f.get('As'):
            pedidos.append(f"{que}: As ≥ {f['As']:.0f} mm² por nervio")
    if res['riostras']:
        pedidos.append(f"Riostras: {res['riostras']}")
    comunes(doc, nombre, lam.textos(doc), pedidos, res)


def main():
    p1.grupos = grupos                    # revisar_csv de la versión 1 con la planilla de estos casos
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
        nombre = os.path.basename(dxf)
        r = lam.revisar_lamina(dxf, nombre, version='FRAVA Losa v', capas=p1.CAPAS, indicadas=True)
        if r:
            (revisar_nervada if caso['tipo'] == 'nervada' else revisar_maciza)(caso, r[0], nombre)
            print(f'{nombre}: revisada')
        p1.revisar_csv(caso, tabla)
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
