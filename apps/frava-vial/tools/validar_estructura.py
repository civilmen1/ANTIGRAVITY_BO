#!/usr/bin/env python3
"""Validador independiente de la estructura de la alcantarilla cajón (tarea 091). Lo escribe Claude; Codex no lo modifica.

Reimplementa desde cero:
  - el marco plano por metro de alcantarilla (método de rigidez, nudos rígidos, ejes de elementos);
  - las cargas DC, EV (con Fe), EH, LS y LL+IM;
  - las combinaciones Resistencia I y Servicio I con su envolvente;
  - el diseño a flexión, el acero mínimo, la temperatura, el cortante sin estribos, la fisuración y la presión sobre el suelo.

Fuentes de cada fórmula: codex/tareas/091-frava-vial-estructura-cajon-lrfd.md (sección «Fuentes»).

Contrato con la app: `node tools/casos_vial.js entrada.json salida.json`.
  - Entrada: lista de casos {id, tipo: 'estructura', datos}.
  - Salida: {id, ok, errores, resultado}.
Uso: python3 tools/validar_estructura.py   (desde apps/frava-vial)
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)

# ---------------------------------------------------------------- constantes con fuente
G = 9.80665
KGCM2_MPA = 10.19716                      # 1 MPa = 10.19716 kg/cm²
EJE_CAMION = 14.52 * G                    # kN, Rodríguez p. 14 (Art. 3.6.1.2.2)
EJE_DELANTERO = 3.63 * G                  # kN
EJE_TANDEM = 11.34 * G                    # kN, Rodríguez p. 14 (Art. 3.6.1.2.3)
VEHICULOS = {
    'camion': [(EJE_DELANTERO, 0.0), (EJE_CAMION, 4.27), (EJE_CAMION, 8.54)],
    'tandem': [(EJE_TANDEM, 0.0), (EJE_TANDEM, 1.20)],
}
M_PRESENCIA = 1.20                        # Rodríguez p. 15, un carril cargado
SEP_RUEDAS = 1.80                         # m, separación transversal de ruedas (Rodríguez p. 14)
LLANTA_PARALELA = 0.254                   # m, 10 in paralelo a la luz (CulvertCalc, Art. 3.6.1.2.5)
LLANTA_PERPENDICULAR = 0.508              # m, 20 in
# Resistencia I (CulvertCalc, Apéndice A): γ máx · η máx y γ mín
GAMMA = {
    'DC': (0.90, 1.25),
    'EV': (0.90, 1.30 * 1.05),
    'EH': (1.00, 1.35 * 1.05),
    'LS': (0.0, 1.75),
    'LL': 1.75,
}
PHI_FLEXION = 0.90
PHI_CORTE = 0.90
BARRAS = [10, 12, 16, 20, 25]             # mm
K_FISURA = 1250000.0 / KGCM2_MPA          # 125 000 kg/cm → mm·MPa (Rodríguez p. 89, Ec. 5.7.3.4-1)
ES = 2.04e6 / KGCM2_MPA                   # MPa (Rodríguez p. 79)


def ec(fc):
    return 15300.0 * math.sqrt(fc * KGCM2_MPA) / KGCM2_MPA   # Rodríguez C5.4.2.4-1 en SI


def normalizar(d):
    datos = {
        'celdas': 1, 'gammaConcreto': 24.0, 'gammaSuelo': 18.83, 'phiSuelo': 30.0, 'fc': 28.0, 'fy': 420.0,
        'compactado': True, 'rellenoGranular': True, 'heq': 0.61, 'gammaE': 1.0, 'qadm': None, 'k': None,
        'recubrimientos': {'losaSuperior': 50, 'muros': 50, 'losaInferiorInterior': 60, 'losaInferiorExterior': 90},
    }
    for clave, valor in d.items():
        if clave == 'recubrimientos':
            datos['recubrimientos'] = {**datos['recubrimientos'], **valor}
        else:
            datos[clave] = valor
    return datos


# ---------------------------------------------------------------- cargas
def cargas(d):
    nc, S, H = d['celdas'], d['luz'], d['altura']
    ts, tb, tw, Hf = d['espesorLosaSuperior'], d['espesorLosaInferior'], d['espesorMuro'], d['relleno']
    gs, gc = d['gammaSuelo'], d['gammaConcreto']
    Lc = S + tw
    Hc = H + (ts + tb) / 2
    Ltot = nc * Lc
    Bc = Ltot + tw
    k = d['k'] if d['k'] is not None else math.tan(math.radians(45 - d['phiSuelo'] / 2)) ** 2
    Fe = min(1 + 0.20 * Hf / Bc, 1.15 if d['compactado'] else 1.40)
    LLDF = 1.15 if d['rellenoGranular'] else 1.0
    IM = max(0.0, 0.33 * (1 - 0.41 * Hf))
    Es_ = LLANTA_PARALELA + LLDF * Hf
    if Hf <= 0.60:
        Eperp = 2.438 + 0.12 * S
        intensidad = lambda P: (P / 2) / Eperp
    else:
        wp = LLANTA_PERPENDICULAR + LLDF * Hf
        Eperp = wp if wp < SEP_RUEDAS else SEP_RUEDAS + wp
        intensidad = lambda P: (P / 2) / wp if wp < SEP_RUEDAS else P / (SEP_RUEDAS + wp)
    zt = Hf + ts / 2
    return {
        'Lc': Lc, 'Hc': Hc, 'Ltot': Ltot, 'Bc': Bc, 'k': k, 'Fe': Fe, 'LLDF': LLDF, 'IM': IM, 'Es': Es_,
        'Eperp': Eperp, 'intensidad': intensidad,
        'DCsup': gc * ts, 'EV': Fe * gs * Hf, 'pEHsup': k * gs * zt, 'pEHinf': k * gs * (zt + Hc),
        'pLS': k * gs * d['heq'],
        'qLLmax': intensidad(EJE_CAMION) / Es_ * (1 + IM) * M_PRESENCIA,
    }


# ---------------------------------------------------------------- marco
class Marco:
    """Marco plano. Elementos de i a j; carga local qy(ξ) como lista de tramos lineales (a, b, qa, qb)."""

    def __init__(self, nudos, elementos, E):
        self.nudos, self.elementos, self.E = nudos, elementos, E

    def geom(self, e):
        (x1, y1), (x2, y2) = self.nudos[e['i']], self.nudos[e['j']]
        L = math.hypot(x2 - x1, y2 - y1)
        return L, (x2 - x1) / L, (y2 - y1) / L

    @staticmethod
    def _integrar(tramos, f):
        total = 0.0
        for a, b, qa, qb in tramos:
            if b <= a:
                continue
            for xg, wg in ((-0.906179845938664, 0.236926885056189), (-0.538469310105683, 0.478628670499366),
                           (0.0, 0.568888888888889), (0.538469310105683, 0.478628670499366),
                           (0.906179845938664, 0.236926885056189)):
                x = (a + b) / 2 + (b - a) / 2 * xg
                q = qa + (qb - qa) * (x - a) / (b - a)
                total += wg * (b - a) / 2 * q * f(x)
        return total

    def fef(self, L, tramos):
        Vi = -self._integrar(tramos, lambda x: (L - x) ** 2 * (L + 2 * x) / L ** 3)
        Mi = -self._integrar(tramos, lambda x: x * (L - x) ** 2 / L ** 2)
        Vj = -self._integrar(tramos, lambda x: x ** 2 * (3 * L - 2 * x) / L ** 3)
        Mj = self._integrar(tramos, lambda x: x ** 2 * (L - x) / L ** 2)
        return [0.0, Vi, Mi, 0.0, Vj, Mj]

    def resolver(self, cargasElem, cargasNudo):
        n = 3 * len(self.nudos)
        K = [[0.0] * n for _ in range(n)]
        F = [0.0] * n
        locales = []
        for idx, e in enumerate(self.elementos):
            L, c, s = self.geom(e)
            A, I = e['t'], e['t'] ** 3 / 12
            EA, EI = self.E * A, self.E * I
            kl = [[0.0] * 6 for _ in range(6)]
            kl[0][0] = kl[3][3] = EA / L
            kl[0][3] = kl[3][0] = -EA / L
            kl[1][1] = kl[4][4] = 12 * EI / L ** 3
            kl[1][4] = kl[4][1] = -12 * EI / L ** 3
            kl[1][2] = kl[2][1] = kl[1][5] = kl[5][1] = 6 * EI / L ** 2
            kl[4][2] = kl[2][4] = kl[4][5] = kl[5][4] = -6 * EI / L ** 2
            kl[2][2] = kl[5][5] = 4 * EI / L
            kl[2][5] = kl[5][2] = 2 * EI / L
            T = [[0.0] * 6 for _ in range(6)]
            for b in (0, 3):
                T[b][b], T[b][b + 1], T[b + 1][b], T[b + 1][b + 1], T[b + 2][b + 2] = c, s, -s, c, 1.0
            tramos = cargasElem.get(idx, [])
            fl = self.fef(L, tramos)
            kg = [[sum(T[a][i] * sum(kl[a][b] * T[b][j] for b in range(6)) for a in range(6)) for j in range(6)]
                  for i in range(6)]
            fg = [sum(T[a][i] * fl[a] for a in range(6)) for i in range(6)]
            dofs = [3 * e['i'], 3 * e['i'] + 1, 3 * e['i'] + 2, 3 * e['j'], 3 * e['j'] + 1, 3 * e['j'] + 2]
            for i in range(6):
                F[dofs[i]] -= fg[i]
                for j in range(6):
                    K[dofs[i]][dofs[j]] += kg[i][j]
            locales.append((kl, T, fl, dofs, L, tramos))
        for nudo, (fx, fy, mz) in cargasNudo.items():
            F[3 * nudo] += fx
            F[3 * nudo + 1] += fy
            F[3 * nudo + 2] += mz
        apoyos = [0, 1, 3 * (len(self.nudos) // 2 - 1) + 1]   # nudo 0 en x, y; último nudo inferior en y
        for a in apoyos:
            for j in range(n):
                K[a][j] = 0.0
                K[j][a] = 0.0
            K[a][a] = 1.0
            F[a] = 0.0
        u = resolver_lineal(K, F)
        resultados = []
        for kl, T, fl, dofs, L, tramos in locales:
            ul = [sum(T[a][b] * u[dofs[b]] for b in range(6)) for a in range(6)]
            fe = [sum(kl[a][b] * ul[b] for b in range(6)) + fl[a] for a in range(6)]
            resultados.append((fe, L, tramos))
        return resultados


def resolver_lineal(A, b):
    n = len(b)
    M = [fila[:] + [b[i]] for i, fila in enumerate(A)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c]))
        M[c], M[p] = M[p], M[c]
        piv = M[c][c]
        for r in range(c + 1, n):
            f = M[r][c] / piv
            if f:
                for k in range(c, n + 1):
                    M[r][k] -= f * M[c][k]
    x = [0.0] * n
    for r in range(n - 1, -1, -1):
        x[r] = (M[r][n] - sum(M[r][k] * x[k] for k in range(r + 1, n))) / M[r][r]
    return x


def esfuerzos(fe, tramos, x):
    """Momento (positivo = tracción en el lado −y local) y cortante en la sección x."""
    Vi, Mi = fe[1], fe[2]
    q = Marco._integrar([(a, min(b, x), qa, qa + (qb - qa) * (min(b, x) - a) / (b - a) if b > a else qa)
                         for a, b, qa, qb in tramos if a < x], lambda xi: x - xi)
    v = Marco._integrar([(a, min(b, x), qa, qa + (qb - qa) * (min(b, x) - a) / (b - a) if b > a else qa)
                         for a, b, qa, qb in tramos if a < x], lambda xi: 1.0)
    return -Mi + Vi * x + q, Vi + v


# ---------------------------------------------------------------- modelo de la alcantarilla
def modelo(d, c):
    nc = d['celdas']
    Lc, Hc = c['Lc'], c['Hc']
    nudos = [(i * Lc, 0.0) for i in range(nc + 1)] + [(i * Lc, Hc) for i in range(nc + 1)]
    sup = lambda i: nc + 1 + i
    elementos = []
    for i in range(nc):
        elementos.append({'i': i, 'j': i + 1, 't': d['espesorLosaInferior'], 'grupo': 'losaInferior'})
    for i in range(nc):
        elementos.append({'i': sup(i), 'j': sup(i + 1), 't': d['espesorLosaSuperior'], 'grupo': 'losaSuperior'})
    for i in range(nc + 1):
        grupo = 'muroExterior' if i in (0, nc) else 'muroInterior'
        elementos.append({'i': i, 'j': sup(i), 't': d['espesorMuro'], 'grupo': grupo, 'x': i})
    return Marco(nudos, elementos, ec(d['fc']) * 1000), elementos


def caso_carga(d, c, elementos, verticales_sup, laterales, pesoMuros):
    """verticales_sup: tramos (x0, x1, w) hacia abajo sobre la losa superior (coordenada global x).
    laterales: (pSup, pInf) presión hacia adentro en los muros exteriores (en sus nudos).
    pesoMuros: carga vertical hacia abajo en cada nudo inferior de muro."""
    nc, Lc, Ltot = d['celdas'], c['Lc'], c['Ltot']
    cargasElem = {}
    V = 0.0
    Mc = 0.0
    for idx, e in enumerate(elementos):
        if e['grupo'] == 'losaSuperior':
            x0 = (e['i'] - (nc + 1)) * Lc
            tr = []
            for a, b, w in verticales_sup:
                a2, b2 = max(a, x0), min(b, x0 + Lc)
                if b2 > a2:
                    tr.append((a2 - x0, b2 - x0, -w, -w))
                    V += w * (b2 - a2)
                    Mc += w * (b2 - a2) * ((a2 + b2) / 2 - Ltot / 2)
            cargasElem[idx] = tr
    cargasNudo = {}
    for i in range(nc + 1):
        if pesoMuros:
            cargasNudo[i] = (0.0, -pesoMuros, 0.0)
            V += pesoMuros
            Mc += pesoMuros * (i * Lc - Ltot / 2)
    if laterales:
        pS, pI = laterales
        for idx, e in enumerate(elementos):
            if e['grupo'] == 'muroExterior':
                signo = -1.0 if e['x'] == 0 else 1.0   # izquierdo: fuerza +X = −y local; derecho: −X = +y local
                cargasElem[idx] = [(0.0, c['Hc'], signo * pI, signo * pS)]
    # reacción lineal sobre la losa inferior: equilibra V y Mc (Mc con signo de la carga hacia abajo)
    for idx, e in enumerate(elementos):
        if e['grupo'] == 'losaInferior':
            x0 = e['i'] * Lc
            r = lambda x: V / Ltot + 12 * Mc * (x - Ltot / 2) / Ltot ** 3
            cargasElem[idx] = [(0.0, Lc, r(x0), r(x0 + Lc))]
    return cargasElem, cargasNudo, V, Mc


def posiciones(c, vehiculo):
    ejes = VEHICULOS[vehiculo]
    largo = ejes[-1][1]
    paso = c['Lc'] / 20
    x0 = -largo
    lista = []
    while x0 <= c['Ltot'] + 1e-9:
        tramos = []
        for P, off in ejes:
            xc = x0 + off
            w = c['intensidad'](P) / c['Es'] * (1 + c['IM']) * M_PRESENCIA
            a, b = max(0.0, xc - c['Es'] / 2), min(c['Ltot'], xc + c['Es'] / 2)
            if b > a:
                tramos.append((a, b, w))
        if tramos:
            lista.append(tramos)
        x0 += paso
    return lista


def puntos_muestreo(L, cara_i, cara_j, dv):
    pts = {cara_i, L - cara_j}
    n = 200
    for k in range(n + 1):
        x = cara_i + (L - cara_i - cara_j) * k / n
        pts.add(x)
    return sorted(pts), (cara_i + dv, L - cara_j - dv)


def analizar(d):
    c = cargas(d)
    marco, elementos = modelo(d, c)
    nc = d['celdas']
    casos = {}
    casos['DC'] = caso_carga(d, c, elementos, [(0.0, c['Ltot'], c['DCsup'])], None,
                             d['gammaConcreto'] * d['espesorMuro'] * d['altura'])
    casos['EV'] = caso_carga(d, c, elementos, [(0.0, c['Ltot'], c['EV'])], None, 0.0)
    casos['EH'] = caso_carga(d, c, elementos, [], (c['pEHsup'], c['pEHinf']), 0.0)
    casos['LS'] = caso_carga(d, c, elementos, [], (c['pLS'], c['pLS']), 0.0)
    ll = []
    for veh in VEHICULOS:
        for tramos in posiciones(c, veh):
            ll.append(caso_carga(d, c, elementos, tramos, None, 0.0))
    sol = {k: marco.resolver(v[0], v[1]) for k, v in casos.items()}
    solLL = [marco.resolver(v[0], v[1]) for v in ll]

    tw, ts, tb = d['espesorMuro'], d['espesorLosaSuperior'], d['espesorLosaInferior']
    grupos = {}
    for idx, e in enumerate(elementos):
        g = e['grupo']
        if g.startswith('losa'):
            ci = cj = tw / 2
            interiorEsMenosY = g == 'losaSuperior'
        else:
            ci, cj = tb / 2, ts / 2
            interiorEsMenosY = e['x'] == 0 if g == 'muroExterior' else True
        h = e['t']
        dv = 0.72 * h
        L = sol['DC'][idx][1]
        pts, ptsV = puntos_muestreo(L, ci, cj, dv)
        gr = grupos.setdefault(g, {'MuPos': 0.0, 'MuNeg': 0.0, 'Vu': 0.0, 'MsPos': 0.0, 'MsNeg': 0.0, 'h': h})

        def efectos(res, x):
            fe, _, tramos = res[idx]
            return esfuerzos(fe, tramos, x)

        def envolver(xs, cortante):
            for x in xs:
                q = 1 if cortante else 0
                base = {k: efectos(sol[k], x)[q] for k in sol}
                llv = [efectos(s, x)[q] for s in solLL] + [0.0]
                for signo in (1, -1):
                    resist = serv = 0.0
                    for k in ('DC', 'EV', 'EH', 'LS'):
                        v = base[k] * signo
                        gmin, gmax = GAMMA[k]
                        resist += max(gmin * v, gmax * v)
                        serv += max(0.0, v) if k == 'LS' else v
                    mejorLL = max(0.0, max(v * signo for v in llv))
                    resist += GAMMA['LL'] * mejorLL
                    serv += mejorLL
                    if cortante:
                        gr['Vu'] = max(gr['Vu'], resist)
                    elif (signo == 1) == interiorEsMenosY:
                        gr['MuPos'] = max(gr['MuPos'], resist)
                        gr['MsPos'] = max(gr['MsPos'], serv)
                    else:
                        gr['MuNeg'] = max(gr['MuNeg'], resist)
                        gr['MsNeg'] = max(gr['MsNeg'], serv)

        envolver(pts, False)
        envolver([x for x in ptsV if ci <= x <= L - cj] or [L / 2], True)

    # presión sobre el suelo, Servicio I
    Wfijo = (c['DCsup'] + c['EV']) * c['Ltot'] + (nc + 1) * d['gammaConcreto'] * tw * d['altura'] \
        + d['gammaConcreto'] * tb * c['Bc']
    qmax = Wfijo / c['Bc']
    for v in ll:
        Vv, Mv = v[2], v[3]
        qmax = max(qmax, (Wfijo + Vv) / c['Bc'] + 6 * abs(Mv) / c['Bc'] ** 2)
    return c, grupos, qmax


# ---------------------------------------------------------------- diseño
def tsec(fc, fy, b, dd, Mu_kNm):
    """As (mm²/m) para φMn = Mu."""
    Mu = Mu_kNm * 1e6
    if Mu <= 0:
        return 0.0
    disc = 1 - 2 * Mu / (PHI_FLEXION * 0.85 * fc * b * dd ** 2)
    if disc < 0:
        return math.inf
    return 0.85 * fc * b * dd / fy * (1 - math.sqrt(disc))


def fss_de(Ms_kNm, As, dd, n):
    if Ms_kNm <= 0 or As <= 0:
        return 0.0
    rho = As / (1000 * dd)
    k = math.sqrt(2 * rho * n + (rho * n) ** 2) - rho * n
    j = 1 - k / 3
    return Ms_kNm * 1e6 / (As * j * dd)


def disenar_cara(d, h_m, rec, Mu, Ms):
    fc, fy = d['fc'], d['fy']
    h = h_m * 1000
    n = ES / ec(fc)
    fr = 0.63 * math.sqrt(fc)
    Mcr = 1.1 * fr * 1000 * h ** 2 / 6 / 1e6
    AsTemp = min(max(1000 * 0.75 * h / (2 * fy), 233.0), 1270.0)
    smax = min(1.5 * h, 450.0)
    for db in BARRAS:
        dd = h - rec - db / 2
        dc = rec + db / 2
        AsReq = tsec(fc, fy, 1000, dd, Mu)
        AsMin = tsec(fc, fy, 1000, dd, min(1.33 * Mu, Mcr)) if Mu > 0 else 0.0
        AsDis = max(AsReq, AsMin, AsTemp)
        if math.isinf(AsDis):
            continue
        Ab = math.pi * db ** 2 / 4
        s = min(math.floor(Ab * 1000 / AsDis / 25) * 25, math.floor(smax / 25) * 25)
        beta = 1 + dc / (0.7 * (h - dc))
        while s >= 100:
            As = Ab * 1000 / s
            fss = fss_de(Ms, As, dd, n)
            sFis = K_FISURA * d['gammaE'] / (beta * fss) - 2 * dc if fss > 0 else math.inf
            if s <= sFis + 1e-9 and fss <= 0.6 * fy + 1e-9:
                return {'d': dd, 'AsReq': AsReq, 'AsMin': AsMin, 'AsTemp': AsTemp, 'barra': db, 'sep': s,
                        'As': As, 'fss': fss, 'cumple': True}
            s -= 25
    return {'cumple': False}


def referencia(d):
    d = normalizar(d)
    c, grupos, qmax = analizar(d)
    rec = d['recubrimientos']
    out = {'cargas': {k: c[k] for k in ('Fe', 'EV', 'DCsup', 'k', 'pEHsup', 'pEHinf', 'pLS', 'IM', 'Es', 'Eperp',
                                         'qLLmax', 'Lc', 'Hc', 'Bc')}, 'elementos': {}, 'qmax': qmax}
    for g, v in grupos.items():
        if g == 'losaSuperior':
            ri, re_ = rec['losaSuperior'], rec['losaSuperior']
        elif g == 'losaInferior':
            ri, re_ = rec['losaInferiorInterior'], rec['losaInferiorExterior']
        else:
            ri = re_ = rec['muros']
        h = v['h'] * 1000
        phiVc = PHI_CORTE * 0.166 * math.sqrt(d['fc']) * 1000 * 0.72 * h / 1000
        out['elementos'][g] = {**v, 'phiVc': phiVc,
                               'interior': disenar_cara(d, v['h'], ri, v['MuPos'], v['MsPos']),
                               'exterior': disenar_cara(d, v['h'], re_, v['MuNeg'], v['MsNeg'])}
    return out


# ---------------------------------------------------------------- comprobaciones propias
def prueba_cerrada():
    """Caja de 1 celda, carga uniforme arriba y reacción uniforme abajo: M esquina = wL²/12 / (1 + H·Is/(L·Iw))."""
    d = normalizar({'luz': 2.0, 'altura': 1.5, 'espesorLosaSuperior': 0.25, 'espesorLosaInferior': 0.25,
                    'espesorMuro': 0.25, 'relleno': 1.0})
    c = cargas(d)
    marco, elementos = modelo(d, c)
    w = 50.0
    cc = caso_carga(d, c, elementos, [(0.0, c['Ltot'], w)], None, 0.0)
    res = marco.resolver(cc[0], cc[1])
    idx = next(i for i, e in enumerate(elementos) if e['grupo'] == 'losaSuperior')
    fe, L, tr = res[idx]
    M0 = esfuerzos(fe, tr, 0.0)[0]
    L, Hh = c['Lc'], c['Hc']
    esperado = w * L ** 2 / 12 / (1 + Hh * 0.25 ** 3 / (L * 0.25 ** 3))   # Is = Iw (axial despreciable)
    return abs(abs(M0) - esperado) / esperado < 0.01, M0, esperado


# ---------------------------------------------------------------- casos
def casos():
    lista = [
        {'id': 'tesa-1x1.5', 'tipo': 'estructura', 'datos': {
            'luz': 1.50, 'altura': 1.50, 'espesorLosaSuperior': 0.25, 'espesorLosaInferior': 0.25,
            'espesorMuro': 0.25, 'relleno': 2.50, 'gammaSuelo': 21.6, 'phiSuelo': 29.0, 'fc': 21.0, 'fy': 420.0}},
        {'id': 'tesa-3x3x1.5', 'tipo': 'estructura', 'datos': {
            'celdas': 3, 'luz': 3.00, 'altura': 1.50, 'espesorLosaSuperior': 0.25, 'espesorLosaInferior': 0.25,
            'espesorMuro': 0.25, 'relleno': 2.50, 'gammaSuelo': 21.6, 'phiSuelo': 29.0, 'fc': 21.0, 'fy': 420.0}},
        {'id': 'relleno-bajo', 'tipo': 'estructura', 'datos': {
            'luz': 2.00, 'altura': 2.00, 'espesorLosaSuperior': 0.25, 'espesorLosaInferior': 0.25,
            'espesorMuro': 0.25, 'relleno': 0.30, 'qadm': 150.0}},
        {'id': 'sin-compactar', 'tipo': 'estructura', 'datos': {
            'celdas': 2, 'luz': 2.50, 'altura': 2.00, 'espesorLosaSuperior': 0.30, 'espesorLosaInferior': 0.30,
            'espesorMuro': 0.25, 'relleno': 6.0, 'compactado': False, 'rellenoGranular': False, 'gammaE': 0.75}},
        {'id': 'k-dado', 'tipo': 'estructura', 'datos': {
            'luz': 3.00, 'altura': 2.50, 'espesorLosaSuperior': 0.30, 'espesorLosaInferior': 0.35,
            'espesorMuro': 0.30, 'relleno': 1.20, 'k': 0.50, 'heq': 0.80}},
    ]
    rnd = random.Random(91)
    for i in range(10):
        t = rnd.choice([0.20, 0.25, 0.30, 0.35])
        lista.append({'id': f'azar-{i}', 'tipo': 'estructura', 'datos': {
            'celdas': rnd.choice([1, 1, 2, 3]), 'luz': round(rnd.uniform(1.0, 4.0), 2),
            'altura': round(rnd.uniform(1.0, 3.0), 2), 'espesorLosaSuperior': t, 'espesorLosaInferior': t + 0.05,
            'espesorMuro': t, 'relleno': round(rnd.choice([0.2, 0.5, 0.8, 1.5, 3.0, 5.0]), 2),
            'phiSuelo': rnd.choice([28.0, 30.0, 34.0]), 'fc': rnd.choice([21.0, 25.0, 28.0])}})
    lista += [
        {'id': 'mal-luz', 'tipo': 'estructura', 'datos': {'luz': -1, 'altura': 1, 'espesorLosaSuperior': 0.2,
                                                           'espesorLosaInferior': 0.2, 'espesorMuro': 0.2, 'relleno': 1}},
        {'id': 'mal-celdas', 'tipo': 'estructura', 'datos': {'celdas': 0, 'luz': 2, 'altura': 1, 'espesorLosaSuperior': 0.2,
                                                              'espesorLosaInferior': 0.2, 'espesorMuro': 0.2, 'relleno': 1}},
        {'id': 'falta-relleno', 'tipo': 'estructura', 'datos': {'luz': 2, 'altura': 1, 'espesorLosaSuperior': 0.2,
                                                                 'espesorLosaInferior': 0.2, 'espesorMuro': 0.2}},
    ]
    return lista


def fmt_sep(s_mm):
    cm = s_mm / 10
    return (str(int(cm)) if cm == int(cm) else f'{cm:.1f}') + ' cm'


MEMORIAS = {   # id de memoria -> id del caso (tools/memorias_vial.js debe generar estas dos)
    'estructura-tesa': 'tesa-3x3x1.5',
    'estructura-relleno-bajo': 'relleno-bajo',
}


def revisar_memorias(lista, fallas):
    import re
    import html as htmlmod
    r = subprocess.run(['node', 'tools/memorias_vial.js'], cwd=APP, capture_output=True, text=True)
    if r.returncode != 0:
        fallas.append(f'tools/memorias_vial.js falló: {r.stderr[-300:]}')
        return
    datos_caso = {c['id']: c['datos'] for c in lista}
    for mid, cid in MEMORIAS.items():
        ruta = os.path.join(APP, 'tools', 'salida', 'memorias_vial', mid)
        if not (os.path.exists(ruta + '.html') and os.path.exists(ruta + '.json')):
            fallas.append(f'{mid}: falta {mid}.html o {mid}.json')
            continue
        doc = open(ruta + '.html', encoding='utf-8').read()
        meta = json.load(open(ruta + '.json', encoding='utf-8'))
        if meta.get('tipo') != 'estructura' or meta.get('entrada', {}).get('luz') != datos_caso[cid]['luz']:
            fallas.append(f'{mid}: el .json debe tener tipo «estructura» y la entrada del caso {cid}')
        texto = htmlmod.unescape(re.sub(r'<[^>]+>', ' ', doc))
        titulos = [htmlmod.unescape(re.sub(r'<[^>]+>', '', t)) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            fallas.append(f'{mid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Cargas', 'Solicitaciones', 'Armadura', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                fallas.append(f'{mid}: falta la sección «{t}»')
        for cita in ('AASHTO LRFD', 'Rodríguez', 'CulvertCalc'):
            if cita not in texto:
                fallas.append(f'{mid}: falta la cita «{cita}»')
        if re.search(r'preliminar', doc, re.I) or 'FRAVA Vial v' not in doc:
            fallas.append(f'{mid}: dice «preliminar» o falta «FRAVA Vial v»')
        ref = referencia(datos_caso[cid])
        if f"{ref['cargas']['Fe']:.2f}" not in texto:
            fallas.append(f'{mid}: no aparece Fe = {ref["cargas"]["Fe"]:.2f}')
        for g, e in ref['elementos'].items():
            for cara in ('interior', 'exterior'):
                c = e[cara]
                if c['cumple'] and f"Ø{c['barra']} c/{fmt_sep(c['sep'])}" not in texto:
                    fallas.append(f'{mid}: no aparece la armadura {g} {cara} «Ø{c["barra"]} c/{fmt_sep(c["sep"])}»')
        verif = texto.split('Verificaciones', 1)[-1].split('Observaciones', 1)[0]
        corte_falla = any(e['Vu'] > e['phiVc'] for e in ref['elementos'].values())
        if corte_falla and not ('No cumple' in verif and 'cortante' in verif.lower()):
            fallas.append(f'{mid}: Verificaciones debe decir «No cumple» por cortante')
        if not corte_falla and 'No cumple' in verif:
            fallas.append(f'{mid}: Verificaciones no debe decir «No cumple»')


def cerca(a, b, tol):
    if a is None or b is None:
        return False
    return abs(a - b) <= tol * max(1.0, abs(b))


def main():
    fallas = []
    ok, M0, esp = prueba_cerrada()
    print(f'Prueba cerrada del marco: M esquina {abs(M0):.4f} vs {esp:.4f} kN·m/m -> {"OK" if ok else "FALLA"}')
    if not ok:
        fallas.append('el marco de referencia no reproduce la solución cerrada')
    lista = casos()
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
        json.dump(lista, open(ent, 'w'))
        r = subprocess.run(['node', 'tools/casos_vial.js', ent, sal], cwd=APP, capture_output=True, text=True)
        if r.returncode != 0:
            print(r.stdout, r.stderr)
            print('FALLA: tools/casos_vial.js no corrió')
            sys.exit(1)
        salida = {s['id']: s for s in json.load(open(sal))}
    for caso in lista:
        cid = caso['id']
        s = salida.get(cid)
        if s is None:
            fallas.append(f'{cid}: sin salida')
            continue
        if cid.startswith(('mal-', 'falta-')):
            if s.get('ok') or not s.get('errores'):
                fallas.append(f'{cid}: debía rechazarse con errores')
            continue
        if not s.get('ok'):
            fallas.append(f'{cid}: rechazado ({s.get("errores")})')
            continue
        ref = referencia(caso['datos'])
        res = s['resultado']
        for k in ('Fe', 'EV', 'DCsup', 'k', 'pEHsup', 'pEHinf', 'pLS', 'IM', 'Es', 'Eperp', 'qLLmax', 'Lc', 'Hc', 'Bc'):
            if not cerca(res.get('cargas', {}).get(k), ref['cargas'][k], 0.005):
                fallas.append(f'{cid}: cargas.{k} = {res.get("cargas", {}).get(k)} (esperado {ref["cargas"][k]:.4f})')
        if not cerca(res.get('presionSuelo', {}).get('qmax'), ref['qmax'], 0.01):
            fallas.append(f'{cid}: presionSuelo.qmax = {res.get("presionSuelo", {}).get("qmax")} (esperado {ref["qmax"]:.2f})')
        for g, rv in ref['elementos'].items():
            cv = res.get('elementos', {}).get(g)
            if cv is None:
                fallas.append(f'{cid}: falta elementos.{g}')
                continue
            for k, tol in (('MuPos', 0.02), ('MuNeg', 0.01), ('Vu', 0.02), ('MsPos', 0.02), ('MsNeg', 0.01),
                           ('phiVc', 0.005)):
                if not cerca(cv.get(k), rv[k], tol) and not (abs(rv[k]) < 0.5 and abs((cv.get(k) or 0)) < 0.5):
                    fallas.append(f'{cid}: {g}.{k} = {cv.get(k)} (esperado {rv[k]:.3f})')
            if (cv.get('cumpleCorte') is not None) and cv['cumpleCorte'] != (rv['Vu'] <= rv['phiVc'] + 1e-9):
                fallas.append(f'{cid}: {g}.cumpleCorte no coincide con Vu ≤ φVc')
            for cara in ('interior', 'exterior'):
                rc, cc = rv[cara], (cv.get('caras') or {}).get(cara)
                if cc is None:
                    fallas.append(f'{cid}: falta {g}.caras.{cara}')
                    continue
                if bool(cc.get('cumple')) != rc['cumple']:
                    fallas.append(f'{cid}: {g}.{cara}.cumple = {cc.get("cumple")} (esperado {rc["cumple"]})')
                    continue
                if not rc['cumple']:
                    continue
                for k, tol in (('AsReq', 0.03), ('AsMin', 0.03), ('AsTemp', 0.005), ('fss', 0.03)):
                    if not cerca(cc.get(k), rc[k], tol) and not (rc[k] < 5 and (cc.get(k) or 0) < 5):
                        fallas.append(f'{cid}: {g}.{cara}.{k} = {cc.get(k)} (esperado {rc[k]:.1f})')
                b = cc.get('barra') or {}
                if b.get('diam') != rc['barra'] or b.get('sep') != rc['sep']:
                    fallas.append(f'{cid}: {g}.{cara} barra Ø{b.get("diam")} c/{b.get("sep")} '
                                  f'(esperado Ø{rc["barra"]} c/{rc["sep"]})')
        qadm = caso['datos'].get('qadm')
        if qadm is not None:
            if bool(res.get('presionSuelo', {}).get('cumple')) != (ref['qmax'] <= qadm):
                fallas.append(f'{cid}: presionSuelo.cumple no coincide con qmax ≤ qadm')
    revisar_memorias(lista, fallas)
    for f in fallas:
        print('FALLA', f)
    print(f'{len(lista)} casos, {len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--referencia':
        caso = next(c for c in casos() if c['id'] == sys.argv[2])
        r = referencia(caso['datos'])
        print(json.dumps(r, indent=1, default=float))
    else:
        main()
