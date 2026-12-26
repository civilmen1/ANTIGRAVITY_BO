#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina del armado del muro en voladizo (tarea 123). Codex no lo modifica.

Contrato: `node tools/planos_muro.js entrada.json carpeta` acepta además `tipo` = armado, con `datos` = la entrada
del cálculo `armado`, y escribe <id>-armado.dxf.

Comprueba, con las reglas comunes de lámina y la convención de validar_planos_muro.py (frente a la izquierda,
relleno a la derecha, metros):
  - el contorno del muro en S-CONC y la línea del relleno en C-TOPO-EXST;
  - en S-CONC-RBAR, las barras principales en su cara de tracción, con el eje a recubrimiento + Ø/2 de esa cara:
      pantalla → tramo vertical junto a la cara del relleno, desde la zapata hasta 10 cm de la corona o más;
      puntera  → tramo horizontal junto a la cara inferior, desde el borde de la puntera hasta la pantalla;
      talón    → tramo horizontal junto a la cara que da el cálculo, desde la pantalla hasta el borde del talón;
    y las barras en corte (horizontales de la pantalla y de temperatura de la zapata) como círculos de su diámetro;
  - los rótulos «Ø16 c/130» de las cinco armaduras, materiales, recubrimientos, veredicto y la nota de anclajes.
Los valores salen de validar_muro_v2.py.

Uso: python3 tools/validar_planos_muro_v2.py   (desde apps/frava-muro) → termina con «N fallas».
"""
import json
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
       'armado-zapata-delgada': 'arm-zapata-delgada', 'armado-fy280': 'arm-fy280'}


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
        abajo, arriba = (rz + dbz / 2) / 1000, hz - (rz + dbz / 2) / 1000
        if ref['puntera'] and not hay_horizontal(segs, abajo, 0.15, p):
            lam.falla(f'{nombre}: falta en S-CONC-RBAR la barra inferior de la puntera en y = {abajo:.3f} m, desde '
                      f'x ≤ 0.15 hasta x ≥ {p:.2f}')
        tz = ref['talonZapata']
        if tz:
            y = arriba if tz['cara'] == 'superior' else abajo
            if not hay_horizontal(segs, y, p + tb, B - 0.15):
                lam.falla(f'{nombre}: falta en S-CONC-RBAR la barra del talón en la cara {tz["cara"]} (y = {y:.3f} m), '
                          f'desde x ≤ {p + tb:.2f} hasta x ≥ {B - 0.15:.2f}')
            if not lam.hay_texto(tx, f'cara {tz["cara"]}'):
                lam.falla(f'{nombre}: falta decir que el talón se arma en la «cara {tz["cara"]}»')
        circulos = [e.dxf.radius for e in doc.modelspace().query('CIRCLE[layer=="S-CONC-RBAR"]')]
        nh = sum(abs(c - dbh / 2000) < 1e-4 for c in circulos)
        nt = sum(abs(c - dbt / 2000) < 1e-4 for c in circulos)
        minimo_h = 3 * ref['horizontal']['capas']
        if dbh == dbt and nh < minimo_h + 3 or nh < minimo_h or nt < 3:
            lam.falla(f'{nombre}: en S-CONC-RBAR deben ir en corte (círculos del diámetro real) al menos {minimo_h} '
                      f'barras horizontales Ø{dbh} de la pantalla, en {ref["horizontal"]["capas"]} capa(s), y 3 de '
                      f'temperatura Ø{dbt}')
    partes = [('Pantalla', dbp, ref['pantalla']), ('Horizontal', dbh, ref['horizontal']), ('Puntera', dbz, ref['puntera']),
              ('Talón', dbz, ref['talonZapata']), ('Temperatura', dbt, ref['temperatura'])]
    for que, db, parte in partes:
        if not parte:
            continue
        if parte.get('separacion') is None:      # el acero no cabe: la lámina lo dice en lugar de dar una separación
            if not lam.hay_texto(tx, f'{que}: no cabe'):
                lam.falla(f'{nombre}: falta el rótulo «{que}: no cabe»')
            continue
        rotulo = f'Ø{db} c/{parte["separacion"]}'
        if not lam.hay_texto(tx, que) or not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo de «{que}» con «{rotulo}»')
    fijos = ['SECCIÓN', 'VISTA ISOMÉTRICA', f'{H:.2f}', f'{B:.2f}', f'{hz:.2f}', f"f'c = {d.get('fc', 21):g} MPa",
             f"fy = {d.get('fy', 420):g} MPa", f'Recubrimiento de pantalla {rp} mm', f'Recubrimiento de zapata {rz} mm',
             'ACI 318-08', 'Anclajes y empalmes']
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
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
