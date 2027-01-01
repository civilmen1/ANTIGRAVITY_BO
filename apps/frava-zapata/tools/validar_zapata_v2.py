#!/usr/bin/env python3
"""Validador independiente de FRAVA Zapata versión 2 (tarea 115): zapata combinada rectangular y cabezal de pilotes.
Lo escribe Claude; Codex no lo modifica.

Fuentes: `codex/fuentes/zapata.md` y `codex/fuentes/v2-hormigon.md` §9 (NSR-10 C.15; ACI 318-08 según ese texto).
La norma no da procedimiento para la zapata combinada (C.15.10.1 y C.15.10.3): aquí se resuelve por estática, con la
hipótesis de zapata rígida y presión lineal. El cabezal se resuelve como cuerpo rígido, con el método seccional que
C.15.5.3 permite (C.11.11 y C.15.5.4). La capacidad del pilote la da el estudio geotécnico: es un dato.
Unidades: kN, kN·m, m, kPa; f'c y fy en MPa; recubrimiento, diámetro de barra y empotramiento en mm.

Contrato: `node tools/casos_zapata.js entrada.json salida.json`, tipos 'combinada' y 'cabezal'.
Uso: python3 tools/validar_zapata_v2.py [--solo-referencia]   → termina con «N fallas».
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import validar_zapata as v1  # noqa: E402

exige, Invalido, techo, falla, fallas = v1.exige, v1.Invalido, v1.techo, v1.falla, v1.fallas
COMBOS = v1.COMBOS


def armado(Mu, b, dd, h, fc, fy, rec, db):
    """Acero para Mu (kN·m) en un ancho b (m), con el mínimo de C.7.12.2 (C.15.10.4 y C.10.5.4) y s ≤ mín(3h, 450)."""
    amin = v1.cuantia_minima(fy) * b * 1000 * h * 1000
    req = v1.acero_flexion(Mu, b * 1000, dd, fc, fy) if Mu > 0 else 0.0
    if req is None:
        return dict(Mu=Mu, AsReq=None, AsMin=amin, As=None, barras=None, separacion=None, cumple=False)
    As = max(req, amin)
    util = b * 1000 - 2 * rec - db
    n = max(techo(As / (math.pi * db ** 2 / 4)), techo(util / min(3 * h * 1000, 450)) + 1, 2)
    return dict(Mu=Mu, AsReq=req, AsMin=amin, As=As, barras=n, separacion=util / (n - 1), cumple=True)


def materiales(d, h):
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    rec, db = d.get('recubrimiento', 75), d.get('diametro', 16)
    exige(17 <= fc <= 70 and 280 <= fy <= 550 and 10 <= db <= 32 and rec > 0, 'material fuera de rango')
    return fc, fy, rec, db


# ---------------------------------------------------------------- zapata combinada rectangular, dos columnas
def combinada(d):
    L, B, h = d['L'], d['B'], d['h']
    a1, s = d['a1'], d['s']                       # eje de la columna 1 al borde izquierdo; separación entre ejes
    c1x, c1y, c2x, c2y = d['c1x'], d['c1y'], d['c2x'], d['c2y']
    PD1, PL1, PD2, PL2 = d['PD1'], d.get('PL1', 0), d['PD2'], d.get('PL2', 0)
    qadm = d['qadm']
    Df, gs, gc = d.get('Df', h), d.get('gammaSuelo', 18), d.get('gammaHormigon', 24)
    for v in (L, B, h, a1, s, c1x, c1y, c2x, c2y, PD1, PD2, qadm, gs, gc):
        exige(v > 0, 'los datos deben ser positivos')
    fc, fy, rec, db = materiales(d, h)
    exige(PL1 >= 0 and PL2 >= 0 and Df >= h, 'cargas vivas no negativas y Df no menor que h')
    x1, x2 = a1, a1 + s
    exige(x1 - c1x / 2 >= -1e-9 and x2 + c2x / 2 <= L + 1e-9, 'las columnas no caben en el largo')
    exige(x1 + c1x / 2 < x2 - c2x / 2, 'las columnas se traslapan')
    dL, dT, dm = h * 1000 - rec - db / 2, h * 1000 - rec - 1.5 * db, h * 1000 - rec - db
    exige(dT > 0, 'la altura no alcanza')
    exige(max(c1y, c2y) + dm / 1000 < B, 'zapata demasiado angosta para el punzonamiento: fuera de alcance')

    # servicio
    W = gc * B * L * h + gs * (B * L - c1x * c1y - c2x * c2y) * (Df - h)
    Ps = PD1 + PL1 + PD2 + PL2
    xr = ((PD1 + PL1) * x1 + (PD2 + PL2) * x2) / Ps
    e = xr - L / 2
    Pt = Ps + W
    et = Ps * e / Pt
    total = abs(et) <= L / 6 + 1e-12
    exige(total, 'la resultante sale del tercio central: alargue la zapata')
    qmax = Pt / (B * L) * (1 + 6 * abs(et) / L)
    qmin = Pt / (B * L) * (1 - 6 * abs(et) / L)
    r = dict(W=W, Ptotal=Pt, xResultante=xr, excentricidad=e, LIdeal=2 * xr, qmax=qmax, qmin=qmin,
             cumplePresion=qmax <= qadm, dL=dL, dT=dT, d=dm)

    # resistencia: envolvente de las combinaciones
    secV = [x for x in (x1 - c1x / 2 - dL / 1000, x1 + c1x / 2 + dL / 1000, x2 - c2x / 2 - dL / 1000,
                        x2 + c2x / 2 + dL / 1000) if 0 < x < L]
    secV = [x for x in secV if not (x1 + c1x / 2 < x < x2 - c2x / 2) or
            (x1 + c1x / 2 + dL / 1000 <= x2 - c2x / 2 - dL / 1000 + 1e-9)]
    caras = [x1 - c1x / 2, x1 + c1x / 2, x2 - c2x / 2, x2 + c2x / 2]
    Mcara = [0.0] * 4                       # tracción abajo en las caras exteriores y arriba en las interiores
    env = dict(Mpos=0.0, Mneg=0.0, Vu=0.0)
    punz = [dict(Vu=0.0), dict(Vu=0.0)]
    trans = [0.0, 0.0]
    Pu = [0.0, 0.0]
    combo, qumax = '', 0.0
    for nom, fd, fl in COMBOS:
        P1, P2 = fd * PD1 + fl * PL1, fd * PD2 + fl * PL2
        R = P1 + P2
        eu = (P1 * x1 + P2 * x2) / R - L / 2
        exige(abs(eu) <= L / 6 + 1e-12, 'la resultante mayorada sale del tercio central')
        q0 = R / (B * L) * (1 - 6 * eu / L)
        q1 = R / (B * L) * (1 + 6 * eu / L)
        w0, k = B * q0, B * (q1 - q0) / L

        def q(x):
            return q0 + (q1 - q0) * x / L

        def V(x, lado=1):                  # lado = −1: justo a la izquierda de la carga puntual
            v = w0 * x + k * x ** 2 / 2
            for P, xc in ((P1, x1), (P2, x2)):
                if x > xc or (x == xc and lado > 0):
                    v -= P
            return v

        def M(x):                          # positivo = tracción abajo
            return w0 * x ** 2 / 2 + k * x ** 3 / 6 - P1 * max(0.0, x - x1) - P2 * max(0.0, x - x2)

        # momentos: caras de las columnas y punto de cortante nulo entre columnas
        pts = [x1 - c1x / 2, x1 + c1x / 2, x2 - c2x / 2, x2 + c2x / 2]
        if abs(k) < 1e-12:
            x0 = P1 / w0
        else:
            x0 = (-w0 + math.sqrt(max(0.0, w0 ** 2 + 2 * k * P1))) / k
        if x1 < x0 < x2:
            pts.append(x0)
        ms = [M(x) for x in pts]
        env['Mpos'] = max(env['Mpos'], *ms)
        env['Mneg'] = max(env['Mneg'], *[-m for m in ms])
        Mcara = [max(m, sg * M(x)) for m, sg, x in zip(Mcara, (1, -1, -1, 1), caras)]
        env['Vu'] = max([env['Vu']] + [abs(V(x)) for x in secV])
        for i, (P, xc, cx, cy) in enumerate(((P1, x1, c1x, c1y), (P2, x2, c2x, c2y))):
            Pu[i] = max(Pu[i], P)
            izq, der = xc - cx / 2 - dm / 2000, xc + cx / 2 + dm / 2000
            b2 = cy + dm / 1000
            borde = izq < 0 or der > L
            izq, der = max(0.0, izq), min(L, der)
            b1 = der - izq
            bo = ((2 * b1 + b2) if borde else 2 * (b1 + b2)) * 1000
            Vp = max(0.0, P - q((izq + der) / 2) * b1 * b2)
            if Vp >= punz[i]['Vu']:
                beta = max(cx, cy) / min(cx, cy)
                punz[i] = dict(bo=bo, borde=borde, Vu=Vp,
                               phiVc=0.75 * v1.vc_punzonamiento(fc, bo, dm, beta, 30 if borde else 40))
            trans[i] = max(trans[i], P / B * ((B - cy) / 2) ** 2 / 2)
        if max(q0, q1) > qumax:
            qumax, combo = max(q0, q1), nom
    r.update(combinacion=combo, qu=qumax, Pu1=Pu[0], Pu2=Pu[1])
    pvc = 0.75 * v1.vc_una_direccion(fc, B * 1000, dL)
    r['cortante'] = dict(Vu=env['Vu'], phiVc=pvc, cumple=env['Vu'] <= pvc)
    for i in (0, 1):
        punz[i]['cumple'] = punz[i]['Vu'] <= punz[i]['phiVc']
        r['punzonamiento%d' % (i + 1)] = punz[i]
    r['longitudinalInferior'] = armado(env['Mpos'], B, dL, h, fc, fy, rec, db)
    r['longitudinalSuperior'] = armado(env['Mneg'], B, dL, h, fc, fy, rec, db)
    # franjas transversales bajo cada columna: ancho = cx + d, limitado por los bordes (hipótesis declarada; editable)
    for i, (xc, cx) in enumerate(((x1, c1x), (x2, c2x))):
        bt = d.get('franja%d' % (i + 1))
        if bt is None:
            bt = min(L, xc + cx / 2 + dm / 2000) - max(0.0, xc - cx / 2 - dm / 2000)
        exige(cx <= bt + 1e-9 <= L + 2e-9, 'ancho de franja transversal fuera de rango')
        t = armado(trans[i], bt, dT, h, fc, fy, rec, db)
        t['ancho'] = bt
        r['transversal%d' % (i + 1)] = t
    r['transversalMinimo'] = v1.cuantia_minima(fy) * 1000 * h * 1000                  # mm² por metro, fuera de las franjas
    r['cumpleAltura'] = dT >= 150
    # tarea 190: unión con cada columna y anclaje de las barras
    fcc = d.get('fcColumna', fc)
    exige(fcc > 0, 'f\'c de la columna positivo')
    nuevos = []
    for i, (xc, cx, cy) in enumerate(((x1, c1x, c1y), (x2, c2x, c2y))):
        n = str(i + 1)
        r['aplastamiento' + n] = v1.aplastamiento(Pu[i], cx, cy, h, fc, fcc, 2 * min(xc, L - xc) / cx, B / cy)
        r['pasadores' + n] = v1.pasadores(d, 0.005 * cx * cy * 1e6, h * 1000 - rec, db, fc, fcc, fy)
        t = r['transversal' + n]
        r['anclajeTransversal' + n] = v1.anclaje(t['AsReq'], t['barras'], (B - cy) * 500 - rec, db, h, rec, fc, fy)
        nuevos += ['aplastamiento' + n, 'pasadores' + n, 'anclajeTransversal' + n]
    simple = 0.60 * 0.42 * v1.raiz(fc) * B * (h - 0.05) ** 2 / 6 * 1000 if h >= 0.2 else 0     # kN·m (C.22.5.1, C.9.3.5 y C.22.4.7)
    disp = [caras[0], caras[1], L - caras[2], L - caras[3]]
    for nombre, c in (('anclajeInferior1', 0), ('anclajeSuperior1', 1), ('anclajeSuperior2', 2), ('anclajeInferior2', 3)):
        sup = 'Superior' in nombre
        f = r['longitudinalSuperior' if sup else 'longitudinalInferior']
        a = v1.anclaje(v1.acero_flexion(Mcara[c], B * 1000, dL, fc, fy), f['barras'], disp[c] * 1000 - rec, db, h, rec,
                       fc, fy, sup)
        if Mcara[c] <= simple:
            a.update(tipo='sin acero', cumple=True)
        r[nombre] = dict(a, Mu=Mcara[c])
        nuevos.append(nombre)
    r['momentoSimple'] = simple
    r['cumple'] = all([r[k]['cumple'] for k in nuevos] + [r['cumplePresion'], r['cortante']['cumple'], punz[0]['cumple'], punz[1]['cumple'],
                       r['longitudinalInferior']['cumple'], r['longitudinalSuperior']['cumple'],
                       r['transversal1']['cumple'], r['transversal2']['cumple'], r['cumpleAltura']])
    return r


# ---------------------------------------------------------------- cabezal rectangular sobre pilotes
def fraccion(x, dp):
    """C.15.5.4: parte de la reacción que produce cortante; x = distancia del centro del pilote a la sección, + afuera."""
    return min(1.0, max(0.0, 0.5 + x / dp))


def cabezal(d):
    nx, ny, sx, sy = d['nx'], d['ny'], d.get('sx', 0), d.get('sy', 0)
    borde, dp, h = d['borde'], d['dp'], d['h']
    cx, cy = d['cx'], d['cy']
    emp = d.get('empotramiento', 100)
    PD, PL, Radm = d['PD'], d.get('PL', 0), d['Radm']
    gc = d.get('gammaHormigon', 24)
    exige(nx in (1, 2, 3) and ny in (1, 2, 3) and nx * ny >= 2, 'arreglo de 2 a 9 pilotes en retícula')
    for v in (borde, dp, h, cx, cy, PD, Radm, gc, emp):
        exige(v > 0, 'los datos deben ser positivos')
    exige(PL >= 0, 'PL no puede ser negativa')
    exige((nx == 1 or sx > dp) and (ny == 1 or sy > dp), 'la separación entre pilotes debe superar su diámetro')
    exige(borde >= dp / 2, 'el pilote se sale del cabezal')
    fc, fy, rec, db = materiales(d, h)
    fcp = d.get('fcPilote', fc)
    exige(fcp > 0, 'f\'c del pilote positivo')
    MxD, MxL, MyD, MyL = d.get('MxD', 0), d.get('MxL', 0), d.get('MyD', 0), d.get('MyL', 0)
    exige(nx > 1 or (MxD == 0 and MxL == 0), 'una sola fila no resiste momento en X')
    exige(ny > 1 or (MyD == 0 and MyL == 0), 'una sola fila no resiste momento en Y')
    B, L = (nx - 1) * sx + 2 * borde, (ny - 1) * sy + 2 * borde
    exige(cx < B and cy < L, 'la columna no cabe en el cabezal')
    base = h * 1000 - emp - rec                    # altura sobre el refuerzo inferior (C.15.7)
    dX, dY, dm = base - db / 2, base - 1.5 * db, base - db
    exige(dY > 0, 'la altura no alcanza')
    pil = [((i - (nx - 1) / 2) * sx, (j - (ny - 1) / 2) * sy) for i in range(nx) for j in range(ny)]
    n = len(pil)
    Sx2, Sy2 = sum(x * x for x, _ in pil), sum(y * y for _, y in pil)

    def reacciones(P, Mx, My):
        return [P / n + (Mx * x / Sx2 if Sx2 else 0) + (My * y / Sy2 if Sy2 else 0) for x, y in pil]

    W = gc * B * L * h
    Rs = reacciones(PD + PL + W, MxD + MxL, MyD + MyL)
    Ag = math.pi * (dp * 1000) ** 2 / 4
    r = dict(B=B, L=L, pilotes=n, W=W, Rmax=max(Rs), Rmin=min(Rs), cumpleCapacidad=max(Rs) <= Radm,
             sinTraccion=min(Rs) >= 0, dX=dX, dY=dY, d=dm)
    # resistencia
    dd = dm / 1000
    b1, b2 = cx + dd, cy + dd
    cort = dict(X=0.0, Y=0.0)
    flex = dict(X=0.0, Y=0.0)
    Vpz, Rumax, Pu, combo, demandas = 0.0, 0.0, 0.0, '', []
    for nom, fd, fl in COMBOS:
        P = fd * PD + fl * PL
        Ru = reacciones(P, fd * MxD + fl * MxL, fd * MyD + fl * MyL)
        Pu = max(Pu, P)
        if max(Ru) > Rumax:
            Rumax, combo = max(Ru), nom
        for eje, k, c, de in (('X', 0, cx, dX), ('Y', 1, cy, dY)):
            for sg in (1, -1):
                sec = c / 2 + de / 1000
                cort[eje] = max(cort[eje], sum(R * fraccion(sg * p[k] - sec, dp) for R, p in zip(Ru, pil)))
                flex[eje] = max(flex[eje], sum(R * (sg * p[k] - c / 2) for R, p in zip(Ru, pil) if sg * p[k] > c / 2))
        fuera = [R * fraccion(max(abs(x) - b1 / 2, abs(y) - b2 / 2), dp) for R, (x, y) in zip(Ru, pil)]
        demandas.append((sum(fuera), sum(F * x for F, (x, _) in zip(fuera, pil)), sum(F * y for F, (_, y) in zip(fuera, pil))))
        Vpz = max(Vpz, sum(R * fraccion(max(abs(x) - b1 / 2, abs(y) - b2 / 2), dp) for R, (x, y) in zip(Ru, pil)))
    r.update(combinacion=combo, Pu=Pu, RuMax=Rumax)
    for eje, ancho, de in (('X', L, dX), ('Y', B, dY)):
        pv = 0.75 * v1.vc_una_direccion(fc, ancho * 1000, de)
        r['cortante' + eje] = dict(Vu=cort[eje], phiVc=pv, cumple=cort[eje] <= pv)
        r['flexion' + eje] = armado(flex[eje], ancho, de, h, fc, fy, rec, db)
    bo = 2 * (b1 + b2) * 1000
    pv = 0.75 * v1.vc_punzonamiento(fc, bo, dm, max(cx, cy) / min(cx, cy))
    r['punzonamientoColumna'] = dict(bo=bo, Vu=Vpz, phiVc=pv, cumple=Vpz <= pv)
    # punzonamiento del pilote más cargado (C.11.11.1.2; CR15.5): perímetro circular a d/2, recortado por los bordes
    per = math.pi * (dp + dd)
    if borde >= (dp + dd) / 2:
        bop, alfa, tipo = per, 40, 'interior'
    else:
        # esquina: cuarto de círculo más dos tramos rectos hasta los bordes; con una sola fila, además, la sección
        # recta a todo el ancho del cabezal (2·borde)
        bop, alfa, tipo = min([per, per / 4 + 2 * borde] + ([2 * borde] if min(nx, ny) == 1 else [])), 20, 'recortado'
    enX, enY = nx > 1, ny > 1
    bop *= 1000
    pvp = 0.75 * v1.vc_punzonamiento(fc, bop, dm, 1.0, alfa)
    solape = (enX and sx < dp + dd) or (enY and sy < dp + dd)
    r['punzonamientoPilote'] = dict(bo=bop, tipo=tipo, Vu=Rumax, phiVc=pvp, cumple=Rumax <= pvp, perimetrosSolapados=solape)
    # C.15.5.3: si algún pilote dista del eje de la columna más de 2 veces (h − empotramiento), rige el método seccional
    lejos = max(math.hypot(x, y) for x, y in pil)
    r['metodoSeccionalObligatorio'] = lejos > 2 * (h - emp / 1000)
    # C.15.11.3 (propio de NSR-10): esfuerzo axial en el pilote
    lim_s, lim_u = 0.25 * fcp * Ag / 1000, 0.35 * fcp * Ag / 1000
    r['pilote'] = dict(limiteServicio=lim_s, limiteMayorado=lim_u, cumple=max(Rs) <= lim_s and Rumax <= lim_u)
    r['cumpleAltura'] = base >= 300
    # tarea 190: unión con la columna y anclaje más allá de la cara de la columna
    fcc = d.get('fcColumna', fc)
    exige(fcc > 0, 'f\'c de la columna positivo')
    r['aplastamiento'] = v1.aplastamiento(Pu, cx, cy, h, fc, fcc, B / cx, L / cy)
    r['pasadores'] = v1.pasadores(d, 0.005 * cx * cy * 1e6, base, db, fc, fcc, fy)
    r['traccionUnion'] = v1.traccion_union(d, cx, cy)
    # tarea 210: barras de la columna a tracción y momento que pasa por punzonamiento (pilotes fuera del perímetro)
    r['unionMomento'] = v1.union_momento(d, base, db, B, L) if r['traccionUnion'] else None
    r['punzonamientoMomento'] = v1.punzonamiento_momento(demandas, cx, cy, dm, fc)
    r['cumpleUnion'] = r['punzonamientoMomento']['cumple'] and (r['unionMomento'] is None or r['unionMomento']['cumple'])
    for eje, lado, c in (('X', B, cx), ('Y', L, cy)):
        f = r['flexion' + eje]
        a = v1.anclaje(f['AsReq'], f['barras'], (lado - c) * 500 - rec, db, h, rec, fc, fy)
        if f['Mu'] == 0:
            a.update(tipo='sin acero', cumple=True)
        r['anclaje' + eje] = a
    r['cumple'] = all((r['cumpleUnion'], r['aplastamiento']['cumple'], r['pasadores']['cumple'], r['anclajeX']['cumple'], r['anclajeY']['cumple'],
                       r['cumpleCapacidad'], r['sinTraccion'], r['cortanteX']['cumple'], r['cortanteY']['cumple'],
                       r['punzonamientoColumna']['cumple'], r['punzonamientoPilote']['cumple'],
                       r['flexionX']['cumple'], r['flexionY']['cumple'], r['pilote']['cumple'], r['cumpleAltura']))
    return r


CALC = {'combinada': combinada, 'cabezal': cabezal}


def referencia(caso):
    try:
        return CALC[caso['tipo']](caso['datos'])
    except (Invalido, KeyError, TypeError, ZeroDivisionError):
        return None


# ---------------------------------------------------------------- casos
COMB = dict(L=6.0, B=2.4, h=0.70, a1=0.25, s=4.5, c1x=0.40, c1y=0.40, c2x=0.50, c2y=0.50,
            PD1=500, PL1=300, PD2=800, PL2=500, qadm=200, fc=21, fy=420, recubrimiento=75, diametro=20)
CAB = dict(nx=2, ny=2, sx=1.2, sy=1.2, borde=0.40, dp=0.40, h=0.90, cx=0.50, cy=0.50, empotramiento=100,
           PD=1200, PL=700, Radm=600, fc=25, fy=420, recubrimiento=75, diametro=20)


def casos():
    c = []

    def add(i, tipo, base, **k):
        d = dict(base)
        d.update(k)
        for q in [q for q, v in d.items() if v is None]:
            del d[q]
        c.append(dict(id=i, tipo=tipo, datos=d))

    add('comb-base', 'combinada', COMB)
    add('comb-centrada', 'combinada', COMB, L=6.6, a1=0.25)
    add('comb-interior', 'combinada', COMB, L=7.0, a1=1.2, s=4.5)
    add('comb-iguales', 'combinada', COMB, L=6.0, a1=0.75, PD2=500, PL2=300, c2x=0.40, c2y=0.40)
    add('comb-delgada', 'combinada', COMB, h=0.40)
    add('comb-presion', 'combinada', COMB, qadm=120)
    add('comb-profunda', 'combinada', COMB, Df=1.8)
    add('comb-franja', 'combinada', COMB, franja1=1.0, franja2=1.5)
    add('comb-corta', 'combinada', COMB, s=1.6, L=3.4, a1=0.8, B=3.2)
    add('comb-larga', 'combinada', COMB, L=9.0)
    add('comb-mal-tercio', 'combinada', COMB, L=14.0)
    add('comb-mal-traslape', 'combinada', COMB, s=0.4)
    add('comb-mal-largo', 'combinada', COMB, L=4.5)
    add('comb-mal-angosta', 'combinada', COMB, B=0.9)
    add('comb-fy280', 'combinada', COMB, fy=280)
    add('comb-fy500', 'combinada', COMB, fy=500)
    add('cab-fy280', 'cabezal', CAB, fy=280)
    add('comb-mal-fc', 'combinada', COMB, fc=14)
    add('cab-4', 'cabezal', CAB)
    add('cab-4-momento', 'cabezal', CAB, MxD=120, MxL=80, MyD=60, MyL=30)
    add('cab-2', 'cabezal', CAB, ny=1, sy=None, PD=600, PL=350)
    add('cab-3-linea', 'cabezal', CAB, nx=3, ny=1, sy=None, PD=900, PL=500)
    add('cab-6', 'cabezal', CAB, nx=3, PD=1800, PL=1000, h=1.1)
    add('cab-9', 'cabezal', CAB, nx=3, ny=3, PD=2700, PL=1500, h=1.3)
    add('cab-capacidad', 'cabezal', CAB, Radm=400)
    add('cab-traccion', 'cabezal', CAB, PD=200, PL=50, MxD=300, MxL=200)
    add('cab-delgado', 'cabezal', CAB, h=0.50)
    add('cab-borde-amplio', 'cabezal', CAB, borde=0.90)
    add('cab-pilote-debil', 'cabezal', CAB, fcPilote=17, dp=0.30, Radm=600)
    add('cab-mal-uno', 'cabezal', CAB, nx=1, ny=1)
    add('cab-mal-momento', 'cabezal', CAB, ny=1, sy=None, MyD=50)
    add('cab-mal-separacion', 'cabezal', CAB, sx=0.35)
    add('cab-mal-borde', 'cabezal', CAB, borde=0.15)
    add('cab-mal-columna', 'cabezal', CAB, ny=1, sy=None, cy=0.9)
    add('comb-aplasta', 'combinada', COMB, h=1.2, c1x=0.2, c1y=0.2, a1=1.0, L=7.5)
    add('comb-pasador', 'combinada', COMB, h=0.60, diametroPasador=25)
    add('comb-columna-fuerte', 'combinada', COMB, fcColumna=35)
    add('comb-fc70', 'combinada', COMB, fc=70)
    add('comb-gancho-28', 'combinada', COMB, diametro=28)
    add('cab-aplasta', 'cabezal', CAB, cx=0.25, cy=0.25, h=1.2)
    add('cab-pasador', 'cabezal', CAB, h=0.60, diametroPasador=25)
    add('cab-columna-debil', 'cabezal', CAB, fcColumna=17)
    add('cab-columna-traccion', 'cabezal', CAB, MxD=150, MxL=100)
    add('cab-union-dos', 'cabezal', CAB, MxD=120, MxL=80, MyD=80, MyL=40, PD=700, PL=350)
    add('cab-union-25', 'cabezal', CAB, MxD=150, MxL=100, PD=700, PL=350, diametroPasador=25)
    rnd = random.Random(115)
    for i in range(30):
        s = rnd.choice([3.0, 4.0, 5.0, 6.0])
        a1 = rnd.choice([0.20, 0.25, 0.6, 1.0])
        P1, P2 = rnd.choice([300, 500, 800]), rnd.choice([500, 900, 1300])
        xr = a1 + s * P2 / (P1 + P2)
        add('az-comb-%02d' % i, 'combinada', COMB, a1=a1, s=s, L=round(2 * xr * rnd.choice([0.95, 1.0, 1.08]) + 0.049, 1),
            B=rnd.choice([2.0, 2.5, 3.0, 3.5]), h=rnd.choice([0.5, 0.6, 0.8, 1.0]), PD1=P1, PL1=0.5 * P1, PD2=P2,
            PL2=0.6 * P2, qadm=rnd.choice([150, 200, 300]), fc=rnd.choice([21, 25, 28]), diametro=rnd.choice([16, 20, 25]))
    for i in range(30):
        nx, ny = rnd.choice([(2, 1), (3, 1), (2, 2), (3, 2), (3, 3)])
        dp = rnd.choice([0.30, 0.40, 0.50, 0.60])
        k = dict(nx=nx, ny=ny, dp=dp, sx=3 * dp, sy=(3 * dp if ny > 1 else None), borde=rnd.choice([dp, 1.25 * dp, 0.9]),
                 h=rnd.choice([0.7, 0.9, 1.2, 1.5]), PD=nx * ny * rnd.choice([150, 250, 350]), PL=nx * ny * rnd.choice([80, 150]),
                 Radm=rnd.choice([400, 600, 900]), fc=rnd.choice([21, 25, 30]), diametro=rnd.choice([16, 20, 25]),
                 empotramiento=rnd.choice([75, 100, 150]))
        if rnd.random() < 0.5:
            k.update(MxD=rnd.choice([50, 150]), MxL=rnd.choice([0, 80]))
            if ny > 1:
                k.update(MyD=rnd.choice([0, 100]))
        add('az-cab-%02d' % i, 'cabezal', CAB, **k)
    return c


# ---------------------------------------------------------------- comparación
def casi(a, b):
    return abs(a - b) <= 0.005 * max(abs(a), abs(b), 1e-9)


def al_limite(ref):
    """Verdadero si alguna comprobación queda pegada a su límite: ahí no se comparan los «cumple»."""
    for v in ref.values():
        if isinstance(v, dict) and 'Vu' in v and 'phiVc' in v and casi(v['Vu'], v['phiVc']):
            return True
        if isinstance(v, dict) and v.get('ldh') and (casi(v['disponible'], v['ldh']) or casi(v['disponible'], v.get('ld', 0))):
            return True
    return False


def cmp_dict(etq, a, r, limite, db):
    if not isinstance(a, dict):
        falla('%s: falta el bloque' % etq)
        return
    for k, v in r.items():
        w = a.get(k)
        if isinstance(v, dict):
            cmp_dict('%s.%s' % (etq, k), w, v, limite, db)
        elif v is None:
            if w is not None:
                falla('%s.%s debe ser null' % (etq, k))
        elif isinstance(v, bool):
            if not limite and w is not v:
                falla('%s.%s = %s, esperado %s' % (etq, k, w, v))
        elif isinstance(v, str):
            if w != v and not (k == 'tipo' and limite):
                falla('%s.%s = «%s», esperado «%s»' % (etq, k, w, v))
        elif k == 'barras' and 'ldc' not in r:
            x = r['As'] / (math.pi * db ** 2 / 4)
            if abs(x - round(x)) > 1e-3 and w != v:
                falla('%s.barras = %s, esperado %d' % (etq, w, v))
        elif k == 'separacion':
            if a.get('barras') == r['barras'] and not v1.cerca(w, v):
                falla('%s.separacion = %s, esperado %.5g' % (etq, w, v))
        elif not v1.cerca(w, v):
            falla('%s.%s = %s, esperado %.6g' % (etq, k, w, v))


def autoprueba():
    ok = True

    def igual(n, a, b, rel=0.002):
        nonlocal ok
        if abs(a - b) > rel * abs(b) + 1e-9:
            ok = False
            falla('autoprueba %s: %.6g, esperado %.6g' % (n, a, b))
    # combinada simétrica: dos cargas iguales de 1000 kN mayoradas a 1 m de cada borde, L = 6, B = 2 → w = 333.33 kN/m
    r = combinada(dict(L=6.0, B=2.0, h=0.8, a1=1.0, s=4.0, c1x=0.4, c1y=0.4, c2x=0.4, c2y=0.4, PD1=1000 / 1.4,
                       PD2=1000 / 1.4, qadm=500, fc=21, fy=420, recubrimiento=75, diametro=20))
    igual('excentricidad', r['excentricidad'] + 1, 1)
    igual('LIdeal', r['LIdeal'], 6.0)
    # M en el centro = w·3²/2 − 1000·2 = 1500 − 2000 = −500;  M en la cara exterior (x = 0.8) = 333.33·0.64/2 = 106.67
    igual('Mneg', r['longitudinalSuperior']['Mu'], 500.0)
    igual('Mpos', r['longitudinalInferior']['Mu'], 333.333 * 0.8 ** 2 / 2)
    # cabezal 2×2 con P y momento: R = P/4 ± M/(4·0.6)
    c = cabezal(dict(CAB, PD=1000, PL=0, MxD=240, gammaHormigon=1e-9))
    igual('Rmax', c['Rmax'], 250 + 240 / 2.4)
    igual('Rmin', c['Rmin'], 250 - 240 / 2.4)
    igual('fraccion', fraccion(0.1, 0.4), 0.75)
    igual('B', c['B'], 2.0)
    return ok


def main():
    if not autoprueba():
        print('%d fallas' % len(fallas))
        return 1
    cs = casos()
    refs = {c['id']: referencia(c) for c in cs}
    validos = [c for c in cs if refs[c['id']] is not None]
    print('%d casos (%d válidos, %d inválidos); cumplen %d' % (
        len(cs), len(validos), len(cs) - len(validos), sum(1 for c in validos if refs[c['id']]['cumple'])))
    if '--solo-referencia' in sys.argv:
        print('%d fallas' % len(fallas))
        return 1 if fallas else 0
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'entrada.json'), os.path.join(tmp, 'salida.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(cs, f)
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_zapata.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_zapata.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
            print('%d fallas' % len(fallas))
            return 1
        with open(sal, encoding='utf-8') as f:
            salida = {r['id']: r for r in json.load(f)}
    for caso in cs:
        r, ref = salida.get(caso['id']), refs[caso['id']]
        if r is None:
            falla('%s: sin resultado' % caso['id'])
        elif ref is None:
            if r.get('ok') or not r.get('errores'):
                falla('%s: la app debe rechazar el caso con un mensaje' % caso['id'])
        elif not r.get('ok'):
            falla('%s: la app lo rechaza: %s' % (caso['id'], r.get('errores')))
        else:
            junto = al_limite(ref)
            if 'unionMomento' in ref:
                junto = v1.comparar_union(caso['id'], r.get('resultado') or {}, ref) or junto
                ref = {k: v for k, v in ref.items() if k not in ('unionMomento', 'punzonamientoMomento')}
            cmp_dict(caso['id'], r.get('resultado') or {}, ref, junto, caso['datos'].get('diametro', 16))
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
