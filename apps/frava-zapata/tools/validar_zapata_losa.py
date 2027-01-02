#!/usr/bin/env python3
"""Validador independiente de la losa de cimentación (tarea 209).
Lo escribe Claude; Codex no lo modifica. Fuente: `codex/fuentes/losa-cimentacion.md`.

Placa delgada sobre resortes con elementos rectangulares de 12 grados de libertad. Revisa el cálculo
(`tools/casos_zapata.js`, tipo 'losaCimentacion'), las cantidades del costo, la planilla, la lámina y las memorias.
Mientras `src/calc/losaCimentacion.js` no exista, solo corre la autoprueba.
Unidades: kN, kN·m/m, m, kPa; k en kN/m³; f'c y fy en MPa; barras y recubrimientos en mm.
Uso: python3 tools/validar_zapata_losa.py → termina con «N fallas».
"""
import csv
import json
import math
import os
import random
import re
import sys
import tempfile

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_zapata as v1  # noqa: E402
import validar_zapata_v2 as v2  # noqa: E402
import validar_zapata_medianera as vm  # noqa: E402

exige, falla, fallas = v1.exige, v1.falla, v1.fallas
NU = 0.2


# ---------------------------------------------------------------- placa sobre resortes
def lineas(ejes, c, total, m):
    """Líneas de malla: bordes, ejes y caras de columna; cada tramo se parte en pedazos de no más de m."""
    p = sorted({round(x, 9) for x in [0, total] + [e + s * c / 2 for e in ejes for s in (-1, 0, 1)]})
    r = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil((b - a) / m - 1e-9))
        r += [a + (b - a) * i / n for i in range(1, n + 1)]
    return np.array(r)


def polinomio(x, y):
    return ([1, x, y, x * x, x * y, y * y, x ** 3, x * x * y, x * y * y, y ** 3, x ** 3 * y, x * y ** 3],
            [0, 1, 0, 2 * x, y, 0, 3 * x * x, 2 * x * y, y * y, 0, 3 * x * x * y, y ** 3],
            [0, 0, 1, 0, x, 2 * y, 0, x * x, 2 * x * y, 3 * y * y, x ** 3, 3 * x * y * y])


def curvatura(x, y):
    """w,xx; w,yy; 2·w,xy"""
    return np.array([[0, 0, 0, 2, 0, 0, 6 * x, 2 * y, 0, 0, 6 * x * y, 0], [0, 0, 0, 0, 0, 2, 0, 0, 2 * x, 6 * y, 0, 6 * x * y],
                     [0, 0, 0, 0, 2, 0, 0, 4 * x, 4 * y, 0, 6 * x * x, 6 * y * y]], float)


def elemento(a, b, D):
    """Rigidez y matrices de momento (Mx, My, Mxy; tracción abajo positiva) en las cuatro esquinas."""
    esquinas = ((0, 0), (a, 0), (a, b), (0, b))
    C = np.linalg.inv(np.array([f for p in esquinas for f in polinomio(*p)], float))
    E = D * np.array([[1, NU, 0], [NU, 1, 0], [0, 0, (1 - NU) / 2]])
    K, g = np.zeros((12, 12)), math.sqrt(0.6)
    for xi, wi in ((-g, 5 / 9), (0, 8 / 9), (g, 5 / 9)):
        for et, wj in ((-g, 5 / 9), (0, 8 / 9), (g, 5 / 9)):
            G = curvatura(a * (1 + xi) / 2, b * (1 + et) / 2)
            K += wi * wj * a * b / 4 * G.T @ E @ G
    return C.T @ K @ C, [-E @ curvatura(*p) @ C for p in esquinas]


def tributaria(x):
    t = np.diff(x) / 2
    return np.r_[t, 0] + np.r_[0, t]


def placa(X, Y, h, E, k, cargas):
    """Resuelve las cargas nodales (kN). Devuelve por carga el descenso (m) y los momentos nodales promediados (kN·m/m)."""
    D = E * h ** 3 / 12 / (1 - NU ** 2)
    nx, ny = len(X), len(Y)
    N = nx * ny
    K, hechos, elementos = np.zeros((3 * N, 3 * N)), {}, []
    for i in range(nx - 1):
        for j in range(ny - 1):
            a, b = X[i + 1] - X[i], Y[j + 1] - Y[j]
            c = (round(a, 9), round(b, 9))
            if c not in hechos:
                hechos[c] = elemento(a, b, D)
            n = [i * ny + j, (i + 1) * ny + j, (i + 1) * ny + j + 1, i * ny + j + 1]
            g = [3 * q + t for q in n for t in range(3)]
            K[np.ix_(g, g)] += hechos[c][0]
            elementos.append((n, g, hechos[c][1]))
    At = np.outer(tributaria(X), tributaria(Y))
    K[range(0, 3 * N, 3), range(0, 3 * N, 3)] += k * At.ravel()
    F = np.zeros((3 * N, len(cargas)))
    for q, c in enumerate(cargas):
        F[::3, q] = c.ravel()
    U, r = np.linalg.solve(K, F), []
    for q in range(len(cargas)):
        M, veces = np.zeros((N, 3)), np.zeros(N)
        for n, g, S in elementos:
            for p, s in zip(n, S):
                M[p] += s @ U[g, q]
                veces[p] += 1
        r.append((U[::3, q].reshape(nx, ny), (M / veces[:, None]).reshape(nx, ny, 3)))
    return r, At, D


# ---------------------------------------------------------------- diseño
def integral(x, f, a, b):
    """Integral entre a y b de la función lineal por tramos que pasa por (x, f)."""
    p = [a] + [v for v in x if a + 1e-9 < v < b - 1e-9] + [b]
    g = np.interp(p, x, f)
    return sum((g[i] + g[i + 1]) / 2 * (p[i + 1] - p[i]) for i in range(len(p) - 1))


def fajas(ejes, total):
    """Faja de columnas: un cuarto de la luz a cada lado del eje, hasta el borde en los extremos. Lo demás es faja central."""
    n, r = len(ejes), []
    for i, e in enumerate(ejes):
        a = 0 if i == 0 else e - (e - ejes[i - 1]) / 4
        b = total if i == n - 1 else e + (ejes[i + 1] - e) / 4
        r.append(('columnas', a, b))
        if i < n - 1:
            r.append(('central', b, ejes[i + 1] - (ejes[i + 1] - e) / 4))
    return r


def perimetro(tipo, libre, borde, lados, Pu, q, dp, fc, beta):
    """Cortante en dos direcciones con el momento por la excentricidad entre la columna y el perímetro (C.11.11.7.2).
    `libre` dice en qué direcciones el perímetro llega al borde; `borde` es la distancia del eje al borde."""
    L = [borde[i] + lados[i] / 2 if libre[i] else lados[i] for i in (0, 1)]                    # largo del perímetro en cada dirección
    veces = [1 if libre[1 - i] else 2 for i in (0, 1)]                                         # lados paralelos a la dirección i
    bo = veces[0] * L[0] + veces[1] * L[1]
    R = q * L[0] * L[1]
    V = max(0.0, Pu - R)
    t = dp / 1000
    v0, pend, xg, M = V / bo / t, [], [], []
    for i in (0, 1):
        j, m = 1 - i, 1 if libre[i] else 2                                                     # m lados transversales; con uno, está en x = L
        n = veces[i]
        g = (n * L[i] ** 2 / 2 + L[i] * L[j]) / (n * L[i] + m * L[j])
        J = t * (n * L[i] * ((L[i] ** 2 + t ** 2) / 12 + (L[i] / 2 - g) ** 2) + L[j] * ((L[i] - g) ** 2 + (m - 1) * g ** 2))
        xc = borde[i] if libre[i] else L[i] / 2
        Mi = Pu * (xc - g) - R * (L[i] / 2 - g)
        gv = 1 - 1 / (1 + 2 / 3 * math.sqrt(L[i] / L[j]))
        xg.append(g)
        M.append(abs(Mi))
        pend.append(gv * Mi / J)
    vert = [(a, b) for a in (0, L[0]) for b in (0, L[1]) if not (libre[0] and libre[1] and a == 0 and b == 0)]
    vu = max(abs(v0 + pend[0] * (a - xg[0]) + pend[1] * (b - xg[1])) for a, b in vert) / 1000
    al = 40 - 10 * sum(libre)
    return dict(tipo=tipo, bo=bo * 1000, Vu=V, Mx=M[0], My=M[1], vu=vu, phivc=0.75 * v1.vc_punzonamiento(fc, bo * 1000, dp, beta, al) * 1000 / (bo * 1000 * dp))


def losa(d):
    sx, sy, vx, vy, h, c1, c2 = d['sx'], d['sy'], d['vx'], d['vy'], d['h'], d['cx'], d['cy']
    PD, PL = np.array(d['PD'], float), np.array(d['PL'], float)
    k, qadm, sob, gc = d['k'], d['qadm'], d.get('sobrecarga', 0), d.get('gammaHormigon', 24)
    for v in (*sx, *sy, h, c1, c2, k, qadm, gc):
        exige(v > 0, 'datos positivos')
    exige(1 <= len(sx) <= 7 and 1 <= len(sy) <= 7, 'de 2 a 8 ejes')
    forma = (len(sy) + 1, len(sx) + 1)
    exige(PD.shape == forma and PL.shape == forma and (PD > 0).all() and (PL >= 0).all() and sob >= 0, 'tabla de cargas')
    exige(vx >= c1 / 2 - 1e-9 and vy >= c2 / 2 - 1e-9 and min(sx) > c1 and min(sy) > c2, 'columnas dentro de la losa')
    fc, fy, rec, db = v2.materiales(d, h)
    fcc, recs, dbs = d.get('fcColumna', fc), d.get('recubrimientoSuperior', 50), d.get('diametroSuperior', db)
    barra, malla, Df = d.get('largoBarra', 12), d.get('malla', 0.5), d.get('Df', h)
    exige(fcc > 0 and recs > 0 and 10 <= dbs <= 32 and 0.1 <= malla <= 1 and Df >= h, 'rango')
    ex, ey = np.r_[vx, vx + np.cumsum(sx)], np.r_[vy, vy + np.cumsum(sy)]
    A, B = float(ex[-1] + vx), float(ey[-1] + vy)
    X, Y = lineas(ex, c1, A, malla), lineas(ey, c2, B, malla)
    exige(len(X) * len(Y) <= 2600, 'malla demasiado fina')
    dm = {'inferior': (h * 1000 - rec - db / 2, h * 1000 - rec - 1.5 * db), 'superior': (h * 1000 - recs - dbs / 2, h * 1000 - recs - 1.5 * dbs)}
    exige(min(min(v) for v in dm.values()) > 0, 'altura')

    def nodal(P):
        F = np.zeros((len(X), len(Y)))
        for j, y in enumerate(ey):
            for i, x in enumerate(ex):
                p, q = int(np.argmin(abs(X - x))), int(np.argmin(abs(Y - y)))
                ax, ay = (X[p + 1] - X[p - 1]) if 0 < p < len(X) - 1 else 0, (Y[q + 1] - Y[q - 1]) if 0 < q < len(Y) - 1 else 0
                assert abs(ax - c1) < 1e-6 and abs(ay - c2) < 1e-6
                for a, wa in ((-1, .25), (0, .5), (1, .25)):
                    for b, wb in ((-1, .25), (0, .5), (1, .25)):
                        F[p + a, q + b] += P[j][i] * wa * wb
        return F
    E = 4700 * math.sqrt(fc) * 1000
    FD, FL = nodal(PD), nodal(PL)
    (uD, uL), At, _ = placa(X, Y, h, E, k, [FD, FL])
    fijo = gc * h + sob
    q = k * (uD[0] + uL[0]) + fijo
    Ps = PD + PL
    P = Ps.sum()
    xr, yr = (Ps.sum(0) * ex).sum() / P, (Ps.sum(1) * ey).sum() / P
    e1, e2 = xr - A / 2, yr - B / 2
    giro = 6 * abs(e1) / A + 6 * abs(e2) / B
    r = dict(A=A, B=B, nodosX=len(X), nodosY=len(Y), E=E, carga=P, peso=fijo * A * B, qmax=q.max(), qmin=q.min(), cumplePresion=q.max() <= qadm,
             contactoTotal=q.min() >= 0, asientoMax=1000 * q.max() / k, asientoMin=1000 * q.min() / k,
             rigida=dict(ex=e1, ey=e2, qmax=P / A / B * (1 + giro) + fijo, qmin=P / A / B * (1 - giro) + fijo))
    combos = [(fd * uD[0] + fl * uL[0], fd * uD[1] + fl * uL[1], fd * FD + fl * FL, fd * PD + fl * PL) for _, fd, fl in v2.COMBOS]

    # flexión por fajas: promedio del momento con la torsión sumada, fuera de las columnas
    amin = v1.cuantia_minima(fy) * 1e6 * h / 2                            # la mitad del mínimo por cara (C.15.10.4)
    tope = min(3000 * h, 450)
    mom = {}
    for eje in (0, 1):
        s, t, es, et, c, lt = (X, Y, ex, ey, c1, B) if eje == 0 else (Y, X, ey, ex, c2, A)
        libres = [n for n, x in enumerate(s) if min(abs(x - es)) >= c / 2 - 1e-6]
        for nombre, a, b in fajas(et, lt):
            for _, M, _, _ in combos:
                m = M if eje == 0 else M.transpose(1, 0, 2)
                for cara, sg in (('inferior', 1), ('superior', -1)):
                    v = max(integral(t, np.maximum(0, sg * m[n, :, eje] + abs(m[n, :, 2])), a, b) / (b - a) for n in libres)
                    clave = (cara, 'XY'[eje], nombre)
                    mom[clave] = max(mom.get(clave, 0), v)
    r['armado'] = {}
    for (cara, eje, nombre), Mu in mom.items():
        D, dd = (db, dm[cara]['XY'.index(eje)]) if cara == 'inferior' else (dbs, dm[cara]['XY'.index(eje)])
        req = v1.acero_flexion(Mu, 1000, dd, fc, fy)
        f = dict(Mu=Mu, d=dd, AsReq=req, AsMin=amin, As=None, separacion=None, AsProvisto=None, cumple=False)
        if req is not None:
            As = max(req, amin)
            sep = math.floor(min(1000 * v1.area(D) / As, tope) / 10 + 1e-9) * 10
            if sep > 0:
                f.update(As=As, separacion=sep, AsProvisto=1000 * v1.area(D) / sep, cumple=sep >= D + max(25, D))
            else:
                f.update(As=As)
        r['armado'].setdefault(cara, {}).setdefault(eje, {})[nombre] = f

    # cortante de la losa entera, a d de las caras
    r['cortante'] = {}
    for eje in (0, 1):
        s, es, c, ancho, dd = (X, ex, c1, B, dm['inferior'][0]) if eje == 0 else (Y, ey, c2, A, dm['inferior'][1])
        dd = min(dd, dm['superior'][eje])
        Vu = 0.0
        bordes = np.r_[s[0], (s[1:] + s[:-1]) / 2, s[-1]]
        for w, _, _, Pu in combos:
            R = (k * w * At).sum(1 - eje)
            ac, cols = np.r_[0, np.cumsum(R)], Pu.sum(eje)
            for x0 in es:
                for x in (x0 - c / 2 - dd / 1000, x0 + c / 2 + dd / 1000):
                    if s[0] < x < s[-1] and min(abs(x - es)) >= c / 2 + dd / 1000 - 1e-6:
                        Vu = max(Vu, abs(np.interp(x, bordes, ac) - cols[es < x].sum()))
        fv = 0.75 * v1.vc_una_direccion(fc, ancho * 1000, dd)
        r['cortante']['XY'[eje]] = dict(Vu=Vu, phiVc=fv, cumple=Vu <= fv)

    # punzonamiento de cada columna, con el perímetro más desfavorable entre interior, borde y esquina
    dp = h * 1000 - rec - db
    beta = max(c1, c2) / min(c1, c2)
    cols = []
    for j, y in enumerate(ey):
        for i, x in enumerate(ex):
            lx, ly = min(x, A - x), min(y, B - y)
            b1, b2 = c1 + dp / 1000, c2 + dp / 1000
            bx, by = i in (0, len(ex) - 1), j in (0, len(ey) - 1)
            # cada opción: (tipo, x libre, y libre)
            op = ([('interior', False, False)] if lx >= b1 / 2 and ly >= b2 / 2 else []) + ([('borde', True, False)] if bx and ly >= b2 / 2 else []) \
                + ([('borde', False, True)] if by and lx >= b1 / 2 else []) + ([('esquina', True, True)] if bx and by else [])
            exige(op, 'sin perímetro')
            mejor = None
            p, q0 = int(np.argmin(abs(X - x))), int(np.argmin(abs(Y - y)))
            for w, _, _, Pu in combos:
                for tipo, fx, fy_ in op:
                    v = perimetro(tipo, (fx, fy_), (lx, ly), (b1, b2), Pu[j][i], k * w[p, q0], dp, fc, beta)
                    if mejor is None or v['vu'] / v['phivc'] > mejor['vu'] / mejor['phivc'] + 1e-12:
                        mejor = dict(v, columna='%s%d' % (chr(65 + i), j + 1))
            mejor['Pu'] = max(c[3][j][i] for c in combos)
            ap = v1.aplastamiento(mejor['Pu'], c1, c2, h, fc, fcc, 2 * lx / c1, 2 * ly / c2)
            mejor.update(cumple=mejor['vu'] <= mejor['phivc'], cumpleAplastamiento=ap['cumple'])
            cols.append(mejor)
    r['columnas'] = cols
    r['pasadores'] = v1.pasadores(d, 0.005 * c1 * c2 * 1e6, h * 1000 - rec, db, fc, fcc, fy)
    r['cumpleAltura'] = dm['inferior'][1] >= 150

    # barras corridas con empalme clase B (C.12.15.1); las superiores llevan 1.3 por altura si hay más de 300 mm debajo
    def linea(largo, D, rc, sup):
        psi = 1.3 if sup and h * 1000 - recs - dbs > 300 else 1.0
        emp = max(300.0, 1.3 * psi * fy * D / ((2.1 if D <= 20 else 1.7) * v1.raiz(fc)))
        util = largo * 1000 - 2 * rc
        exige(barra * 1000 > emp, 'barra comercial')
        n = max(0, v1.techo((util - barra * 1000) / (barra * 1000 - emp)))
        return dict(empalme=emp, cantidad=n, largo=(util + n * emp) / 1000)
    r['barras'] = {c: {'X': linea(A, D, rc, c == 'superior'), 'Y': linea(B, D, rc, c == 'superior')}
                   for c, D, rc in (('inferior', db, rec), ('superior', dbs, recs))}
    r['cumple'] = all([r['cumplePresion'], r['contactoTotal'], r['cumpleAltura'], r['pasadores']['cumple'],
                       all(f['cumple'] for a in r['armado'].values() for b in a.values() for f in b.values()),
                       all(v['cumple'] for v in r['cortante'].values()), all(c['cumple'] and c['cumpleAplastamiento'] for c in cols)])
    return r


def nativo(x):
    if isinstance(x, dict):
        return {k: nativo(v) for k, v in x.items()}
    if isinstance(x, list):
        return [nativo(v) for v in x]
    return x.item() if isinstance(x, np.generic) else x


def referencia(d):
    try:
        return nativo(losa(d))
    except (v1.Invalido, KeyError, TypeError, ValueError, ZeroDivisionError):
        return None


BASE = dict(sx=[5.0, 5.0], sy=[4.5, 4.5], vx=0.8, vy=0.8, h=0.55, cx=0.4, cy=0.4, k=20000, qadm=120, sobrecarga=5, Df=1.0,
            PD=[[300, 450, 300], [450, 700, 450], [300, 450, 300]], PL=[[100, 160, 100], [160, 250, 160], [100, 160, 100]],
            fc=21, fy=420, recubrimiento=75, recubrimientoSuperior=50, diametro=16, diametroSuperior=16, diametroPasador=16, largoBarra=12, malla=0.5)


def casos():
    c = []

    def add(i, **k):
        d = dict(BASE, **k)
        c.append(dict(id='losa-' + i, tipo='losaCimentacion', datos={q: v for q, v in d.items() if v is not None}))
    uno = dict(sx=[4.5], sy=[4.0], PD=[[250, 300], [250, 300]], PL=[[80, 120], [80, 120]], vx=0.7, vy=0.7)
    add('base')
    add('minimos', sobrecarga=None, Df=None, recubrimiento=None, recubrimientoSuperior=None, diametro=None, diametroSuperior=None,
        diametroPasador=None, largoBarra=None, malla=None)
    add('cuatro', **uno)
    for i, k in (('blanda', dict(k=5000)), ('dura', dict(k=90000)), ('despegue', dict(k=150000, h=0.35, sobrecarga=0)), ('delgada', dict(h=0.3)),
                 ('gruesa', dict(h=0.9)), ('presion', dict(qadm=60)), ('lindero', dict(vx=0.2)), ('esquina', dict(vx=0.2, vy=0.2)),
                 ('columna', dict(cx=0.6, cy=0.3)), ('barras', dict(diametro=20, diametroSuperior=12)), ('fy500', dict(fy=500)),
                 ('fy280', dict(fy=280)), ('debil', dict(fcColumna=17)), ('malla', dict(malla=0.8)), ('larga', dict(vx=1.5)),
                 ('excentrica', dict(PD=[[300, 450, 600], [450, 700, 900], [300, 450, 600]])), ('sinViva', dict(PL=[[0] * 3] * 3)),
                 ('mal-tabla', dict(PD=[[300, 450], [450, 700]])), ('mal-cero', dict(PD=[[0, 450, 300], [450, 700, 450], [300, 450, 300]])),
                 ('mal-viva', dict(PL=[[-1, 160, 100], [160, 250, 160], [100, 160, 100]])), ('mal-borde', dict(vx=0.1)), ('mal-luz', dict(sx=[0.3, 5])),
                 ('mal-k', dict(k=0)), ('mal-df', dict(Df=0.3)), ('mal-fc', dict(fc=14)), ('mal-malla', dict(malla=2)), ('mal-altura', dict(h=0.08)),
                 ('mal-barra', dict(largoBarra=0.5))):
        add(i, **k)
    rnd = random.Random(209)
    for i in range(24):
        nx, ny = rnd.choice([1, 2, 3]), rnd.choice([1, 2])
        P = rnd.choice([150, 300, 500])
        PD = [[round(P * rnd.uniform(0.7, 1.4)) for _ in range(nx + 1)] for _ in range(ny + 1)]
        add('az-%02d' % i, sx=[rnd.choice([3.5, 4.2, 5.0]) for _ in range(nx)], sy=[rnd.choice([3.5, 4.0, 4.8]) for _ in range(ny)], PD=PD,
            PL=[[round(0.35 * v) for v in f] for f in PD], vx=rnd.choice([0.25, 0.6, 1.0]), vy=rnd.choice([0.25, 0.6, 1.0]),
            h=rnd.choice([0.4, 0.55, 0.7]), k=rnd.choice([10000, 20000, 40000]), qadm=rnd.choice([80, 120, 180]), malla=rnd.choice([0.6, 0.8]),
            fc=rnd.choice([21, 25]), diametroPasador=rnd.choice([12, 16]))
    return c


def autoprueba():
    def igual(n, a, b, tol=1e-6):
        if abs(a - b) > tol * max(1e-9, abs(b)):
            falla('autoprueba %s: %.6g, esperado %.6g' % (n, a, b))
    # placa indefinida con carga puntual: w0 = P·l²/(8·D), con l = (D/k)^¼
    h, E, k, c = 0.5, 4700 * math.sqrt(21) * 1000, 30000, 0.1
    D = E * h ** 3 / 12 / (1 - NU ** 2)
    l = (D / k) ** 0.25
    X = lineas([6 * l], c, 12 * l, 0.5 * l)
    i = int(np.argmin(abs(X - 6 * l)))
    F = np.zeros((len(X), len(X)))
    for a, wa in ((-1, .25), (0, .5), (1, .25)):
        for b, wb in ((-1, .25), (0, .5), (1, .25)):
            F[i + a, i + b] = 1000 * wa * wb
    ((w, M),), At, _ = placa(X, X, h, E, k, [F])
    igual('Westergaard', w[i, i], 1000 * l * l / 8 / D, 0.006)
    igual('equilibrio', k * (w * At).sum(), 1000, 1e-5)
    # losa muy rígida sobre suelo muy blando: la presión es la de la hipótesis rígida
    r = losa(dict(BASE, h=1.5, Df=2, k=100, PD=[[300, 450, 360], [450, 700, 540], [300, 450, 360]]))
    igual('rígida máx', r['qmax'], r['rigida']['qmax'], 0.01)
    igual('rígida mín', r['qmin'], r['rigida']['qmin'], 0.01)
    # a mano: A = 11.6; B = 10.6; P = 3700 + 1190 + 100; fajas de columnas de 0.8 + 1.25 y 2.5 m
    b = losa(BASE)
    igual('A', b['A'], 11.6)
    igual('carga', b['carga'], sum(map(sum, BASE['PD'])) + sum(map(sum, BASE['PL'])))
    igual('faja', fajas([0.8, 5.8, 10.8], 11.6)[0][2], 2.05)
    igual('fajas', sum(y - x for _, x, y in fajas([0.8, 5.8, 10.8], 11.6)), 11.6)


def cantidad(ref, d, cara, eje):
    """Barras de todas las fajas en una dirección: techo(ancho/separación) por faja, más la de cierre."""
    lt = ref['B'] if eje == 'X' else ref['A']
    es = np.r_[d['vy'], d['vy'] + np.cumsum(d['sy'])] if eje == 'X' else np.r_[d['vx'], d['vx'] + np.cumsum(d['sx'])]
    return sum(v1.techo(1000 * (b - a) / ref['armado'][cara][eje][n]['separacion']) for n, a, b in fajas(es, lt)) + 1


def documentos(tmp, refs, cs):
    import ezdxf
    import validar_planos_zapata as p1
    lista = [dict(c, proyecto='Edificio de prueba') for c in cs if c['id'] in ('losa-base', 'losa-cuatro', 'losa-presion')]
    ent, carpeta = os.path.join(tmp, 'planos.json'), os.path.join(tmp, 'planos')
    json.dump(lista, open(ent, 'w'))
    p = vm.node('planos_zapata.js', ent, carpeta)
    if p.returncode:
        return falla('planos_zapata.js: ' + (p.stderr or p.stdout)[-300:])
    for c in lista:
        d, ref, i = c['datos'], refs[c['id']], c['id']
        por = {f[0]: f for f in list(csv.reader(open(os.path.join(carpeta, i + '-aceros.csv'), encoding='utf-8-sig')))[1:] if f}
        nc = len(ref['columnas'])
        ps = p1.fila_pasadores('Pasadores', ref['pasadores'])
        esperadas = [('Pasadores', ps[1], ps[2] * nc, ps[3])]
        for cara, D in (('inferior', d['diametro']), ('superior', d['diametroSuperior'])):
            for eje in 'XY':
                esperadas.append(('%s · %s' % (cara.capitalize(), eje), D, cantidad(ref, d, cara, eje), ref['barras'][cara][eje]['largo']))
        for pos, db, n, lg in esperadas:
            v = [float(x) for x in por.get(pos, [''])[1:] if re.fullmatch(r'-?\d+(\.\d+)?', x)]
            if not any(abs(x - db) < 1e-6 for x in v) or not any(abs(x - n) < 1e-6 for x in v) or not any(abs(x - lg) < 0.011 for x in v):
                falla('%s: «%s» debe ser %d Ø%g de %.2f m; dice %s' % (i, pos, n, db, lg, por.get(pos)))
        doc = ezdxf.readfile(os.path.join(carpeta, i + '-zapata.dxf'))
        if doc.audit().errors:
            falla(i + ': el DXF tiene errores de auditoría')
        tx = ' | '.join(e.dxf.text if e.dxftype() == 'TEXT' else e.text for e in doc.modelspace() if e.dxftype() in ('TEXT', 'MTEXT')).lower()
        for t in ('PLANTA', 'CORTE A-A', 'VISTA ISOMÉTRICA', 'Cumple' if ref['cumple'] else 'No cumple', '%.2f' % ref['A'], '%.2f' % ref['B'],
                  '%.2f' % d['h'], 'Ø%d' % d['diametro'], 'c/%g cm' % (ref['armado']['inferior']['X']['columnas']['separacion'] / 10),
                  'c/%g cm' % (ref['armado']['superior']['X']['central']['separacion'] / 10)):
            if t.lower() not in tx and t.replace('c/', 'c/ ') not in tx:
                falla('%s: falta en la lámina «%s»' % (i, t))
    p = vm.node('memorias_zapata.js')
    if p.returncode:
        return falla('memorias_zapata.js: ' + (p.stderr or p.stdout)[-300:])
    ruta = os.path.join(AQUI, 'salida', 'memorias_zapata')
    hay = sorted(x[:-5] for x in os.listdir(ruta) if x.startswith('losa') and x.endswith('.html'))
    if len(hay) < 3:
        falla('se esperan al menos tres memorias losa-*')
    for i in hay:
        html = open(os.path.join(ruta, i + '.html'), encoding='utf-8').read()
        caso = json.load(open(os.path.join(ruta, i + '.json'), encoding='utf-8'))
        ref = referencia(caso['entrada'])
        if ref is None:
            falla(i + ': la referencia rechaza los datos')
            continue
        comparar(i, caso['resultado'], ref)
        d, sen = caso['entrada'], caso.get('sensibilidad') or []
        if [round(x.get('k', 0) / d['k'], 3) for x in sen] != [0.5, 1, 2]:
            falla(i + ': la sensibilidad lleva k/2, k y 2k')
        for x in sen:
            o = referencia(dict(d, k=x['k']))
            for c, v in dict(qmax=o['qmax'], qmin=o['qmin'], asientoMax=o['asientoMax'],
                             MuInferior=max(f['Mu'] for e in o['armado']['inferior'].values() for f in e.values()),
                             MuSuperior=max(f['Mu'] for e in o['armado']['superior'].values() for f in e.values())).items():
                if not v1.cerca(x.get(c), v, 0.005, 0.01):
                    falla('%s: sensibilidad %s con k = %g es %s, esperado %.4g' % (i, c, x['k'], x.get(c), v))
        for t in ('C.15.10.3', 'C.15.10.4', 'C.11.11.7', 'C.12.15.1', 'C.8.5.1', 'balasto', 'hipótesis', 'estudio geotécnico', 'FRAVA Zapata v'):
            if t.lower() not in html.lower():
                falla('%s: falta en la memoria «%s»' % (i, t))
        for v in (caso['resultado']['qmax'], caso['resultado']['rigida']['qmax'], caso['resultado']['armado']['inferior']['X']['columnas']['Mu']):
            if not any('%.*f' % (k, v) in html for k in (0, 1, 2)):
                falla('%s: falta en la memoria el valor %.2f' % (i, v))
        for t in (caso['resultado'].get('notas') or ['—sin notas—']) + (caso['resultado'].get('avisos') or []):
            if t not in html:
                falla('%s: falta en la memoria «%s»' % (i, t[:60]))


def comparar(i, a, ref):
    """La separación se redondea a 10 mm: si el acero cae junto a un salto, se acepta el escalón vecino."""
    for c, x in ref['armado'].items():
        for e, y in x.items():
            for n, f in y.items():
                try:
                    g = a['armado'][c][e][n]
                except (KeyError, TypeError):
                    continue
                if f['separacion'] and g.get('separacion') and abs(g['separacion'] - f['separacion']) == 10:
                    D = math.sqrt(4 * f['AsProvisto'] * f['separacion'] / 1000 / math.pi)
                    s = 1000 * v1.area(D) / f['As']
                    if abs(s - max(g['separacion'], f['separacion'])) < 0.006 * s:
                        f.update(separacion=g['separacion'], AsProvisto=1000 * v1.area(D) / g['separacion'])
    vm.comparar(i, a, {k: v for k, v in ref.items() if k != 'columnas'},
                vm.al_limite(ref) or any(v1.cerca(c['vu'], c['phivc'], 0.01) for c in ref['columnas']))
    cols = a.get('columnas') or []
    if [c.get('columna') for c in cols] != [c['columna'] for c in ref['columnas']]:
        return falla(i + '.columnas: se esperan en orden A1, B1, …, A2, B2, …')
    for x, y in zip(cols, ref['columnas']):
        limite = vm.al_limite(y) or v1.cerca(y['vu'], y['phivc'], 0.01)
        if x.get('tipo') != y['tipo'] and v1.cerca((x.get('vu') or 0) / (x.get('phivc') or 1), y['vu'] / y['phivc'], 0.01, 0.005):
            y = {k: v for k, v in y.items() if k not in ('tipo', 'bo', 'Vu', 'Mx', 'My', 'vu', 'phivc')}        # dos perímetros empatan
        vm.comparar('%s.%s' % (i, y['columna']), x, y, limite)


def main():
    autoprueba()
    cs = casos()
    refs = {c['id']: referencia(c['datos']) for c in cs}
    buenos = [c for c in cs if refs[c['id']]]
    print('%d casos (%d válidos); cumplen %d' % (len(cs), len(buenos), sum(bool(refs[c['id']]['cumple']) for c in buenos)))
    for c in cs:
        if ('mal-' in c['id']) == bool(refs[c['id']]):
            falla(c['id'] + ': la referencia no da lo previsto')
    if os.path.exists(os.path.join(APP, 'src', 'calc', 'losaCimentacion.js')):
        costos = [dict(id='costo-' + c['id'], tipo='costos-diseno', datos=dict(origen='losaCimentacion', datos=c['datos'])) for c in buenos[:8]]
        with tempfile.TemporaryDirectory() as tmp:
            ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
            json.dump(cs + costos, open(ent, 'w'))
            p = vm.node('casos_zapata.js', ent, sal)
            if p.returncode or not os.path.exists(sal):
                falla('casos_zapata.js: ' + (p.stderr or p.stdout)[-300:])
            else:
                salida = {x['id']: x for x in json.load(open(sal))}
                for c in cs:
                    x, ref = salida.get(c['id'], {}), refs[c['id']]
                    if ref is None:
                        if x.get('ok') or not x.get('errores'):
                            falla(c['id'] + ': la app debe rechazar el caso con un mensaje')
                    elif not x.get('ok'):
                        falla('%s: la app lo rechaza: %s' % (c['id'], x.get('errores')))
                    else:
                        comparar(c['id'], x['resultado'], ref)
                for c in costos:
                    x, d, ref = salida.get(c['id'], {}), c['datos']['datos'], refs[c['id'][6:]]
                    if not x.get('ok'):
                        falla('%s: %s' % (c['id'], x.get('errores')))
                        continue
                    partidas = {q['clave']: q['cantidad'] for q in x['resultado']['partidas']}
                    for k, v in dict(hormigon=ref['A'] * ref['B'] * d['h'], encofrado=2 * (ref['A'] + ref['B']) * d['h'],
                                     excavacion=ref['A'] * ref['B'] * d.get('Df', d['h'])).items():
                        if not v1.cerca(partidas.get(k), v, 0.001, 0.001):
                            falla('%s.%s = %s, esperado %.4f' % (c['id'], k, partidas.get(k), v))
                documentos(tmp, refs, cs)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
