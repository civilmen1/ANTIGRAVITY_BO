#!/usr/bin/env python3
"""Validador independiente (Claude) de columnas armadas de acero y columnas de madera. Codex no lo modifica.
Fuentes: codex/fuentes/columnas-acero-madera.md. Unidades: mm, kN, MPa; fuerzas de acero mayoradas, de madera en servicio."""
import os
import json, math, re, subprocess, sys, tempfile
from html import unescape
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
E, G, FI = 200000.0, 77200.0, 0.90
KG = 0.0980665
MADERA = {'A': (145, 40, 95000), 'B': (110, 28, 75000), 'C': (80, 15, 55000)}


class Mal(Exception):
    pass


def num(d, k, lo, hi, defecto=None, abierto=False):
    v = d.get(k, defecto)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or v > hi or v < lo or (abierto and v == lo):
        raise Mal(k)
    return float(v)


def op(d, k, ops, defecto=None):
    v = d.get(k, defecto)
    if v not in ops:
        raise Mal(k)
    return v


def fcr(kl_r, fy):
    fe = math.pi ** 2 * E / kl_r ** 2
    return desde_fe(fe, fy)


def desde_fe(fe, fy):
    return 0.658 ** (fy / fe) * fy if fy / fe <= 2.25 else 0.877 * fe


def angular(b, t):
    """L de alas iguales, esquinas vivas: área, centroide, I propia y radio mínimo."""
    a1, y1, x1 = b * t, b / 2, t / 2                       # ala vertical completa
    a2, y2, x2 = (b - t) * t, t / 2, t + (b - t) / 2       # ala horizontal restante
    a = a1 + a2
    c = (a1 * y1 + a2 * y2) / a
    i = t * b ** 3 / 12 + a1 * (y1 - c) ** 2 + (b - t) * t ** 3 / 12 + a2 * (y2 - c) ** 2
    p = a1 * (x1 - c) * (y1 - c) + a2 * (x2 - c) * (y2 - c)
    return a, c, i, math.sqrt((i - abs(p)) / a)


def acero(d):
    forma = op(d, 'forma', ('cuatro-angulares', 'dos-canales', 'cajon', 'i-soldada'))
    fy = num(d, 'Fy', 200, 450, 250)
    pu = num(d, 'Pu', 0, 50000, abierto=True)
    largo = num(d, 'L', 500, 20000)
    kx, ky = num(d, 'Kx', 0.5, 2.5, 1), num(d, 'Ky', 0.5, 2.5, 1)
    raiz = math.sqrt(E / fy)
    paredes, caras, ri, torsion = {}, [], None, None
    if forma == 'cuatro-angulares':
        b, t = num(d, 'ala', 25, 250), num(d, 'espesor', 3, 35)
        an, al = num(d, 'ancho', 100, 1500), num(d, 'alto', 100, 1500)
        if t >= b / 2 or an < 2 * b or al < 2 * b:
            raise Mal('geometría')
        a1, c, i, ri = angular(b, t)
        area = 4 * a1
        ix, iy = 4 * (i + a1 * (al / 2 - c) ** 2), 4 * (i + a1 * (an / 2 - c) ** 2)
        paredes['ala'] = (b / t, 0.45 * raiz)
        lineas = {'x': al - b, 'y': an - b}
    elif forma == 'dos-canales':
        h, bf = num(d, 'altura', 50, 400), num(d, 'ala', 25, 150)
        tw, tf = num(d, 'espesorAlma', 2, 25), num(d, 'espesorAla', 2, 30)
        a1 = num(d, 'area', 100, 20000)
        i1, i2 = num(d, 'inerciaMayor', 1e4, 5e8), num(d, 'inerciaMenor', 1e3, 5e7)
        ex = num(d, 'centroide', 1, 100)
        an = num(d, 'ancho', 50, 1500)
        orient = op(d, 'orientacion', ('alas-adentro', 'alas-afuera'), 'alas-adentro')
        if ex >= bf or 2 * tf >= h or i2 >= i1 or (orient == 'alas-adentro' and an < 2 * bf):
            raise Mal('geometría')
        area = 2 * a1
        brazo = an / 2 - ex if orient == 'alas-adentro' else an / 2 + ex
        ix, iy = 2 * i1, 2 * (i2 + a1 * brazo ** 2)
        ri = math.sqrt(i2 / a1)
        paredes['ala'] = (bf / tf, 0.56 * raiz)
        paredes['alma'] = ((h - 2 * tf) / tw, 1.49 * raiz)
        lineas = {'y': an - bf if orient == 'alas-adentro' else an + bf}
    elif forma == 'cajon':
        an, al, t = num(d, 'ancho', 80, 1500), num(d, 'alto', 80, 1500), num(d, 'espesor', 3, 60)
        if 2 * t >= min(an, al):
            raise Mal('geometría')
        area = an * al - (an - 2 * t) * (al - 2 * t)
        ix = (an * al ** 3 - (an - 2 * t) * (al - 2 * t) ** 3) / 12
        iy = (al * an ** 3 - (al - 2 * t) * (an - 2 * t) ** 3) / 12
        paredes['ancho'] = ((an - 2 * t) / t, 1.40 * raiz)
        paredes['alto'] = ((al - 2 * t) / t, 1.40 * raiz)
        lineas = {}
    else:
        al, an = num(d, 'alto', 80, 1500), num(d, 'ancho', 60, 1000)
        tf, tw = num(d, 'espesorAla', 3, 60), num(d, 'espesorAlma', 3, 40)
        kz = num(d, 'Kz', 0.5, 2.5, 1)
        h = al - 2 * tf
        if h <= 0 or tw >= an:
            raise Mal('geometría')
        area = 2 * an * tf + h * tw
        ix = (an * al ** 3 - (an - tw) * h ** 3) / 12
        iy = (2 * tf * an ** 3 + h * tw ** 3) / 12
        kc = min(0.76, max(0.35, 4 / math.sqrt(h / tw)))
        paredes['ala'] = (an / 2 / tf, 0.64 * math.sqrt(kc * E / fy))
        paredes['alma'] = (h / tw, 1.49 * raiz)
        cw = iy * (al - tf) ** 2 / 4
        j = (2 * an * tf ** 3 + (al - tf) * tw ** 3) / 3
        torsion = (math.pi ** 2 * E * cw / (kz * largo) ** 2 + G * j) / (ix + iy)
        lineas = {}
    rx, ry = math.sqrt(ix / area), math.sqrt(iy / area)
    sx = kx * largo / rx
    sy = ky * largo / ry
    r = {'area': area, 'Ix': ix, 'Iy': iy, 'rx': rx, 'ry': ry, 'peso': area * 7850e-6, 'esbeltezX': sx, 'esbeltezY': sy}
    mx, my = sx, sy
    amax = 0.0
    celosia = None
    if lineas:
        disp = op(d, 'celosia', ('simple', 'doble'), 'simple')
        ang = num(d, 'angulo', 30, 75, 60)
        bb, tb = num(d, 'anchoBarra', 20, 150), num(d, 'espesorBarra', 3, 25)
        union = op(d, 'union', ('soldada', 'pernos-pretensionados', 'pernos-apriete-normal'), 'soldada')
        sen, tan = math.sin(math.radians(ang)), math.tan(math.radians(ang))
        if min(lineas.values()) <= 0:
            raise Mal('geometría')

        def modificada(s0, a):
            q = a / ri
            if union == 'pernos-apriete-normal':
                return math.hypot(s0, q)
            return s0 if q <= 40 else math.hypot(s0, 0.86 * q)
        pasos = {e: (2 if disp == 'simple' else 1) * w / tan for e, w in lineas.items()}
        if 'x' in pasos:
            mx = modificada(sx, pasos['x'])
        my = modificada(sy, pasos['y'])
        amax = max(pasos.values())
        celosia = (disp, sen, bb, tb, pasos)
    r['esbeltezModificadaX'], r['esbeltezModificadaY'] = mx, my
    s = max(mx, my)
    fe = math.pi ** 2 * E / s ** 2
    modo = 'x' if mx >= my else 'y'
    if torsion is not None:
        r['FeTorsion'] = torsion
        if torsion < fe:
            fe, modo = torsion, 'torsion'
    r['Fe'], r['modo'] = fe, modo
    r['paredes'] = {k: {'relacion': a, 'limite': b, 'cumple': a <= b} for k, (a, b) in paredes.items()}
    compacta = all(p['cumple'] for p in r['paredes'].values())
    r['cumpleParedes'] = compacta
    r['cumpleEsbeltez'] = s <= 200
    r['esbeltezComponente'] = amax / ri if ri else None
    r['limiteComponente'] = 0.75 * s if ri else None
    r['cumpleComponente'] = (amax / ri <= 0.75 * s) if ri else True
    if not compacta:                                      # E.7 fuera de alcance: no hay resistencia
        r.update(Fcr=None, phiPn=None, relacion=None, caras=None, cumpleCelosia=None, cumple=False)
        return r
    f = desde_fe(fe, fy)
    pn = FI * f * area / 1000
    r.update(Fcr=f, phiPn=pn, relacion=pu / pn)
    ok = True
    if celosia:
        disp, sen, bb, tb, pasos = celosia
        for eje, w in lineas.items():
            l = w / sen
            lef = l if disp == 'simple' else 0.7 * l
            esb = lef / (tb / math.sqrt(12))
            fuerza = 0.02 * pn / 2 / sen / (1 if disp == 'simple' else 2)
            cap = FI * fcr(esb, fy) * bb * tb / 1000
            lim = 140 if disp == 'simple' else 200
            c = {'eje': eje, 'lineas': w, 'paso': pasos[eje], 'longitud': l, 'esbeltez': esb, 'limiteEsbeltez': lim,
                 'fuerza': fuerza, 'phiPn': cap, 'relacion': fuerza / cap, 'placaExtrema': w, 'placaIntermedia': w / 2,
                 'cumple': esb <= lim and fuerza <= cap}
            ok = ok and c['cumple']
            caras.append(c)
    r['caras'], r['cumpleCelosia'] = caras, ok
    r['cumple'] = pu <= pn and r['cumpleEsbeltez'] and r['cumpleComponente'] and ok
    return r


def madera(d):
    g = op(d, 'grupo', ('A', 'B', 'C'))
    fc0, fcp, emin = (v * KG for v in MADERA[g])
    n = num(d, 'N', 0, 5000, abierto=True)
    lx, ly = num(d, 'Lx', 200, 12000), num(d, 'Ly', 200, 12000)
    kx, ky = num(d, 'Kx', 0.5, 2.5, 1), num(d, 'Ky', 0.5, 2.5, 1)
    prov = d.get('provisional', False)
    if not isinstance(prov, bool):
        raise Mal('provisional')
    if op(d, 'seccion', ('rectangular', 'circular')) == 'rectangular':
        b, h = num(d, 'b', 40, 600), num(d, 'h', 40, 600)
        area, rx, ry = b * h, h / math.sqrt(12), b / math.sqrt(12)
    else:
        dd = num(d, 'diametro', 40, 600)
        area, rx, ry = math.pi * dd ** 2 / 4, dd / 4, dd / 4
    sx, sy = kx * lx / rx, ky * ly / ry
    s = max(sx, sy)
    sc = 2.22 * math.sqrt(emin / fc0)
    if s <= 34.64:
        clase, f = 'corta', fc0
    elif s <= sc:
        clase, f = 'intermedia', fc0 * (1 - (s / sc) ** 4 / 3)
    else:
        clase, f = 'larga', math.pi ** 2 * emin / (3 * s ** 2)
    nadm = f * area / 1000
    lim = 150 if prov else 100
    r = {'area': area, 'esbeltezX': sx, 'esbeltezY': sy, 'esbeltezLimite': lim, 'esbeltezCritica': sc, 'clase': clase,
         'fcAdmisible': f, 'Nadm': nadm, 'relacion': n / nadm, 'cumpleEsbeltez': s <= lim, 'apoyo': None}
    ok = n <= nadm and s <= lim
    if d.get('areaApoyo') is not None:                    # apoyo sobre madera, perpendicular a la fibra
        ap = num(d, 'areaApoyo', 1000, 1e6)
        if ap > area * (1 + 1e-9):
            raise Mal('areaApoyo')
        sig = n * 1000 / ap
        r['apoyo'] = {'esfuerzo': sig, 'admisible': fcp, 'cumple': sig <= fcp}
        ok = ok and sig <= fcp
    r['cumple'] = ok
    return r


ANG = dict(forma='cuatro-angulares', Pu=600, L=6000, ala=100, espesor=10, ancho=350, alto=350, celosia='simple', angulo=60, anchoBarra=50,
           espesorBarra=10, Fy=250)
# Propiedades de ejemplo escritas por el usuario; no son una tabla de la app.
CAN = dict(forma='dos-canales', Pu=700, L=5000, altura=200, ala=75, espesorAlma=8.5, espesorAla=11.5, area=3220, inerciaMayor=1.91e7,
           inerciaMenor=1.48e6, centroide=20.1, ancho=240, orientacion='alas-adentro', celosia='simple', angulo=60, anchoBarra=50, espesorBarra=10)
CAJ = dict(forma='cajon', Pu=1500, L=5000, ancho=250, alto=250, espesor=8)
ISO = dict(forma='i-soldada', Pu=1200, L=4000, alto=300, ancho=250, espesorAla=12, espesorAlma=8)
MAD = dict(seccion='rectangular', grupo='B', b=150, h=150, N=80, Lx=3000, Ly=3000)


def casos():
    out = []

    def a(id_, base, tipo='acero-armada', **k):
        d = {**base, **k}
        out.append({'id': id_, 'tipo': tipo, 'datos': {x: y for x, y in d.items() if y != '—'}})
    for nombre, base in (('ang', ANG), ('can', CAN), ('caj', CAJ), ('iso', ISO)):
        a(nombre, base)
        for l in (1000, 3000, 9000, 14000, 20000):
            a(f'{nombre}-L{l}', base, L=l)
        a(f'{nombre}-fy', base, Fy=345)
        a(f'{nombre}-k', base, Kx=2.1, Ky=0.8)
        a(f'{nombre}-carga', base, Pu=9000)
        for k, v in (('Pu', 0), ('L', 100), ('Fy', 100), ('Kx', 3), ('forma', 'x'), ('L', '6000'), ('Pu', True)):
            a(f'{nombre}-mal-{k}-{v}', base, **{k: v})
        a(f'{nombre}-sin-L', base, L='—')
    for t in (4, 6, 8, 12):
        a(f'ang-t{t}', ANG, espesor=t)
    for t in (6, 10, 20):
        a(f'ang50-t{t}', ANG, ala=50, espesor=t, ancho=200, alto=300)
    for nombre, base in (('ang', ANG), ('can', CAN)):
        for u in ('soldada', 'pernos-pretensionados', 'pernos-apriete-normal'):
            for c in ('simple', 'doble'):
                for g in (45, 60):
                    a(f'{nombre}-{u}-{c}-{g}', base, union=u, celosia=c, angulo=g)
        a(f'{nombre}-abierta', base, ancho=900, angulo=30, espesorBarra=6)
        a(f'{nombre}-barra-fina', base, espesorBarra=4)
        a(f'{nombre}-mal-angulo', base, angulo=20)
        a(f'{nombre}-mal-union', base, union='remaches')
        a(f'{nombre}-mal-ancho', base, ancho=120)
    a('can-afuera', CAN, orientacion='alas-afuera')
    a('can-afuera-junto', CAN, orientacion='alas-afuera', ancho=60)
    a('can-mal-centroide', CAN, centroide=80)
    a('can-mal-inercia', CAN, inerciaMenor=4e7)
    a('caj-rect', CAJ, alto=400, ancho=200)
    a('caj-esbelta', CAJ, espesor=4)
    a('caj-mal', CAJ, espesor=60, ancho=100)
    a('iso-esbelta', ISO, espesorAla=5)
    a('iso-alma', ISO, alto=900, espesorAlma=6)
    a('iso-torsion', ISO, alto=250, ancho=400, espesorAla=14, espesorAlma=8, L=3000, Ky=0.5, Kx=0.5, Kz=2)
    a('iso-mal-Kz', ISO, Kz=0.1)
    for g in 'ABC':
        for l in (800, 1500, 1700, 2500, 3500, 4330, 4400, 7000):
            a(f'mad-{g}-{l}', MAD, 'madera', grupo=g, Lx=l, Ly=l)
        a(f'mad-circ-{g}', MAD, 'madera', seccion='circular', diametro=200, b='—', h='—', grupo=g)
        a(f'mad-apoyo-{g}', MAD, 'madera', grupo=g, areaApoyo=22500)
    a('mad-ejes', MAD, 'madera', b=100, h=200, Lx=4000, Ly=2000, Kx=0.8, Ky=0.65)
    a('mad-provisional', MAD, 'madera', Lx=5500, Ly=5500, provisional=True)
    a('mad-sobrecarga', MAD, 'madera', N=400)
    for k, v in (('grupo', 'D'), ('b', 10), ('N', 0), ('provisional', 'sí'), ('areaApoyo', 1e5), ('seccion', 'x'), ('Ly', '—')):
        a(f'mad-mal-{k}', MAD, 'madera', **{k: v})
    out.append({'id': 'tipo-desconocido', 'tipo': 'acero-mixta', 'datos': {}})
    return out


def autoprueba():
    f = []

    def cerca(n, a, b, tol):
        if abs(a - b) > tol:
            f.append(f'autoprueba {n}: {a} ≠ {b}')
    for g, l, v in (('A', 100, 31.3), ('A', 50, 116.0), ('B', 60, 68.5), ('B', 40, 101.7), ('C', 50, 65.5), ('C', 100, 18.1), ('A', 30, 145)):
        largo = l * 200 / math.sqrt(12)
        r = madera(dict(seccion='rectangular', grupo=g, b=200, h=200, N=10, Lx=largo, Ly=largo))
        cerca(f'madera {g} {l}', r['fcAdmisible'] / KG, v, 0.06)
    # el ángulo por integración numérica directa
    b, t, n = 100.0, 10.0, 500
    p = b / n
    pts = [((i + .5) * p, (j + .5) * p) for i in range(n) for j in range(n) if (i + .5) * p < t or (j + .5) * p < t]
    a = len(pts) * p * p
    c = sum(y for _, y in pts) * p * p / a
    ii = sum((y - c) ** 2 for _, y in pts) * p * p
    pp = sum((x - c) * (y - c) for x, y in pts) * p * p
    r = angular(b, t)
    cerca('A', r[0], a, 1); cerca('c', r[1], c, .01); cerca('I', r[2] / ii, 1, 1e-3); cerca('rz', r[3], math.sqrt((ii - abs(pp)) / a), .02)
    s = 4.71 * math.sqrt(E / 250)
    cerca('empalme E.3', fcr(s * .9999, 250), fcr(s * 1.0001, 250), .3)
    return f


def comparar(esp, obt, ruta, fallas):
    if isinstance(esp, dict):
        if not isinstance(obt, dict):
            fallas.append(f'{ruta}: falta'); return
        for k, v in esp.items():
            if k not in obt:
                fallas.append(f'{ruta}.{k}: falta')
            else:
                comparar(v, obt[k], f'{ruta}.{k}', fallas)
    elif isinstance(esp, list):
        if not isinstance(obt, list) or len(obt) != len(esp):
            fallas.append(f'{ruta}: lista distinta'); return
        for i, v in enumerate(esp):
            comparar(v, obt[i], f'{ruta}[{i}]', fallas)
    elif isinstance(esp, bool) or esp is None or isinstance(esp, str):
        if obt is not esp and obt != esp or isinstance(obt, bool) != isinstance(esp, bool):
            fallas.append(f'{ruta}: esperado {esp}, obtenido {obt}')
    elif isinstance(obt, bool) or not isinstance(obt, (int, float)) or abs(obt - esp) > 1e-6 * max(1, abs(esp)):
        fallas.append(f'{ruta}: esperado {esp:.6g}, obtenido {obt}')


MEMORIAS = {
    'armada-angulares': ('acero-armada', ANG), 'armada-canales': ('acero-armada', CAN), 'armada-cajon': ('acero-armada', CAJ),
    'armada-i': ('acero-armada', ISO), 'armada-no-cumple': ('acero-armada', {**ANG, 'L': 12000, 'Pu': 2500}),
    'armada-esbelta': ('acero-armada', {**CAJ, 'espesor': 4}),
    'madera-rectangular': ('madera', MAD), 'madera-circular': ('madera', dict(seccion='circular', diametro=200, grupo='A', N=120, Lx=3500, Ly=3500)),
    'madera-no-cumple': ('madera', {**MAD, 'Lx': 5500, 'Ly': 5500, 'grupo': 'C'}),
}
CITAS = {'acero-armada': ['APNB 1225004-1', 'E.6', 'B4.1', 'anteproyecto', 'compresión axial', '2 %'],
         'madera': ['ONUDI', 'UAGRM', 'esfuerzo', 'servicio', 'grupo', 'flexocompresión']}
PROHIBIDAS = ['preliminar', 'undefined', 'NaN', 'cumple APNB', 'cumple la norma boliviana']


def texto(html):
    html = re.sub(r'<(style|script)[^>]*>.*?</\1>', ' ', html, flags=re.S)
    return re.sub(r'\s+', ' ', unescape(re.sub(r'<[^>]+>', ' ', html))).replace('\u202f', ' ').replace('\xa0', ' ')


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def variantes(v, dec):
    dec = cifras_de(v, dec)
    # Punto decimal: codex/ESTANDAR-ENTREGABLES.md, §1. Los miles, sin separador o con espacio.
    s = f'{v:,.{dec}f}'
    return {s.replace(',', c) for c in ('', ' ')}


def documentos(fallas):
    p = subprocess.run(['node', 'tools/memorias_columna.js'], cwd=RAIZ, capture_output=True, text=True)
    if p.returncode:
        fallas.append('memorias_columna.js: ' + p.stderr[-600:]); return
    carpeta = RAIZ / 'tools/salida/memorias_columna'
    for id_, (tipo, datos) in MEMORIAS.items():
        ruta = carpeta / f'{id_}.html'
        if not ruta.exists():
            fallas.append(f'{id_}.html: falta'); continue
        t = texto(ruta.read_text(encoding='utf8'))
        meta = json.loads((carpeta / f'{id_}.json').read_text(encoding='utf8'))
        if meta.get('tipo') != tipo:
            fallas.append(f'{id_}: tipo {meta.get("tipo")}'); continue
        entrada = meta['entrada']
        for k, v in datos.items():
            if entrada.get(k) != v:
                fallas.append(f'{id_}: el caso debe usar {k}={v}, usa {entrada.get(k)}')
        esp = CALC[tipo](datos)
        comparar(esp, meta['resultado'], id_, fallas)
        for c in CITAS[tipo]:
            if c.lower() not in t.lower():
                fallas.append(f'{id_}: falta «{c}»')
        for c in PROHIBIDAS:
            if c.lower() in t.lower():
                fallas.append(f'{id_}: no debe decir «{c}»')
        claves = [('phiPn', 1), ('Fcr', 1), ('peso', 1), ('esbeltezModificadaY', 1)] if tipo == 'acero-armada' else [('Nadm', 1), ('esbeltezY', 1), ('fcAdmisible', 2)]
        for k, dec in claves:
            if esp.get(k) is not None and not any(x in t for x in variantes(esp[k], dec)):
                fallas.append(f'{id_}: no aparece {k} = {esp[k]:.{dec}f}')
        if ('No cumple' in t) != (not esp['cumple']):
            fallas.append(f'{id_}: el veredicto escrito no coincide (cumple={esp["cumple"]})')
        if 'FRAVA Columna v' not in t:
            fallas.append(f'{id_}: falta «FRAVA Columna v…»')
        if '<svg' not in ruta.read_text(encoding='utf8'):
            fallas.append(f'{id_}: falta el dibujo de la sección')


CALC = {'acero-armada': acero, 'madera': madera}


def main():
    fallas = autoprueba()
    lista, esperado = casos(), {}
    for c in lista:
        try:
            esperado[c['id']] = CALC[c['tipo']](c['datos']) if c['tipo'] in CALC else None
        except Mal:
            esperado[c['id']] = None
    val = [r for r in esperado.values() if r]
    print(f'{len(lista)} casos, {len(val)} válidos, {sum(r["cumple"] for r in val)} cumplen')
    if '--solo-referencia' in sys.argv:
        for i in ('ang', 'can', 'caj', 'iso', 'iso-torsion', 'mad-B-2500'):
            r = esperado[i]
            print(i, {k: (round(v, 2) if isinstance(v, float) else v) for k, v in r.items() if k != 'paredes'})
    else:
        with tempfile.TemporaryDirectory() as tmp:
            e, s = Path(tmp, 'e.json'), Path(tmp, 's.json')
            e.write_text(json.dumps(lista))
            p = subprocess.run(['node', 'tools/casos_columna.js', str(e), str(s)], cwd=RAIZ, capture_output=True, text=True)
            if p.returncode or not s.exists():
                fallas.append('casos_columna.js: ' + p.stderr[-600:])
            else:
                sal = {x['id']: x for x in json.loads(s.read_text())}
                for id_, r in esperado.items():
                    o = sal.get(id_)
                    if o is None:
                        fallas.append(f'{id_}: sin salida')
                    elif r is None:
                        if o['ok'] or o['resultado'] is not None or not o['errores']:
                            fallas.append(f'{id_}: debía rechazarse')
                    elif not o['ok']:
                        fallas.append(f'{id_}: rechazado, {o["errores"]}')
                    else:
                        comparar(r, o['resultado'], id_, fallas)
        documentos(fallas)
    for x in fallas[:60]:
        print('FALLA', x)
    print(f'{len(fallas)} fallas')
    sys.exit(bool(fallas))


if __name__ == "__main__":
    main()
