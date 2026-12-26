#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina y la planilla de materiales del pilote y del grupo (tarea 139). Codex no
lo modifica. Los números salen de validar_pilote.py.

Contrato: `node tools/planos_zapata.js entrada.json carpeta` acepta también tipo «pilote», con `datos` = la entrada del
cálculo. Escribe <id>-pilote.dxf y <id>-materiales.csv.

Lámina (espacio modelo en metros, tamaño real). Capa del pilote: S-CONC hormigón, S-STEL acero, S-WOOD madera.
  · PERFIL: superficie arriba. El pilote es un rectángulo cerrado de d × L, con su cabeza a `cabeza` bajo la superficie. En C-TOPO-EXST,
    una línea horizontal en la superficie y una en la base de cada estrato, todas del mismo largo (≥ 3d). En C-CANL-AGUA, el nivel freático.
  · PLANTA DEL GRUPO (o SECCIÓN DEL PILOTE): nx × ny pilotes a la separación s, nx en horizontal; CIRCLE, o cuadrado cerrado de lado d.
  · CAPACIDAD SEGÚN LA LONGITUD, en C-ANNO-GRAF: polilínea con un vértice por punto de la curva con resultado.
Planilla `Posicion,Cantidad,Unidad,Longitud_m`: ver materiales().
Uso: python3 tools/validar_planos_pilote.py   (desde apps/frava-zapata) → termina con «N fallas».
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
import validar_pilote as vp  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

TOL = 0.001
CAPA = {'hormigon': 'S-CONC', 'acero': 'S-STEL', 'madera': 'S-WOOD'}


def casos():
    sin_agua = {k: v for k, v in vp.BASE.items() if k != 'nf'}
    lista = {**vp.MEMORIAS, 'pilote-acero': {**vp.HIN, 'material': 'acero', 'N': 150}, 'pilote-madera': {**vp.HIN, 'material': 'madera', 'seccion': 'circular', 'N': 150},
             'pilote-sin-agua': sin_agua, 'pilote-largo': {**vp.BASE, 'L': 25, 'N': 700, 'estratos': [vp.ARC, {**vp.ARE, 'espesor': 40}]}}
    return [{'id': i, 'tipo': 'pilote', 'proyecto': 'Puente de prueba', 'datos': d} for i, d in lista.items()]


def datos(d):
    return {'d': d['d'], 'L': d['L'], 'cab': d.get('cabeza', 0), 'mat': d.get('material', 'hormigon'), 'circ': d.get('seccion', 'circular') == 'circular',
            'g': d.get('grupo') or {'nx': 1, 'ny': 1, 's': 0}}


def medida(c):
    return f"Ø{c['d']:.2f} m" if c['circ'] else f"{c['d']:.2f} × {c['d']:.2f} m"


def horizontales(doc, capa):
    tramos = [(p[k], p[k + 1]) for p in lam.polilineas(doc, capa) for k in range(len(p) - 1)]
    tramos += [((e.dxf.start.x, e.dxf.start.y), (e.dxf.end.x, e.dxf.end.y)) for e in doc.modelspace().query(f'LINE[layer=="{capa}"]')]
    return [(min(a[0], b[0]), max(a[0], b[0]), a[1]) for a, b in tramos if abs(a[1] - b[1]) < 1e-6 and abs(a[0] - b[0]) > 1e-6]


def ajuste(xs, ys):
    n, mx, my = len(xs), sum(xs) / len(xs), sum(ys) / len(ys)
    k = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (sum((x - mx) ** 2 for x in xs) or 1)
    return k, max(abs(y - my - k * (x - mx)) for x, y in zip(xs, ys)) / ((max(ys) - min(ys)) or 1)


def perfil_ok(rects, suelo, agua, d):
    """Mensaje de error del perfil o None. rects = cajas cerradas del pilote; suelo y agua = líneas horizontales."""
    c = datos(d)
    cand = [r for r in rects if abs(r[2] - r[0] - c['d']) < TOL and abs(r[3] - r[1] - c['L']) < TOL]
    if not cand:
        return f"falta el pilote de {c['d']:.2f} × {c['L']:.2f} m en el perfil"
    prof, z = [0.0], 0.0
    for e in d['estratos']:
        z += e['espesor']
        prof.append(z)
    for r in cand:
        y0, xc = r[3] + c['cab'], (r[0] + r[2]) / 2
        mias = [[h for h in suelo if abs(h[2] - (y0 - p)) < TOL and h[0] < xc < h[1] and h[1] - h[0] >= 3 * c['d'] - TOL] for p in prof]
        if not all(mias):
            continue
        largos = [round(m[0][1] - m[0][0], 3) for m in mias]
        if max(largos) - min(largos) > 2 * TOL:
            return 'las líneas de los estratos no tienen el mismo largo'
        nf = d.get('nf')
        if nf is not None and nf < z and not any(abs(h[2] - (y0 - nf)) < TOL for h in agua):
            return f'falta en C-CANL-AGUA el nivel freático a {nf} m'
        if nf is None and agua:
            return 'dibuja agua y el caso no tiene nivel freático'
        return None
    return f'faltan en C-TOPO-EXST las líneas de la superficie y de las bases a {prof} m'


def planta_ok(centros, d):
    g = datos(d)['g']
    pedidos = [((i - (g['nx'] - 1) / 2) * g['s'], (j - (g['ny'] - 1) / 2) * g['s']) for i in range(g['nx']) for j in range(g['ny'])]
    if len(centros) != len(pedidos):
        return f'hay {len(centros)} pilotes en planta; se esperan {len(pedidos)}'
    x0, y0 = sum(c[0] for c in centros) / len(centros), sum(c[1] for c in centros) / len(centros)
    if not all(any(abs(x - x0 - a) < TOL and abs(y - y0 - b) < TOL for x, y in centros) for a, b in pedidos):
        return f"los pilotes no están en la retícula {g['nx']} × {g['ny']} a {g['s']} m"
    return None


def revisar_dxf(caso, ruta):
    nombre, d = os.path.basename(ruta), caso['datos']
    c, r = datos(d), vp.pilote(d)
    capa = CAPA[c['mat']]
    rev = lam.revisar_lamina(ruta, nombre, version='FRAVA Zapata v', capas={capa: 70}, indicadas=True)
    if not rev:
        return
    doc = rev[0]
    cajas = [lam.caja_de(p) for p in lam.polilineas(doc, capa, cerradas=True)]
    if c['circ']:
        centros = [(e.dxf.center.x, e.dxf.center.y) for e in doc.modelspace().query(f'CIRCLE[layer=="{capa}"]') if abs(e.dxf.radius - c['d'] / 2) < TOL]
    else:
        centros = [((q[0] + q[2]) / 2, (q[1] + q[3]) / 2) for q in cajas if abs(q[2] - q[0] - c['d']) < TOL and abs(q[3] - q[1] - c['d']) < TOL]
    agua = horizontales(doc, 'C-CANL-AGUA') if 'C-CANL-AGUA' in doc.layers else []
    for error in (perfil_ok(cajas, horizontales(doc, 'C-TOPO-EXST'), agua, d), planta_ok(centros, d)):
        if error:
            lam.falla(f'{nombre}: {error}')
    curva = [q for q in r['curva'] if q['Qadm'] is not None]
    bien = False
    for p in lam.polilineas(doc, 'C-ANNO-GRAF'):
        if len(p) == len(curva):
            kx, rx = ajuste([q['L'] for q in curva], [v[0] for v in p])
            ky, ry = ajuste([q['Qadm'] for q in curva], [v[1] for v in p])
            bien = bien or (kx > 0 and ky > 0 and rx < 0.01 and ry < 0.01)
    if not bien:
        lam.falla(f'{nombre}: falta en C-ANNO-GRAF la curva Qadm–L con sus {len(curva)} puntos a escala')
    todo = ' '.join(lam.textos(doc)) + ' ' + ' '.join(lam.contenido(t) for t in doc.active_layout() if t.dxftype() in ('TEXT', 'MTEXT'))
    lado = medida(c)
    pedidos = ['PERFIL', 'CAPACIDAD SEGÚN LA LONGITUD', 'VISTA ISOMÉTRICA', lado, f"L = {c['L']:.2f} m", 'Qadm (kN)', 'L (m)',
               f"Qs = {r['Qs']:.1f} kN", f"Qb = {r['Qb']:.1f} kN", f"Qadm por pilote = {r['QadmPorPilote']:.1f} kN", f"Carga por pilote = {r['cargaPorPilote']:.1f} kN",
               'Cumple' if r['cumple'] else 'No cumple', 'Alva Hurtado', 'ensayo de carga', *(e['nombre'] for e in d['estratos'])]
    if d.get('grupo'):
        pedidos += ['PLANTA DEL GRUPO', f"s = {d['grupo']['s']:.2f} m", f"{r['grupo']['pilotes']} pilotes"]
    else:
        pedidos.append('SECCIÓN DEL PILOTE')
    if d.get('nf') is not None:
        pedidos.append(f"N.F. {d['nf']:.2f} m")
    if r['friccionNegativa'] > 0:
        pedidos.append(f"Fricción negativa = {r['friccionNegativa']:.1f} kN")
    if c['mat'] == 'hormigon':
        pedidos.append('armadura del pilote')
    for p in pedidos:
        if p not in todo:
            lam.falla(f'{nombre}: falta el rótulo «{p}»')
    if r['cumple'] and 'No cumple' in todo:
        lam.falla(f'{nombre}: dice «No cumple» y el pilote cumple')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')
    print(f'{nombre}: revisada')


def materiales(d):
    c = datos(d)
    n = c['g']['nx'] * c['g']['ny']
    A = math.pi * c['d'] ** 2 / 4 if c['circ'] else c['d'] ** 2
    filas = {f"Pilote {medida(c)}": (n, 'ud', c['L'])}
    if c['mat'] == 'hormigon':
        filas['Hormigón de pilotes'] = (n * A * c['L'], 'm3', None)
    if c['mat'] == 'madera':
        filas['Madera de pilotes'] = (n * A * c['L'], 'm3', None)
    if d['instalacion'] == 'excavado':
        filas['Perforación desde la superficie'] = (n * (c['cab'] + c['L']), 'm', None)
    return filas


def revisar_csv(caso, ruta):
    nombre, esp = os.path.basename(ruta), materiales(caso['datos'])
    filas = list(csv.reader(open(ruta, encoding='utf-8-sig', newline='')))
    if not filas or filas[0] != ['Posicion', 'Cantidad', 'Unidad', 'Longitud_m']:
        lam.falla(f'{nombre}: encabezado distinto de Posicion,Cantidad,Unidad,Longitud_m')
        return
    tabla = {f[0]: f[1:] for f in filas[1:] if f}
    if list(tabla) != list(esp):
        lam.falla(f'{nombre}: filas {list(tabla)}; se esperan {list(esp)}')
    for k, (n, u, largo) in esp.items():
        f = tabla.get(k)
        try:
            ok = abs(float(f[0]) - n) < 0.006 and f[1] == u and (f[2] == '' if largo is None else abs(float(f[2]) - largo) < 0.006)
        except (TypeError, ValueError, IndexError):
            ok = False
        if not ok:
            lam.falla(f'{nombre}: fila {k} = {f}; se espera {n:.3f} {u}, {largo}')
    print(f'{nombre}: revisado')


def memorias():
    """La tabla de estratos de la memoria usa nombres de ingeniería, no los del código."""
    import re
    subprocess.run(['node', 'tools/memorias_zapata.js'], cwd=APP, check=True, capture_output=True)
    for id_ in vp.MEMORIAS:
        doc = open(os.path.join(APP, 'tools', 'salida', 'memorias_zapata', id_ + '.html'), encoding='utf-8').read()
        celdas = [re.sub(r'<[^>]+>', '', x).strip() for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', doc, re.S)]
        for x in celdas:
            if re.match(r'(gamma|gammaSat|cuResidual|alfa|delta|phi|nombre|tipo|espesor|negativa|cohesivo|granular|hormigon|hincado|excavado)\b', x):
                lam.falla(f'{id_}: la memoria muestra el nombre interno «{x}»')


def autoprueba():
    d = vp.GRUPO
    y = 100.0
    rect = (5 - .3, y - 13.5, 5 + .3, y - 1.5)
    suelo = [(0, 10, y), (0, 10, y - 6), (0, 10, y - 18)]
    agua = [(0, 10, y - 4)]
    red = [(i * 1.8 + 3, j * 1.8 - 7) for i in (0, 1) for j in (0, 1)]
    for i, (a, bien) in enumerate(((perfil_ok([rect], suelo, agua, d), True), (perfil_ok([rect], suelo[:2], agua, d), False), (perfil_ok([rect], suelo, [], d), False),
                                   (planta_ok(red, d), True), (planta_ok(red[:3], d), False), (planta_ok([(x * 1.01, y) for x, y in red], d), False))):
        if (a is None) != bien:
            lam.falla(f'autoprueba {i}: {a}')


def main():
    autoprueba()
    lista = casos()
    if '--solo-referencia' in sys.argv:
        for c in lista:
            r = vp.pilote(c['datos'])
            print(c['id'], r['cumple'], round(r['QadmPorPilote'], 1), round(r['cargaPorPilote'], 1), materiales(c['datos']))
        print(f'{len(lam.fallas)} fallas')
        sys.exit(1 if lam.fallas else 0)
    memorias()
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_zapata')
    os.makedirs(carpeta, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        json.dump(lista, open(ent, 'w', encoding='utf-8'), ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_zapata.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode:
            lam.falla(f'tools/planos_zapata.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        for f, revisar in (('-pilote.dxf', revisar_dxf), ('-materiales.csv', revisar_csv)):
            ruta = os.path.join(carpeta, caso['id'] + f)
            if os.path.isfile(ruta):
                revisar(caso, ruta)
            else:
                lam.falla(f"falta {caso['id']}{f}")
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
