#!/usr/bin/env python3
"""Validador independiente (Claude) de la lámina y la planilla de materiales de las columnas armadas de acero y de
madera (tarea 138). Codex no lo modifica. Los números salen de validar_columna_armada.py.

Contrato: `node tools/planos_columna.js entrada.json carpeta` acepta también {id, proyecto, tipo, altura, datos} con
tipo «acero-armada» o «madera» y altura (m) = largo físico de la pieza. Escribe <id>-columna.dxf y <id>-materiales.csv.

Lámina (espacio modelo en metros, tamaño real):
  · SECCIÓN, en S-STEL o S-WOOD, polilíneas cerradas con esquinas vivas: cuatro L; dos canales; cajón = contorno exterior
    e interior; I = un solo contorno; madera = rectángulo, o CIRCLE si es circular. El eje X es horizontal: `ancho` va en
    horizontal y `alto` o `altura` en vertical (en madera, b horizontal y h vertical).
  · ELEVACIÓN, columna en vertical y de largo `altura`, con dos líneas verticales de S-STEL o S-WOOD como mínimo.
    Con celosía hay una por cara distinta, «ELEVACIÓN · CARA Y» y, en cuatro angulares, «ELEVACIÓN · CARA X». En S-STEL-BRAC:
      - una placa extrema en cada extremo, rectángulo cerrado de w × w (w = separación entre líneas de unión);
      - las diagonales, un segmento de dos puntos cada una, entre las dos líneas de unión.
Reparto de diagonales: Lc = altura − 2w; n = ⌈Lc/(w/tan θ)⌉ tramos de Lc/n; una diagonal por tramo en celosía simple, dos en
doble. El ángulo real es atan(w·n/Lc) y nunca baja del calculado.

Planilla `Posicion,Cantidad,Unidad,Longitud_m,Peso_kg` (vacío donde no corresponde); ver materiales().
Uso: python3 tools/validar_planos_columna_axial.py   (desde apps/frava-columna) → termina con «N fallas».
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
import validar_columna_armada as va  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

TOL = 0.0006
DENS = 7850


def casos():
    obra = {'proyecto': 'Edificio de prueba'}
    circ = dict(seccion='circular', diametro=200, grupo='A', N=120, Lx=3500, Ly=3500)
    return [{**obra, 'id': i, 'tipo': t, 'altura': h, 'datos': d} for i, t, h, d in (
        ('acero-angulares', 'acero-armada', 6.0, va.ANG),
        ('acero-angulares-doble', 'acero-armada', 9.0, {**va.ANG, 'L': 9000, 'ancho': 500, 'alto': 300, 'celosia': 'doble', 'angulo': 45}),
        ('acero-canales', 'acero-armada', 5.0, va.CAN),
        ('acero-canales-afuera', 'acero-armada', 4.2, {**va.CAN, 'orientacion': 'alas-afuera', 'L': 4000}),
        ('acero-cajon', 'acero-armada', 5.0, {**va.CAJ, 'alto': 300}),
        ('acero-i', 'acero-armada', 4.0, va.ISO),
        ('acero-no-cumple', 'acero-armada', 12.0, {**va.ANG, 'L': 12000, 'Pu': 2500}),
        ('madera-rectangular', 'madera', 3.0, {**va.MAD, 'b': 150, 'h': 200, 'densidad': 750}),
        ('madera-circular', 'madera', 3.6, circ))]


def area(p):
    return abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2


def propiedades(polis):
    """Área e inercias centroidales de un conjunto de polígonos simples disjuntos."""
    A = Sx = Sy = Ix = Iy = 0.0
    for p in polis:
        a = sx = sy = ix = iy = 0.0
        for (x1, y1), (x2, y2) in zip(p, [*p[1:], p[0]]):
            c = x1 * y2 - x2 * y1
            a += c / 2
            sx += (y1 + y2) * c / 6
            sy += (x1 + x2) * c / 6
            ix += (y1 * y1 + y1 * y2 + y2 * y2) * c / 12
            iy += (x1 * x1 + x1 * x2 + x2 * x2) * c / 12
        g = 1 if a >= 0 else -1
        A, Sx, Sy, Ix, Iy = A + g * a, Sx + g * sx, Sy + g * sy, Ix + g * ix, Iy + g * iy
    return A, Ix - Sx * Sx / A, Iy - Sy * Sy / A


def contorno(caso):
    """(cantidad de polígonos, ancho, alto, área, Ix, Iy) de la sección, en m; inercias None si no se comprueban."""
    d = caso['datos']
    if caso['tipo'] == 'madera':
        return 1, d['b'] / 1e3, d['h'] / 1e3, d['b'] * d['h'] / 1e6, d['b'] * d['h'] ** 3 / 12e12, d['h'] * d['b'] ** 3 / 12e12
    r = va.acero(d)
    if d['forma'] == 'cuatro-angulares':
        return 4, d['ancho'] / 1e3, d['alto'] / 1e3, r['area'] / 1e6, r['Ix'] / 1e12, r['Iy'] / 1e12
    if d['forma'] == 'dos-canales':
        an = d['ancho'] + (2 * d['ala'] if d['orientacion'] == 'alas-afuera' else 0)
        a = 2 * (2 * d['ala'] * d['espesorAla'] + (d['altura'] - 2 * d['espesorAla']) * d['espesorAlma'])
        return 2, an / 1e3, d['altura'] / 1e3, a / 1e6, None, None
    return 1, d['ancho'] / 1e3, d['alto'] / 1e3, r['area'] / 1e6, r['Ix'] / 1e12, r['Iy'] / 1e12


def seccion_ok(polis, caso):
    """Busca en las polilíneas cerradas un grupo que sea la sección pedida."""
    n, an, al, a, ix, iy = contorno(caso)
    d = caso['datos']
    polis = [p[:-1] if math.dist(p[0], p[-1]) < 1e-9 else p for p in polis]
    if d.get('forma') == 'cajon':
        t = d['espesor'] / 1e3
        cajas = [lam.caja_de(p) for p in polis if len(p) == 4]
        for c in cajas:
            for q in cajas:
                if (abs(c[2] - c[0] - an) < TOL and abs(c[3] - c[1] - al) < TOL
                        and all(abs(x - y) < TOL for x, y in zip(q, (c[0] + t, c[1] + t, c[2] - t, c[3] - t)))):
                    return True
        return False
    piezas = [p for p in polis if abs(area(p) - a / n) < 1e-3 * a / n + 1e-8]
    for base in piezas:                                     # el grupo es lo que cae a menos de una sección de la pieza
        c0 = lam.caja_de(base)
        grupo = [p for p in piezas if abs(lam.caja_de(p)[0] - c0[0]) < an + TOL and abs(lam.caja_de(p)[1] - c0[1]) < al + TOL]
        if len(grupo) != n:
            continue
        cajas = [lam.caja_de(p) for p in grupo]
        w, h = max(c[2] for c in cajas) - min(c[0] for c in cajas), max(c[3] for c in cajas) - min(c[1] for c in cajas)
        if abs(w - an) > TOL or abs(h - al) > TOL:
            continue
        # Coordenadas locales: lejos del origen las inercias pierden cifras.
        x0, y0 = min(c[0] for c in cajas), min(c[1] for c in cajas)
        _, jx, jy = propiedades([[(x - x0, y - y0) for x, y in p] for p in grupo])
        if ix is None or (abs(jx / ix - 1) < 3e-3 and abs(jy / iy - 1) < 3e-3):
            return True
    return False


def reparto(caso):
    """[(eje, w m, tan real, diagonales por cara, largo m)] de cada cara con celosía."""
    d = caso['datos']
    if caso['tipo'] == 'madera' or d['forma'] not in ('cuatro-angulares', 'dos-canales'):
        return []
    out = []
    for c in va.acero(d)['caras']:
        w = c['lineas'] / 1e3
        lc = caso['altura'] - 2 * w
        n = math.ceil(lc / (w / math.tan(math.radians(d.get('angulo', 60)))) - 1e-9)
        out.append((c['eje'], w, w * n / lc, n * (2 if d['celosia'] == 'doble' else 1), math.hypot(w, lc / n)))
    return out


def segmentos(doc, capa):
    out = [(p[0], p[1]) for p in lam.polilineas(doc, capa) if len(p) == 2]
    return out + [((e.dxf.start.x, e.dxf.start.y), (e.dxf.end.x, e.dxf.end.y)) for e in doc.modelspace().query(f'LINE[layer=="{capa}"]')]


def verticales(doc, capa, alto):
    """x de los tramos verticales de largo `alto`, también dentro de polilíneas."""
    tramos = segmentos(doc, capa)
    for p in lam.polilineas(doc, capa):
        if len(p) > 2:
            tramos += list(zip(p, [*p[1:], p[0]]))
    return {round(a[0], 4) for a, b in tramos if abs(a[0] - b[0]) < 1e-6 and abs(abs(a[1] - b[1]) - alto) < TOL}


def revisar_dxf(caso, ruta):
    nombre, d = os.path.basename(ruta), caso['datos']
    madera = caso['tipo'] == 'madera'
    caras = reparto(caso)
    capa = 'S-WOOD' if madera else 'S-STEL'
    rev = lam.revisar_lamina(ruta, nombre, version='FRAVA Columna v', capas={capa: 70, **({'S-STEL-BRAC': 35} if caras else {})}, indicadas=True)
    if not rev:
        return
    doc = rev[0]
    r = (va.madera if madera else va.acero)(d)
    if d.get('seccion') == 'circular':
        ok = any(abs(e.dxf.radius - d['diametro'] / 2e3) < TOL for e in doc.modelspace().query(f'CIRCLE[layer=="{capa}"]'))
    else:
        ok = seccion_ok(lam.polilineas(doc, capa, cerradas=True), caso)
    if not ok:
        lam.falla(f'{nombre}: la sección en {capa} no tiene las piezas, el tamaño o las propiedades del cálculo')
    if len(verticales(doc, capa, caso['altura'])) < 2 * max(1, len(caras)):
        lam.falla(f"{nombre}: la elevación debe tener dos líneas verticales de {caso['altura']:.2f} m en {capa} por cara")
    diag = [s for s in segmentos(doc, 'S-STEL-BRAC') if abs(s[0][0] - s[1][0]) > 1e-6 and abs(s[0][1] - s[1][1]) > 1e-6] if caras else []
    cuadros = [lam.caja_de(p) for p in lam.polilineas(doc, 'S-STEL-BRAC', cerradas=True)] if caras else []
    usados = 0
    for eje, w, tan, n, largo in caras:
        # Dos caras iguales comparten medidas: se cuentan juntas.
        iguales = [c for c in caras if abs(c[1] - w) < TOL]
        alto = w / tan
        mias = [s for s in diag if abs(abs(s[0][0] - s[1][0]) - w) < TOL and abs(abs(s[0][1] - s[1][1]) - alto) < TOL]
        pedidas = sum(c[3] for c in iguales)
        if len(mias) != pedidas:
            lam.falla(f'{nombre}: cara {eje.upper()}: {len(mias)} diagonales de {w:.3f} × {alto:.3f} m; se esperan {pedidas}')
        usados += len(mias) / len(iguales)
        placas = [c for c in cuadros if abs(c[2] - c[0] - w) < TOL and abs(c[3] - c[1] - w) < TOL]
        if len(placas) != 2 * len(iguales):
            lam.falla(f'{nombre}: cara {eje.upper()}: {len(placas)} placas extremas de {w:.3f} × {w:.3f} m; se esperan {2 * len(iguales)}')
        elif mias:                                          # las diagonales llenan el tramo entre placas
            bajo, alta = min(c[3] for c in placas), max(c[1] for c in placas)
            ys = [y for s in mias for y in (s[0][1], s[1][1])]
            if abs(min(ys) - bajo) > TOL or abs(max(ys) - alta) > TOL or abs(alta - bajo - (caso['altura'] - 2 * w)) > TOL:
                lam.falla(f'{nombre}: cara {eje.upper()}: las diagonales no van de placa a placa')
    if caras and abs(len(diag) - usados) > 1e-6:
        lam.falla(f'{nombre}: hay {len(diag)} segmentos inclinados en S-STEL-BRAC y solo {usados:.0f} son diagonales')
    tx = lam.textos(doc)
    pedidos = ['SECCIÓN', 'ELEVACIÓN', 'VISTA ISOMÉTRICA', f"H = {caso['altura']:.2f} m", 'Cumple' if r['cumple'] else 'No cumple',
               *((f'{r["Nadm"]:.1f} kN', f"N = {d['N']:g} kN", f"Grupo {d['grupo']}", 'ONUDI', 'servicio') if madera else
                 (f'{r["phiPn"]:.1f} kN', f"Pu = {d['Pu']:g} kN", f"Fy = {d.get('Fy', 250):g} MPa", 'APNB 1225004-1', 'anteproyecto', 'compresión axial'))]
    for eje, w, tan, n, largo in caras:
        pedidos += [f'ELEVACIÓN · CARA {eje.upper()}', f'θ = {math.degrees(math.atan(tan)):.1f}°', f"Barras {d['anchoBarra']} × {d['espesorBarra']} mm",
                    f'Placa extrema ≥ {w * 1000:.0f} mm']
    if caras:
        pedidos.append('espesor de las placas')
    todo = ' '.join(tx) + ' ' + ' '.join(lam.contenido(t) for t in doc.active_layout() if t.dxftype() in ('TEXT', 'MTEXT'))
    for p in pedidos:
        if p not in todo:
            lam.falla(f'{nombre}: falta el rótulo «{p}»')
    if r['cumple'] and 'No cumple' in todo:
        lam.falla(f'{nombre}: dice «No cumple» y la columna cumple')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')
    print(f'{nombre}: revisada')


def materiales(caso):
    """{posición: (cantidad, unidad, largo m, peso kg)}."""
    d, H = caso['datos'], caso['altura']
    g = lambda v: f'{v:g}'  # noqa: E731
    if caso['tipo'] == 'madera':
        circ = d['seccion'] == 'circular'
        A = va.madera(d)['area'] / 1e6
        nom = f"Madera Ø{g(d['diametro'])}" if circ else f"Madera {g(d['b'])} × {g(d['h'])}"
        peso = A * H * d['densidad'] if d.get('densidad') else None
        return {nom: (1, 'ud', H, peso), 'Volumen de madera': (A * H, 'm3', None, None), 'Total': (None, '', None, peso)}
    r, f = va.acero(d), d['forma']
    kg = r['area'] / 1e6 * H * DENS
    nom, n = {'cuatro-angulares': lambda: (f"Angular L {g(d['ala'])} × {g(d['espesor'])}", 4),
              'dos-canales': lambda: (f"Canal {g(d['altura'])} × {g(d['ala'])}", 2),
              'cajon': lambda: (f"Cajón {g(d['ancho'])} × {g(d['alto'])} × {g(d['espesor'])}", 1),
              'i-soldada': lambda: (f"I soldada {g(d['alto'])} × {g(d['ancho'])}", 1)}[f]()
    filas, total = {nom: (n, 'ud', H, kg)}, kg
    for eje, w, tan, k, largo in reparto(caso):             # cada cara se repite en el lado opuesto
        p = 2 * k * largo * d['anchoBarra'] * d['espesorBarra'] / 1e6 * DENS
        total += p
        filas[f"Diagonal cara {eje.upper()} {g(d['anchoBarra'])} × {g(d['espesorBarra'])}"] = (2 * k, 'ud', largo, p)
        filas[f'Placa extrema cara {eje.upper()}'] = (4, 'ud', w, None)
    filas['Total'] = (None, '', None, total)
    return filas


def revisar_csv(caso, ruta):
    nombre = os.path.basename(ruta)
    filas = list(csv.reader(open(ruta, encoding='utf-8-sig', newline='')))
    if not filas or filas[0] != ['Posicion', 'Cantidad', 'Unidad', 'Longitud_m', 'Peso_kg']:
        lam.falla(f'{nombre}: encabezado distinto de Posicion,Cantidad,Unidad,Longitud_m,Peso_kg')
        return
    tabla, esp = {f[0]: f[1:] for f in filas[1:] if f}, materiales(caso)
    if list(tabla) != list(esp):
        lam.falla(f'{nombre}: filas {list(tabla)}; se esperan {list(esp)}')
    for k, (n, u, largo, peso) in esp.items():
        f = tabla.get(k)
        try:
            ok = f[1] == u and all(f[i] == '' if v is None else abs(float(f[i]) - v) <= t for i, v, t in
                                   ((0, n, 0.0051 if n is not None and n >= 0.1 else 0.0006), (2, largo, 0.006), (3, peso, 0.06)))
        except (TypeError, ValueError, IndexError):
            ok = False
        if not ok:
            lam.falla(f'{nombre}: fila {k} = {f}; se espera {n}, {u}, {largo}, {peso}')
    print(f'{nombre}: revisado')


def autoprueba():
    """El detector de secciones reconoce una sección correcta, lejos del origen, y rechaza una errada."""
    c = casos()[0]
    b, t, an, al = .1, .01, .35, .35
    ele = [(0, 0), (b, 0), (b, t), (t, t), (t, b), (0, b)]

    def cuatro(k=0.0):
        return [[(50 + (x if not i else an - x) + (k if i and j else 0), -80 + (y if not j else al - y)) for x, y in ele] for i in (0, 1) for j in (0, 1)]
    iso = casos()[5]
    A, I, TF, TW = .25, .3, .012, .008
    s = (A - TW) / 2
    ii = [(0, 0), (A, 0), (A, TF), (s + TW, TF), (s + TW, I - TF), (A, I - TF), (A, I), (0, I), (0, I - TF), (s, I - TF), (s, TF), (0, TF)]
    rect = [(0, 0), (.15, 0), (.15, .2), (0, .2)]
    pruebas = [(seccion_ok(cuatro(), c), True), (seccion_ok(cuatro(.02), c), False), (seccion_ok(cuatro()[:3], c), False),
               (seccion_ok([ii], iso), True), (seccion_ok([[(y, x) for x, y in ii]], iso), False),
               (seccion_ok([rect, rect[0:1] * 4], casos()[7]), True), (seccion_ok([[(y, x) for x, y in rect]], casos()[7]), False)]
    for i, (a, e) in enumerate(pruebas):
        if a != e:
            lam.falla(f'autoprueba {i}: {a} ≠ {e}')
    for x in casos():
        for eje, w, tan, n, largo in reparto(x):
            if math.degrees(math.atan(tan)) < x['datos']['angulo'] - 1e-6:
                lam.falla(f"autoprueba {x['id']}: el ángulo real baja del calculado")


def main():
    autoprueba()
    lista = casos()
    if '--solo-referencia' in sys.argv:
        for c in lista:
            print(c['id'], (va.madera if c['tipo'] == 'madera' else va.acero)(c['datos'])['cumple'], materiales(c), [(e, round(math.degrees(math.atan(t)), 1)) for e, _, t, _, _ in reparto(c)])
        print(f'{len(lam.fallas)} fallas')
        sys.exit(1 if lam.fallas else 0)
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_columna')
    os.makedirs(carpeta, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        json.dump(lista, open(ent, 'w', encoding='utf-8'), ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_columna.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode:
            lam.falla(f'tools/planos_columna.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-800:]}')
    for caso in lista:
        for f, revisar in (('-columna.dxf', revisar_dxf), ('-materiales.csv', revisar_csv)):
            ruta = os.path.join(carpeta, caso['id'] + f)
            if os.path.isfile(ruta):
                revisar(caso, ruta)
            else:
                lam.falla(f"falta {caso['id']}{f}")
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
