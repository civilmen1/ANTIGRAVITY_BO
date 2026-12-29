#!/usr/bin/env python3
"""Validador independiente de la lámina y de la exportación a Civil 3D de FRAVA Pavimento (tareas 095 y 192).
Lo escribe Claude; Codex no lo modifica.

Comprueba:
  - la lámina A3 con las reglas comunes de apps/frava-vial/tools/validar_planos_vial.py (R2010, cajetín, escalas
    normalizadas, texto ≥ 2.0 mm, grosores ISO 128, sin solapes), con cajetín «Indicadas» y un rótulo de escala por
    ventana;
  - la sección típica (ancho de calzada) y el detalle de capas (espesores) contra validar_pavimento.py;
  - el CSV de parámetros del subensamblaje LaneSuperelevationAOR de Civil 3D (ayuda de Civil 3D 2027:
    Width, Default Slope, Pave1 Depth, Pave2 Depth, Base Depth, Subbase Depth, en metros).

Contrato: `node tools/planos_pavimento.js entrada.json carpeta` escribe, por caso, <id>-seccion.dxf y <id>-civil3d.csv.
Uso: python3 tools/validar_planos_pavimento.py   (desde apps/frava-pavimento) → termina con «N fallas».
"""
import csv
import json
import os
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(os.path.dirname(APP), 'frava-vial', 'tools'))
import validar_pavimento as vp  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

CAPAS = {'C-ROAD-PAVE': 70, 'C-ROAD-BASE': 35, 'C-ROAD-SUBB': 35}
TOL = 0.001
PSI = vp.PSI_MPA


def casos():
    via = {'carriles': 2, 'anchoCarril': 3.50, 'bombeo': 2.0, 'berma': 1.00}
    return [
        {'id': 'flexible-guayara', 'tipo': 'flexible', 'proyecto': 'Tramo de prueba', 'via': via, 'datos': {
            'W18': 2139916, 'R': 80, 'So': 0.49, 'pi': 4.2, 'pt': 2.5, 'Mr': 18641 / PSI,
            'carpeta': {'a': 0.42}, 'base': {'E': 37050 / PSI, 'a': 0.12, 'm': 1.10},
            'subbase': {'E': 37050 / PSI, 'a': 0.11, 'm': 1.10}}},
        {'id': 'flexible-cbr', 'tipo': 'flexible', 'proyecto': 'Tramo de prueba',
         'via': {**via, 'carriles': 4, 'anchoCarril': 3.65, 'bombeo': 2.5}, 'datos': {
             'W18': 8.0e6, 'R': 90, 'So': 0.45, 'pt': 2.5, 'CBR': 5, 'carpeta': {'E': 2760},
             'base': {'CBR': 80}, 'subbase': {'CBR': 30}}},
        {'id': 'flexible-cemento', 'tipo': 'flexible', 'proyecto': 'Tramo de prueba', 'via': via, 'datos': {
            'W18': 4.0e6, 'R': 90, 'So': 0.44, 'pt': 2.5, 'Mr': 5161 / PSI, 'carpeta': {'E': 3000, 'espesor': 10},
            'base': {'tratamiento': 'cemento', 'Qc': 4.0}, 'subbase': {'CBR': 30}}},
        {'id': 'flexible-asfalto', 'tipo': 'flexible', 'proyecto': 'Tramo de prueba', 'via': via, 'datos': {
            'W18': 9.0e5, 'R': 90, 'So': 0.44, 'pt': 2.5, 'carpeta': {'estabilidad': 9.0},
            'estaciones': [{'meses': 4, 'Mr': 30}, {'meses': 8, 'Mr': 60}],
            'base': {'tratamiento': 'asfalto', 'estabilidad': 5.0}, 'subbase': {'CBR': 30}}},
        {'id': 'rigido-tratada', 'tipo': 'rigido', 'proyecto': 'Tramo de prueba', 'via': via, 'datos': {
            'W18': 6.0e6, 'R': 90, 'So': 0.342, 'pt': 2.5, 'MR': 4.2, 'CV': 15, 'Ec': 27500, 'J': 3.2, 'Cd': 1.0,
            'estaciones': [{'meses': 4, 'Mr': 20}, {'meses': 8, 'Mr': 60}],
            'subbase': {'espesor': 15, 'E': 5000, 'tipo': 'tratada'}, 'LS': 0}},
        {'id': 'rigido-dap04', 'tipo': 'rigido', 'proyecto': 'Tramo de prueba', 'via': via, 'datos': {
            'W18': 5970149, 'R': 90, 'So': 0.342, 'pi': 4.5, 'pt': 1.5, 'Sc': 650 / PSI, 'Ec': 4.0e6 / PSI,
            'J': 3.2, 'Cd': 1.0, 'Mr': 5161 / PSI, 'subbase': {'espesor': 15.24, 'E': 15000 / PSI},
            'roca': 1.50, 'LS': 1}},
    ]


def espesores(caso):
    """[(capa DXF, espesor en m)] y los parámetros de Civil 3D."""
    ref = vp.referencia(caso)
    if caso['tipo'] == 'flexible':
        d = [c['D'] / 100 for c in ref['capas']]
        return ref, list(zip(CAPAS, d)), {'Pave1 Depth': d[0], 'Pave2 Depth': 0.0, 'Base Depth': d[1], 'Subbase Depth': d[2]}
    losa = ref['D'] / 100
    sb = caso['datos'].get('subbase', {}).get('espesor', 0) / 100
    capas = [('C-ROAD-PAVE', losa)] + ([('C-ROAD-SUBB', sb)] if sb else [])
    return ref, capas, {'Pave1 Depth': losa, 'Pave2 Depth': 0.0, 'Base Depth': 0.0, 'Subbase Depth': sb}


def revisar_dxf(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Pavimento v', capas=CAPAS, indicadas=True)
    if not r:
        return
    doc = r[0]
    ref, capas, _ = espesores(caso)
    via = caso['via']
    calzada = via['carriles'] * via['anchoCarril']
    # Detalle: un rectángulo cerrado por capa con su espesor; sección: la rasante con el ancho de la calzada.
    for capa, e in capas:
        cajas = [lam.caja_de(p) for p in lam.polilineas(doc, capa, cerradas=True)]
        if not any(abs(c[3] - c[1] - e) < TOL and c[2] - c[0] > 2 * e for c in cajas):
            lam.falla(f'{nombre}: falta en {capa} el rectángulo del detalle con espesor {e:.3f} m')
    if not any(abs(c[2] - c[0] - calzada) < TOL for c in (lam.caja_de(p) for p in lam.polilineas(doc, 'C-ROAD-PAVE'))):
        lam.falla(f'{nombre}: falta en C-ROAD-PAVE la sección típica con calzada de {calzada:.2f} m')
    tx = lam.textos(doc)
    for _, e in capas:
        if not lam.hay_texto(tx, f'e = {e * 100:.1f} cm'):
            lam.falla(f'{nombre}: falta el rótulo «e = {e * 100:.1f} cm»')
    pedidos = [f"{via['bombeo']:.1f} %", f'{calzada:.2f}']
    pedidos.append(f"SN = {ref['SNtotal']:.2f}" if caso['tipo'] == 'flexible' else f"k = {ref['k']:.1f} MPa/m")
    nombre_capa = {'cemento': 'Base tratada con cemento', 'asfalto': 'Base tratada con asfalto'}.get(
        caso['datos'].get('base', {}).get('tratamiento'))
    if caso['datos'].get('subbase', {}).get('tipo') == 'tratada':
        nombre_capa = 'Subbase tratada'
    if nombre_capa:
        pedidos.append(nombre_capa)
        if lam.hay_texto(tx, ('Subbase' if caso['tipo'] == 'rigido' else 'Base') + ' granular'):
            lam.falla(f'{nombre}: la capa tratada sigue rotulada como granular')
    for valor in pedidos:
        if not lam.hay_texto(tx, valor):
            lam.falla(f'{nombre}: falta el rótulo «{valor}»')
    print(f'{nombre}: revisada')


def revisar_csv(caso, ruta):
    nombre = os.path.basename(ruta)
    with open(ruta, encoding='utf-8-sig', newline='') as f:
        filas = list(csv.reader(f))
    if not filas or [c.strip() for c in filas[0]] != ['Parametro', 'Valor', 'Unidad']:
        lam.falla(f'{nombre}: la primera fila debe ser Parametro,Valor,Unidad')
        return
    tabla = {f[0].strip(): f[1].strip() for f in filas[1:] if len(f) >= 2}
    if tabla.get('Subassembly') != 'LaneSuperelevationAOR':
        lam.falla(f'{nombre}: Subassembly debe ser LaneSuperelevationAOR')
    _, _, par = espesores(caso)
    par = {**par, 'Width': caso['via']['anchoCarril'], 'Default Slope': -caso['via']['bombeo']}
    for k, v in par.items():
        try:
            ok = abs(float(tabla[k]) - v) < 5e-4
        except (KeyError, ValueError):
            ok = False
        if not ok:
            lam.falla(f'{nombre}: {k} = {tabla.get(k)}; se espera {v:.3f}')
    print(f'{nombre}: revisado')


def main():
    lista = casos()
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
        dxf = os.path.join(carpeta, f"{caso['id']}-seccion.dxf")
        tabla = os.path.join(carpeta, f"{caso['id']}-civil3d.csv")
        if not (os.path.isfile(dxf) and os.path.isfile(tabla)):
            lam.falla(f"{caso['id']}: falta la lámina o el CSV")
            continue
        revisar_dxf(caso, dxf)
        revisar_csv(caso, tabla)
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
