#!/usr/bin/env python3
"""Validador independiente de las láminas de FRAVA Muro (tarea 098). Lo escribe Claude; Codex no lo modifica.

Comprueba:
  - la lámina A3 con las reglas comunes de apps/frava-vial/tools/validar_planos_vial.py (R2010, cajetín, escalas
    normalizadas, texto ≥ 2.0 mm, grosores ISO 128, sin solapes), con cajetín «Indicadas» y un rótulo de escala por
    ventana;
  - la sección del muro en voladizo, del muro de gravedad y del muro de gaviones, y la sección del talud con su
    círculo crítico, contra validar_muro.py;
  - los factores de seguridad escritos en la lámina.

Contrato: `node tools/planos_muro.js entrada.json carpeta`. La entrada es una lista de {id, tipo, proyecto, datos} con
`tipo` = voladizo, gravedad, gavion, talud o circulo y `datos` = la entrada de ese cálculo. Escribe, por caso,
<id>-muro.dxf; en talud y círculo, <id>-talud.dxf y <id>-talud.json con {FS, xc, yc, R}.

Convención del modelo (m): el frente del muro a la izquierda y el relleno a la derecha. En el talud, el pie en el
origen de la sección, el talud sube hacia la derecha y la corona queda en (L, H), con L = H / tan β.

Uso: python3 tools/validar_planos_muro.py   (desde apps/frava-muro) → termina con «N fallas».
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
sys.path.insert(0, os.path.join(os.path.dirname(APP), 'frava-vial', 'tools'))
import validar_muro as vm  # noqa: E402
import validar_planos_vial as lam  # noqa: E402

TOL = 0.002
CAPAS_MURO = {'S-CONC': 70, 'C-TOPO-EXST': 18}
CAPAS_GAVION = {'C-WALL-GABN': 70, 'C-TOPO-EXST': 18}
CAPAS_TALUD = {'C-TOPO-EXST': 18, 'C-TOPO-SLIP': 35}


def casos():
    por_id = {c['id']: c for c in vm.casos()}

    def de(pid, nuevo, **cambios):
        c = por_id[pid]
        return {'id': nuevo, 'tipo': c['tipo'], 'proyecto': 'Obra de prueba', 'datos': dict(c['datos'], **cambios)}

    return [de('vol-base', 'voladizo-base'), de('vol-base', 'voladizo-inclinado', i=10, kh=0),
            de('gra-base', 'gravedad-base'), de('gav-man4', 'gavion-man4'),
            de('cir-base', 'talud-circulo'), de('tal-base', 'talud-critico')]


def area(pts):
    return abs(sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1]
                   for k in range(len(pts)))) / 2


def relativos(pts):
    x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
    return [(p[0] - x0, p[1] - y0) for p in pts], (x0, y0)


def tiene(pts, x, y):
    return any(abs(p[0] - x) < TOL and abs(p[1] - y) < TOL for p in pts)


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def hay_valor(tx, v, dec):
    """El valor aparece escrito con `dec` decimales (se admite el redondeo de un valor 0,2 % distinto)."""
    dec = cifras_de(v, dec)
    return any(lam.hay_texto(tx, f'{v * k:.{dec}f}') for k in (1, 0.998, 1.002))


def contorno(doc, nombre, capa, vertices, que):
    """Busca en `capa` el contorno cerrado que pasa por `vertices` (relativos a su esquina inferior izquierda)."""
    esperada = area(vertices)
    for p in lam.polilineas(doc, capa, cerradas=True):
        rel, origen = relativos(p)
        if abs(area(p) - esperada) < 0.002 * esperada + 1e-4 and all(tiene(rel, x, y) for x, y in vertices):
            return origen
    lam.falla(f'{nombre}: falta en {capa} el contorno cerrado de {que} (área {esperada:.3f} m², vértices '
              + ', '.join(f'({x:.2f}, {y:.2f})' for x, y in vertices) + ')')
    return None


def relleno(doc, nombre, origen, x, y, i, hasta):
    """Línea del relleno en C-TOPO-EXST: nace en (x, y) y sube con la pendiente i al menos hasta la abscisa `hasta`."""
    if origen is None:
        return
    ti = math.tan(math.radians(i))
    for p in lam.polilineas(doc, 'C-TOPO-EXST', cerradas=False):
        rel = [(q[0] - origen[0], q[1] - origen[1]) for q in p]
        if tiene(rel, x, y) and any(q[0] >= hasta - TOL and abs(q[1] - (y + (q[0] - x) * ti)) < TOL + 0.001 * q[0] for q in rel):
            return
    lam.falla(f'{nombre}: falta en C-TOPO-EXST la línea del relleno desde ({x:.2f}, {y:.2f}) con inclinación {i}° '
              f'hasta x ≥ {hasta:.2f}')


def comunes(doc, nombre, tx, ref, extra):
    pedidos = ['SECCIÓN', 'VISTA ISOMÉTRICA'] + extra
    for rotulo in pedidos:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    if ref is not None:
        est = ref['estatico']
        for que, v, dec in (('FS de vuelco', est['FSv'], 2), ('FS de deslizamiento', est['FSd'], 2),
                            ('presión máxima', est['sigmaMax'], 1)):
            if not hay_valor(tx, v, dec):
                lam.falla(f'{nombre}: el cuadro de datos no muestra {que} = {v:.{dec}f}')
        if not (lam.hay_texto(tx, 'FS vuelco') and lam.hay_texto(tx, 'FS deslizamiento')):
            lam.falla(f'{nombre}: el cuadro de datos debe rotular «FS vuelco» y «FS deslizamiento»')
        veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
        if not lam.hay_texto(tx, veredicto) or (ref['cumple'] and lam.hay_texto(tx, 'No cumple')):
            lam.falla(f'{nombre}: el veredicto de la lámina debe ser «{veredicto}»')
    if len([e for e in doc.modelspace() if e.dxf.layer == 'C-ANNO-ISOM']) < 8:
        lam.falla(f'{nombre}: la vista isométrica tiene menos de 8 trazos en C-ANNO-ISOM')


def revisar_voladizo(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Muro v', capas=CAPAS_MURO, indicadas=True)
    if not r:
        return
    doc, d = r[0], caso['datos']
    ref = vm.voladizo(d)
    H, B, p, tc, tb, hz = d['H'], d['B'], d['puntera'], d['espesorCorona'], d['espesorBase'], d['espesorZapata']
    vert = [(0, 0), (B, 0), (B, hz), (p + tb, hz), (p + tb, H), (p + tb - tc, H)]
    if p > 0:
        vert.append((p, hz))
    vert.append((0, hz))
    origen = contorno(doc, nombre, 'S-CONC', vert, 'el muro en voladizo')
    relleno(doc, nombre, origen, p + tb, H, d.get('i', 0), B)
    comunes(doc, nombre, lam.textos(doc), ref, [f'{H:.2f}', f'{B:.2f}', f'{hz:.2f}'])
    print(f'{nombre}: revisada')


def revisar_gravedad(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Muro v', capas=CAPAS_MURO, indicadas=True)
    if not r:
        return
    doc, d = r[0], caso['datos']
    ref = vm.gravedad(d)
    H, B, a, xf = d['H'], d['B'], d['corona'], d.get('frente', 0)
    origen = contorno(doc, nombre, 'S-CONC', [(0, 0), (B, 0), (xf + a, H), (xf, H)], 'el muro de gravedad')
    relleno(doc, nombre, origen, xf + a, H, d.get('i', 0), B)
    comunes(doc, nombre, lam.textos(doc), ref, [f'{H:.2f}', f'{B:.2f}', f'{a:.2f}'])
    print(f'{nombre}: revisada')


def revisar_gavion(caso, ruta):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Muro v', capas=CAPAS_GAVION, indicadas=True)
    if not r:
        return
    doc, d = r[0], caso['datos']
    ref = vm.gavion(d)
    alfa = d.get('alfa', 6)
    cajas = []
    for p in lam.polilineas(doc, 'C-WALL-GABN', cerradas=True):
        if len(p) != 4:
            continue
        lados = [math.dist(p[k], p[(k + 1) % 4]) for k in range(4)]
        ang = [abs(math.degrees(math.atan2(p[(k + 1) % 4][1] - p[k][1], p[(k + 1) % 4][0] - p[k][0]))) % 180 for k in range(4)]
        inclinacion = min(min(a, 180 - a) for a in ang)
        cajas.append((lados, inclinacion, (sum(q[0] for q in p) / 4, sum(q[1] for q in p) / 4)))
    y, centros, hallados = 0.0, [], []
    for n, h in enumerate(d['hiladas'], 1):
        ancho, alto, des = h['ancho'], h['alto'], h.get('desfase', 0)
        centros.append((des + ancho / 2, y + alto / 2))
        y += alto
        cand = [c for c in cajas if abs(c[0][0] - c[0][2]) < TOL and abs(c[0][1] - c[0][3]) < TOL
                and sorted((round(c[0][0], 3), round(c[0][1], 3))) == sorted((round(ancho, 3), round(alto, 3)))]
        if not cand:
            lam.falla(f'{nombre}: falta en C-WALL-GABN la hilada {n} como rectángulo cerrado de {ancho:.2f} × {alto:.2f} m')
            hallados.append(None)
            continue
        if not any(abs(c[1] - alfa) < 0.05 for c in cand):
            lam.falla(f'{nombre}: la hilada {n} no está inclinada {alfa}° (la base del muro va inclinada hacia el relleno)')
        hallados.append(cand)
    # posición relativa de las hiladas: la distancia entre centros no depende del giro
    if hallados and hallados[0]:
        for n in range(1, len(centros)):
            if not hallados[n]:
                continue
            esperada = math.dist(centros[0], centros[n])
            if not any(abs(math.dist(a[2], b[2]) - esperada) < 2 * TOL for a in hallados[0] for b in hallados[n]):
                lam.falla(f'{nombre}: la hilada {n + 1} no está en su sitio respecto de la primera '
                          f'(distancia entre centros {esperada:.3f} m)')
    comunes(doc, nombre, lam.textos(doc), ref, [f'{alfa}°', f"{d['hiladas'][0]['ancho']:.2f}", f'{y:.2f}'])
    print(f'{nombre}: revisada')


def revisar_talud(caso, ruta, ruta_json):
    nombre = os.path.basename(ruta)
    r = lam.revisar_lamina(ruta, nombre, version='FRAVA Muro v', capas=CAPAS_TALUD, indicadas=True)
    if not r:
        return
    doc, d = r[0], caso['datos']
    try:
        with open(ruta_json, encoding='utf-8') as f:
            res = json.load(f)
        FS, xc, yc, R = (float(res[k]) for k in ('FS', 'xc', 'yc', 'R'))
    except (OSError, ValueError, KeyError, TypeError):
        lam.falla(f'{os.path.basename(ruta_json)}: debe ser un JSON con FS, xc, yc y R')
        return
    ref = vm.circulo_fs(d, xc, yc, R)
    if ref is None:
        lam.falla(f'{nombre}: el círculo del JSON no es válido')
        return
    if not vm.cerca(FS, ref[0]):
        lam.falla(f'{nombre}: FS = {FS:.4f}, pero ese círculo da {ref[0]:.4f}')
    if caso['tipo'] == 'circulo':
        if not all(abs(a - d[k]) < 1e-6 for a, k in ((xc, 'xc'), (yc, 'yc'), (R, 'R'))):
            lam.falla(f'{nombre}: el círculo dibujado no es el que se pidió')
    else:
        m = min(vm.malla_talud(d), vm.malla_talud(dict(d, profundidadMax=0)))
        if FS > m[0] * 1.005:
            lam.falla(f'{nombre}: FS = {FS:.4f} no es el mínimo; la malla gruesa del validador halla {m[0]:.4f}')
    H, L = d['H'], d['H'] / math.tan(math.radians(d['beta']))
    pie = None
    for p in lam.polilineas(doc, 'C-TOPO-EXST', cerradas=False):
        for k in range(1, len(p) - 2):
            if abs(p[k + 1][0] - p[k][0] - L) < TOL and abs(p[k + 1][1] - p[k][1] - H) < TOL \
                    and abs(p[k - 1][1] - p[k][1]) < TOL and abs(p[k + 2][1] - p[k + 1][1]) < TOL \
                    and p[k - 1][0] < p[k][0] and p[k + 2][0] > p[k + 1][0]:
                pie = p[k]
    if pie is None:
        lam.falla(f'{nombre}: falta en C-TOPO-EXST el terreno: tramo horizontal, talud de {L:.2f} × {H:.2f} m que sube '
                  'hacia la derecha y corona horizontal')
    else:
        x1, x2 = vm.cortes(xc, yc, R, H, L)
        extremos = [(x, vm.suelo_y(x, H, L)) for x in (x1, x2)]
        ok = False
        for e in doc.modelspace().query('ARC[layer=="C-TOPO-SLIP"]'):
            c = (e.dxf.center.x - pie[0], e.dxf.center.y - pie[1])
            if abs(c[0] - xc) > TOL or abs(c[1] - yc) > TOL or abs(e.dxf.radius - R) > TOL:
                continue
            puntas = [(c[0] + R * math.cos(math.radians(a)), c[1] + R * math.sin(math.radians(a)))
                      for a in (e.dxf.start_angle, e.dxf.end_angle)]
            barrido = (e.dxf.end_angle - e.dxf.start_angle) % 360
            if barrido < 180 and all(any(math.dist(q, x) < 5 * TOL for q in puntas) for x in extremos):
                ok = True
        if not ok:
            lam.falla(f'{nombre}: falta en C-TOPO-SLIP el arco de falla (ARC) con centro ({xc:.2f}, {yc:.2f}) respecto del '
                      f'pie, radio {R:.2f} m y extremos sobre el terreno en x = {x1:.2f} y x = {x2:.2f}')
    tx = lam.textos(doc)
    lim = vm.fs_min_talud(d)
    for rotulo in ['SECCIÓN', 'VISTA ISOMÉTRICA', f'FS = {FS:.3f}', f'FS mínimo = {lim:.2f}', f'{H:.2f}', f'R = {R:.2f}']:
        if not lam.hay_texto(tx, rotulo):
            lam.falla(f'{nombre}: falta el rótulo «{rotulo}»')
    veredicto = 'Cumple' if ref[0] >= lim else 'No cumple'
    if not vm.borde(ref[0], lim) and (not lam.hay_texto(tx, veredicto) or (veredicto == 'Cumple' and lam.hay_texto(tx, 'No cumple'))):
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
    revisores = {'voladizo': revisar_voladizo, 'gravedad': revisar_gravedad, 'gavion': revisar_gavion}
    for caso in lista:
        if caso['tipo'] in revisores:
            dxf = os.path.join(carpeta, f"{caso['id']}-muro.dxf")
            if not os.path.isfile(dxf):
                lam.falla(f"{caso['id']}: falta la lámina {os.path.basename(dxf)}")
                continue
            revisores[caso['tipo']](caso, dxf)
        else:
            dxf = os.path.join(carpeta, f"{caso['id']}-talud.dxf")
            if not os.path.isfile(dxf):
                lam.falla(f"{caso['id']}: falta la lámina {os.path.basename(dxf)}")
                continue
            revisar_talud(caso, dxf, os.path.join(carpeta, f"{caso['id']}-talud.json"))
    print(f'{len(lam.fallas)} fallas')
    sys.exit(1 if lam.fallas else 0)


if __name__ == '__main__':
    main()
