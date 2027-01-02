#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina y la planilla de aceros de la columna circular (tarea 124).
Codex no lo modifica.

Mismo contrato que validar_planos_columna.py: `node tools/planos_columna.js entrada.json carpeta` escribe, por caso,
<id>-columna.dxf y <id>-aceros.csv. Aquí los casos traen `datos.seccion` = «circular».

Comprueba, además de las reglas comunes de lámina:
  - la sección: el contorno como CIRCLE en S-CONC (radio D/2); el estribo circular o la espiral como CIRCLE
    concéntrico en S-CONC-RBAR por su cara exterior (radio D/2 − recubrimiento); un círculo por barra, del diámetro
    real, con el centro a D/2 − recubrimiento − Ø transversal − Ø/2 del eje, repartidas a ángulos iguales y con una
    barra sobre el eje vertical (la convención del motor: la primera barra en la fibra más comprimida);
  - el diagrama de interacción de validar_columna_v2.py y la vista isométrica;
  - la planilla: barras longitudinales rectas; estribos circulares por su eje, sin traslapo ni ganchos; espiral por
    su eje con 1,5 vueltas adicionales en cada extremo (NSR-10 C.7.10.4.4).

Uso: python3 tools/validar_planos_columna_v2.py   (desde apps/frava-columna) → termina con «N fallas».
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
import validar_planos_columna as p1  # noqa: E402
import validar_columna_v2 as v2  # noqa: E402

lam = p1.lam
TOL = 0.001


def casos():
    por_id = {c['id']: c for c in v2.casos()}
    obra = {'proyecto': 'Edificio de prueba', 'altura': 3.0}
    grande = dict(por_id['cir-estribos']['datos'], D=800,
                  armado={'barras': 12, 'diametro': 25, 'recubrimiento': 40, 'estribo': 10})
    return [{**por_id['cir-espiral'], 'id': 'circular-espiral', **obra, 'separacionEstribos': 60},
            {**por_id['cir-estribos'], 'id': 'circular-estribos', **obra, 'separacionEstribos': 300},
            {**por_id['cver-centrada'], 'id': 'circular-verificar', **obra, 'altura': 4.5, 'separacionEstribos': 50},
            {'tipo': 'diagrama', 'datos': grande, 'id': 'circular-grande', **obra, 'altura': 6.0,
             'separacionEstribos': 400}]


def planilla(caso):
    """[(posición, diámetro mm, cantidad, longitud m)]."""
    d, a = caso['datos'], caso['datos']['armado']
    rec, est = a.get('recubrimiento', 40), a.get('estribo', 10)
    eje = math.pi * (d['D'] - 2 * rec - est)                     # mm, una vuelta por el eje de la barra transversal
    s, alto = caso['separacionEstribos'], caso['altura'] * 1000
    filas = [('Longitudinal', a['diametro'], a['barras'], caso['altura'])]
    if d.get('refuerzoTransversal') == 'espiral':
        vueltas = alto / s + 3                                   # 1,5 vueltas de anclaje en cada extremo
        filas.append(('Espiral', est, 1, vueltas * math.hypot(eje, s) / 1000))
    else:
        filas.append(('Estribo', est, int(math.floor(alto / s + 1e-9)) + 1, eje / 1000))
    return filas


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Columna v', capas=p1.CAPAS, indicadas=True)
    if not r:
        return
    doc, d, a = r[0], caso['datos'], caso['datos']['armado']
    ref = v2.diagrama(d)
    D, n, db = d['D'] / 1000, a['barras'], a['diametro']
    rec, est = a.get('recubrimiento', 40), a.get('estribo', 10)
    espiral = d.get('refuerzoTransversal') == 'espiral'
    centro = None
    for e in doc.modelspace().query('CIRCLE[layer=="S-CONC"]'):
        if abs(e.dxf.radius - D / 2) < TOL:
            centro = (e.dxf.center.x, e.dxf.center.y)
    if centro is None:
        lam.falla(f'{nombre}: falta en S-CONC el contorno de la sección como CIRCLE de radio {D / 2:.3f} m')
    else:
        circ = [(e.dxf.center.x - centro[0], e.dxf.center.y - centro[1], e.dxf.radius)
                for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]')]
        rt = D / 2 - rec / 1000
        if not any(math.hypot(x, y) < TOL and abs(rr - rt) < TOL for x, y, rr in circ):
            lam.falla(f'{nombre}: falta en S-CONC-RBAR el {"paso de la espiral" if espiral else "estribo circular"} '
                      f'como CIRCLE concéntrico de radio {rt:.3f} m (cara exterior)')
        rs = D / 2 - (rec + est + db / 2) / 1000
        barras = [(x, y) for x, y, rr in circ if abs(rr - db / 2000) < 1e-4]
        if len(barras) != n or any(abs(math.hypot(x, y) - rs) > TOL for x, y in barras):
            lam.falla(f'{nombre}: se esperan {n} círculos de Ø{db} en S-CONC-RBAR con el centro a {rs:.3f} m del eje '
                      f'(hay {len(barras)})')
        else:
            ang = sorted(math.degrees(math.atan2(y, x)) % 360 for x, y in barras)
            pasos = [(ang[(k + 1) % n] - ang[k]) % 360 for k in range(n)]
            if any(abs(p - 360 / n) > 0.2 for p in pasos):
                lam.falla(f'{nombre}: las {n} barras deben ir repartidas a {360 / n:.1f}° entre sí')
            if not any(abs(x) < TOL and abs(abs(y) - rs) < TOL for x, y in barras):
                lam.falla(f'{nombre}: debe haber una barra sobre el eje vertical de la sección (convención del motor)')
    curvas = [p for p in lam.polilineas(doc, 'C-ANNO-GRAF') if len(p) == len(ref['curva'])]
    bien = False
    for p in curvas:
        kx, rx = p1.ajuste([q['Mn'] for q in ref['curva']], [v[0] for v in p])
        ky, ry = p1.ajuste([q['Pn'] for q in ref['curva']], [v[1] for v in p])
        bien = bien or (kx > 0 and ky > 0 and rx < 0.01 and ry < 0.01)
    if not bien:
        lam.falla(f'{nombre}: falta en C-ANNO-GRAF la curva nominal Pn–Mn con sus {len(ref["curva"])} puntos a escala')
    if len(lam.polilineas(doc, 'C-ANNO-GRAF')) < 2:
        lam.falla(f'{nombre}: falta en C-ANNO-GRAF la curva de diseño φPn–φMn')
    tx = lam.textos(doc)
    s = caso['separacionEstribos']
    transversal = f'Espiral Ø{est} paso {s / 10:g} cm' if espiral else f'Estribos circulares Ø{est} c/{s / 10:g} cm'
    pedidos = ['SECCIÓN', 'DIAGRAMA DE INTERACCIÓN', 'VISTA ISOMÉTRICA', f'D = {D:.2f}', f'{n} Ø{db}', transversal,
               f"φPn,máx = {ref['phiPnMax']:.0f} kN", 'φMn (kN·m)', 'φPn (kN)']
    if espiral:
        pedidos.append('1,5 vueltas')
    if caso['tipo'] == 'verificar':
        pedidos.append(f"Pu = {d['Pu']:.0f} kN")
    for rotulo in pedidos:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')
    print(f'{nombre}: revisada')


def main():
    p1.planilla = planilla                # revisar_csv de la versión 1 con la planilla de la sección circular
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
        p1.revisar_csv(caso, tabla)
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
