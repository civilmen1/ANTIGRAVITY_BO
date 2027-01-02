#!/usr/bin/env python3
"""Validador independiente de FRAVA Muro (tarea 096): empujes, muro en voladizo, muro de gravedad, gavión y taludes.
Lo escribe Claude; Codex no lo modifica.

Reimplementa desde `codex/fuentes/muros-taludes.md` (archivo y página de cada fórmula; §8 = cómo se combinan en la app).
Unidades: kN, m, kPa, grados. Todo por metro de muro.

Contrato con la app: `node tools/casos_muro.js entrada.json salida.json` (lo escribe Codex).
  - Entrada: lista {id, tipo: 'empuje' | 'voladizo' | 'gravedad' | 'gavion' | 'circulo' | 'talud', datos}.
  - Salida: lista {id, ok, errores, resultado}.
Uso: python3 tools/validar_muro.py   (desde apps/frava-muro) → termina con «N fallas».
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
G = 9.80665                      # kN por tonelada-fuerza
rad, deg = math.radians, math.degrees
fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def cerca(a, b, rel=0.005, abs_=1e-3):
    return isinstance(a, (int, float)) and b is not None and abs(a - b) <= max(abs_, rel * abs(b))


class Invalido(ValueError):
    pass


def exige(cond, msg):
    if not cond:
        raise Invalido(msg)


# ---------------------------------------------------------------- empujes (§1)
def rankine(phi):
    return math.tan(rad(45 - phi / 2)) ** 2


def reposo(phi):
    return 1 - math.sin(rad(phi))


def rankine_inclinado(phi, i):
    exige(0 <= i <= phi, 'la inclinación del relleno no puede superar φ')
    ci, cf = math.cos(rad(i)), math.cos(rad(phi))
    r = math.sqrt(max(0.0, ci * ci - cf * cf))
    return ci * (ci - r) / (ci + r)


def coulomb(phi, beta, delta, eps):
    """MAN-4 ec. 5.3. beta: ángulo del trasdós con la horizontal."""
    exige(eps <= phi, 'la inclinación del relleno no puede superar φ')
    exige(beta - delta > 0 and beta + eps > 0, 'geometría de Coulomb no válida')
    b, f, d, e = rad(beta), rad(phi), rad(delta), rad(eps)
    raiz = math.sqrt(math.sin(f + d) * math.sin(f - e) / (math.sin(b - d) * math.sin(b + e)))
    return math.sin(b + f) ** 2 / (math.sin(b) ** 2 * math.sin(b - d) * (1 + raiz) ** 2)


def mononobe(phi, delta, beta_v, i, kh, kv):
    """MI-DER p7–8. beta_v: inclinación del trasdós respecto de la vertical."""
    exige(kv < 1, 'kv debe ser menor que 1')
    th = math.atan(kh / (1 - kv))
    f, d, b, ii = rad(phi), rad(delta), rad(beta_v), rad(i)
    exige(f - th - ii >= 0, 'φ − θ − i < 0: Mononobe-Okabe no tiene solución')
    exige(math.cos(d + b + th) > 0, 'geometría de Mononobe-Okabe no válida')
    psi = (1 + math.sqrt(math.sin(f + d) * math.sin(f - th - ii) / (math.cos(d + b + th) * math.cos(ii - b)))) ** 2
    kae = math.cos(f - th - b) ** 2 / (psi * math.cos(th) * math.cos(b) ** 2 * math.cos(d + b + th))
    return deg(th), psi, kae


def empuje(d):
    phi = d['phi']
    exige(0 < phi < 50, 'φ fuera de rango')
    delta, beta, i = d.get('delta', 0), d.get('beta', 90), d.get('i', 0)
    r = {'K0': reposo(phi), 'KaRankine': rankine(phi), 'KaRankineInclinado': rankine_inclinado(phi, i),
         'KaCoulomb': coulomb(phi, beta, delta, i)}
    if d.get('kh', 0) > 0:
        th, psi, kae = mononobe(phi, delta, 90 - beta, i, d['kh'], d.get('kv', 0))
        r.update(theta=th, psi=psi, KAE=kae)
    return r


# ---------------------------------------------------------------- presiones en la base (§2.2)
def presiones(N, e, B):
    ea = abs(e)
    exige(ea < B / 2, 'la resultante cae fuera de la base')
    if ea <= B / 6:
        return N / B * (1 + 6 * ea / B), N / B * (1 - 6 * ea / B)
    return 2 * N / (3 * (B / 2 - ea)), 0.0


def minimos(d, sismo, base):
    """base: (FSv est, FSv sis, FSd est, FSd sis, e/B est, e/B sis)."""
    k = 1 if sismo else 0
    return (d.get('fsVuelcoSismo' if sismo else 'fsVuelco', base[k]),
            d.get('fsDeslizamientoSismo' if sismo else 'fsDeslizamiento', base[2 + k]),
            d.get('excentricidadSismo' if sismo else 'excentricidad', base[4 + k]))


def veredicto(d, r, sismo, base, B):
    fv, fd, eb = minimos(d, sismo, base)
    q = d.get('qadmSismo', d['qadm']) if sismo else d['qadm']
    r['cumpleVuelco'] = r['FSv'] >= fv
    r['cumpleDeslizamiento'] = r['FSd'] >= fd
    r['cumpleExcentricidad'] = abs(r['e']) <= eb * B + 1e-12
    r['cumplePresion'] = r['sigmaMax'] <= q
    r['cumple'] = all(r[k] for k in ('cumpleVuelco', 'cumpleDeslizamiento', 'cumpleExcentricidad', 'cumplePresion'))
    return r


# ---------------------------------------------------------------- muro en voladizo (§8.4, §8.6)
BASE_HA = (2.0, 1.5, 1.5, 1.1, 1 / 6, 1 / 4)
BASE_GAV = (1.5, 1.1, 1.5, 1.1, 1 / 6, 1 / 3)


def voladizo(d):
    H, B, p, tc, tb, hz = d['H'], d['B'], d['puntera'], d['espesorCorona'], d['espesorBase'], d['espesorZapata']
    gs, phi, i, q = d['gamma'], d['phi'], d.get('i', 0), d.get('q', 0)
    gc, mu = d.get('gammaHormigon', 24), d['mu']
    for v in (H, B, tc, tb, hz, gs, gc, mu, d['qadm']):
        exige(v > 0, 'los datos deben ser positivos')
    exige(p >= 0 and q >= 0 and 0 < phi < 50, 'dato fuera de rango')
    exige(tb >= tc and hz < H, 'geometría no válida')
    t = B - p - tb
    exige(t >= 0, 'la base no alcanza para la puntera y la pantalla')
    hp = H - hz
    ti = math.tan(rad(i))
    Hv = H + t * ti
    Ka = rankine_inclinado(phi, i)
    ci, si = math.cos(rad(i)), math.sin(rad(i))
    Eg, Eq = 0.5 * gs * Ka * Hv ** 2, Ka * q * Hv
    # pesos: (W, x desde la puntera, y desde la base)
    xr = p + tb - tc
    hormigon = [(gc * B * hz, B / 2, hz / 2), (gc * tc * hp, xr + tc / 2, hz + hp / 2),
                (gc * (tb - tc) * hp / 2, p + 2 * (tb - tc) / 3, hz + hp / 3)]
    suelo = [(gs * t * hp, B - t / 2, hz + hp / 2), (gs * t * t * ti / 2, B - t / 3, H + t * ti / 3)]
    Wc, Ws = sum(w for w, _, _ in hormigon), sum(w for w, _, _ in suelo)
    Mw = sum(w * x for w, x, _ in hormigon + suelo)

    def caso(extra_h, extra_v, sismo):
        V = Wc + Ws + (Eg + Eq) * si + sum(f for f, _ in extra_v)
        Hh = (Eg + Eq) * ci + sum(f for f, _ in extra_h)
        Mr = Mw + (Eg + Eq) * si * B + sum(f * x for f, x in extra_v)
        Mv = Eg * ci * Hv / 3 + Eq * ci * Hv / 2 + sum(f * y for f, y in extra_h)
        e = B / 2 - (Mr - Mv) / V
        smax, smin = presiones(V, e, B)
        r = {'N': V, 'Hh': Hh, 'Mr': Mr, 'Mv': Mv, 'FSv': Mr / Mv, 'FSd': mu * V / Hh, 'e': e,
             'sigmaMax': smax, 'sigmaMin': smin}
        return veredicto(d, r, sismo, BASE_HA, B)

    res = {'Ka': Ka, 'Hv': Hv, 'talon': t, 'Ea': Eg + Eq, 'Wmuro': Wc, 'Wrelleno': Ws, 'estatico': caso([], [], False)}
    kh = d.get('kh', 0)
    if kh > 0:
        _, _, kae = mononobe(phi, i, 0, i, kh, d.get('kv', 0))
        dE = max(0.0, 0.5 * gs * (1 - d.get('kv', 0)) * kae * Hv ** 2 - Eg) + max(0.0, (kae - Ka) * q * Hv)
        ys = d.get('puntoSismo', 0.6) * Hv
        masas = hormigon + (suelo if d.get('inerciaRelleno', True) else [])
        eh = [(dE * ci, ys)] + [(kh * w, y) for w, _, y in masas]
        res['KAE'], res['dEae'] = kae, dE
        res['sismo'] = caso(eh, [(dE * si, B)], True)
    res['cumple'] = res['estatico']['cumple'] and res.get('sismo', {'cumple': True})['cumple']
    return res


# ---------------------------------------------------------------- gravedad y gavión (MAN-4 §4.4, §8.5)
def nucleo(d, W, Xg, Yg, B, xTop, h, alfa, mu, fuente=False):
    """Estabilidad de un bloque de peso W y centro (Xg, Yg) medidos desde la arista inferior del frente.
    xTop: abscisa de la arista superior del trasdós. fuente=True reproduce el ejemplo de MAN-4 con sus dos erratas."""
    gs, phi, eps, q = d['gamma'], d['phi'], d.get('i', 0), d.get('q', 0)
    delta = d.get('delta', phi)
    a = rad(alfa)
    beta = deg(math.atan2(h, B - xTop)) + alfa
    H = (h + ((B + xTop) if fuente else (B - xTop)) * math.tan(a)) * math.cos(a)
    Ka = coulomb(phi, beta, delta, eps)
    hs = q / gs
    E = 0.5 * Ka * gs * H ** 2 * (1 + 2 * hs / H)
    hE = H / 3 * (H + 3 * hs) / (H + 2 * hs)
    ang = rad(90 + delta - beta)
    sa, ca, tb = math.sin(a), math.cos(a), math.tan(rad(beta))
    Ev, Eh = E * math.sin(ang), E * math.cos(ang)
    S1, S2 = B * ca - hE / tb, Xg * ca + Yg * sa
    Mv = Eh * (hE - B * sa)
    Mr = (W * S1 + Ev * S2) if fuente else (W * S2 + Ev * S1)
    V, Hh = W + Ev, Eh
    r = {'beta': beta, 'H': H, 'Ka': Ka, 'Ea': E, 'Ev': Ev, 'Eh': Eh}

    def cierre(V, Hh, Mr, Mv):
        exige(Mv > 0 and Hh > 0, 'no hay empuje que volcar')
        N = V * ca + Hh * sa
        return {'N': N, 'T': Hh * ca - V * sa, 'Mr': Mr, 'Mv': Mv, 'FSv': Mr / Mv,
                'FSd': (N * mu + V * sa) / (Hh * ca), 'e': B / 2 - (Mr - Mv) / N}

    r['estatico'] = cierre(V, Hh, Mr, Mv)
    kh = d.get('kh', 0)
    if kh > 0:
        kv = d.get('kv', 0)
        _, _, kae = mononobe(phi, delta, 90 - beta, eps, kh, kv)
        dE = max(0.0, 0.5 * gs * (1 - kv) * kae * H ** 2 - 0.5 * gs * Ka * H ** 2) + max(0.0, (kae - Ka) * q * H)
        hS = d.get('puntoSismo', 0.6) * H
        Dv, Dh, Fi = dE * math.sin(ang), dE * math.cos(ang), kh * W
        r['KAE'], r['dEae'] = kae, dE
        r['sismo'] = cierre(V + Dv, Hh + Dh + Fi, Mr + Dv * (B * ca - hS / tb),
                            Mv + Dh * (hS - B * sa) + Fi * (Yg * ca - Xg * sa))
    return r


def cerrar_gravedad(d, r, B, base):
    for k, sismo in (('estatico', False), ('sismo', True)):
        if k in r:
            c = r[k]
            c['sigmaMax'], c['sigmaMin'] = presiones(c['N'], c['e'], B)
            veredicto(d, c, sismo, base, B)
    r['cumple'] = r['estatico']['cumple'] and r.get('sismo', {'cumple': True})['cumple']
    return r


def comunes(d):
    for k in ('gamma', 'mu', 'qadm'):
        exige(d[k] > 0, k + ' debe ser positivo')
    exige(0 < d['phi'] < 50 and d.get('q', 0) >= 0, 'dato fuera de rango')
    exige(0 <= d.get('delta', d['phi']) <= d['phi'], 'δ debe estar entre 0 y φ')


def gravedad(d):
    """Trapecio: corona, base B, altura H, proyección horizontal del paramento frontal `frente`."""
    comunes(d)
    H, B, a, xf = d['H'], d['B'], d['corona'], d.get('frente', 0)
    gm = d.get('gammaMuro', 23)
    exige(H > 0 and B > 0 and a > 0 and xf >= 0 and gm > 0, 'los datos deben ser positivos')
    xt = B - a - xf
    exige(xt >= 0, 'la base es menor que corona + frente')
    partes = [(xf * H / 2, 2 * xf / 3, H / 3), (a * H, xf + a / 2, H / 2), (xt * H / 2, xf + a + xt / 3, H / 3)]
    A = sum(p[0] for p in partes)
    Xg, Yg = sum(p[0] * p[1] for p in partes) / A, sum(p[0] * p[2] for p in partes) / A
    r = nucleo(d, gm * A, Xg, Yg, B, xf + a, H, 0, d['mu'])
    r['W'] = gm * A
    return cerrar_gravedad(d, r, B, BASE_HA)


def bloque(hiladas, gg):
    """Peso y centro de un conjunto de hiladas (de abajo arriba), con origen en el frente de la primera."""
    x0, A, Sx, Sy, y = hiladas[0].get('desfase', 0), 0, 0, 0, 0
    for c in hiladas:
        a = c['ancho'] * c['alto']
        A += a
        Sx += a * (c.get('desfase', 0) - x0 + c['ancho'] / 2)
        Sy += a * (y + c['alto'] / 2)
        y += c['alto']
    ult = hiladas[-1]
    return gg * A, Sx / A, Sy / A, hiladas[0]['ancho'], ult.get('desfase', 0) - x0 + ult['ancho'], y


def gamma_gavion(d):
    return d['gammaGavion'] if 'gammaGavion' in d else d['gammaPiedra'] * (1 - d.get('porosidad', 0.3))


def gavion(d, fuente=False):
    comunes(d)
    hil, alfa = d['hiladas'], d.get('alfa', 6)
    exige(len(hil) >= 1 and 0 <= alfa <= 10, 'hiladas o inclinación no válidas')
    for c in hil:
        exige(c['ancho'] > 0 and c['alto'] > 0 and c.get('desfase', 0) >= 0, 'hilada no válida')
    exige(hil[0].get('desfase', 0) == 0, 'la primera hilada define el origen (desfase 0)')
    gg = gamma_gavion(d)
    exige(gg > 0, 'peso unitario del gavión no válido')
    W, Xg, Yg, B, xTop, h = bloque(hil, gg)
    r = nucleo(d, W, Xg, Yg, B, xTop, h, alfa, d['mu'], fuente)
    r.update(W=W, gammaGavion=gg)
    cerrar_gravedad(d, r, B, BASE_GAV)
    # juntas entre hiladas (MAN-4 p7–10)
    gt = gg / G
    sadm, fi, cg = (50 * gt - 30) * G, 25 * gt - 10, 10 * (0.03 * d.get('Pu', 8.6) - 0.05) * G
    juntas = []
    for j in range(1, len(hil)):
        Wj, Xj, Yj, Bj, xTj, hj = bloque(hil[j:], gg)
        c = nucleo(dict(d, kh=0), Wj, Xj, Yj, Bj, xTj, hj, alfa, d['mu'], fuente)['estatico']
        X = (0.5 * Bj - c['e']) / 0.4
        exige(X > 0, 'la resultante cae fuera de una junta')
        smax, tmax = c['N'] / (0.8 * X), c['T'] / Bj
        tadm = c['N'] / Bj * math.tan(rad(fi)) + cg
        juntas.append({'hilada': j + 1, 'N': c['N'], 'T': c['T'], 'e': c['e'], 'sigmaMax': smax, 'sigmaAdm': sadm,
                       'tauMax': tmax, 'tauAdm': tadm, 'cumple': smax <= sadm and tmax <= tadm})
    r['juntas'] = juntas
    r['cumple'] = r['cumple'] and all(j['cumple'] for j in juntas)
    return r


# ---------------------------------------------------------------- taludes (§5, §8.9)
def suelo_y(x, H, L):
    return 0.0 if x <= 0 else (H if x >= L else x * H / L)


def cortes(xc, yc, R, H, L):
    xs = []
    for y0, lo, hi in ((0.0, -1e9, 0.0), (H, L, 1e9)):
        dd = R * R - (y0 - yc) ** 2
        if dd > 0:
            for x in (xc - math.sqrt(dd), xc + math.sqrt(dd)):
                if lo <= x <= hi:
                    xs.append(x)
    m = H / L                                    # tramo inclinado y = m x
    A, Bq, C = 1 + m * m, -2 * (xc + m * yc), xc * xc + yc * yc - R * R
    dd = Bq * Bq - 4 * A * C
    if dd > 0:
        for x in ((-Bq - math.sqrt(dd)) / (2 * A), (-Bq + math.sqrt(dd)) / (2 * A)):
            if 0 < x < L:
                xs.append(x)
    return (min(xs), max(xs)) if len(xs) >= 2 and max(xs) - min(xs) > 1e-6 else None


def circulo_fs(d, xc, yc, R):
    """Devuelve (FS Bishop, FS Fellenius o None) o None si el círculo no es válido."""
    H, L = d['H'], d['H'] / math.tan(rad(d['beta']))
    c, phi, g, ru, kh = d['c'], d['phi'], d['gamma'], d.get('ru', 0), d.get('kh', 0)
    n, D = int(d.get('dovelas', 30)), d.get('profundidadMax', d['H'])
    if yc <= H or yc - R < -D - 1e-9:
        return None
    xx = cortes(xc, yc, R, H, L)
    if not xx:
        return None
    b = (xx[1] - xx[0]) / n
    tf = math.tan(rad(phi))
    dov = []
    for k in range(n):
        x = xx[0] + (k + 0.5) * b
        yb = yc - math.sqrt(max(0.0, R * R - (x - xc) ** 2))
        h = suelo_y(x, H, L) - yb
        if h <= 0:
            return None
        sa = (x - xc) / R
        W = g * b * h
        dov.append((W, sa, math.sqrt(1 - sa * sa), ru * g * h, yb + h / 2))
    motor = sum(W * sa + kh * W * (yc - yg) / R for W, sa, _, _, yg in dov)
    if motor <= 0:
        return None
    fel = sum(c * b / ca + (W * ca - u * b / ca) * tf for W, sa, ca, u, _ in dov) / motor
    fs = fel if fel > 0.05 else 1.0
    for _ in range(200):
        ms = [ca + sa * tf / fs for _, sa, ca, _, _ in dov]
        if min(ms) < 0.2:
            return None
        nuevo = sum((c * b + (W - u * b) * tf) / m for (W, _, _, u, _), m in zip(dov, ms)) / motor
        if abs(nuevo - fs) < 1e-6:
            fs = nuevo
            break
        fs = nuevo
    else:
        return None
    return fs, (fel if kh == 0 else None)


def datos_talud(d):
    exige(d['H'] > 0 and 5 <= d['beta'] < 90, 'geometría del talud no válida')
    exige(d['gamma'] > 0 and d['c'] >= 0 and 0 <= d['phi'] < 50, 'suelo no válido')
    exige(d['c'] > 0 or d['phi'] > 0, 'el suelo necesita cohesión o fricción')
    exige(0 <= d.get('ru', 0) < 1 and 0 <= d.get('kh', 0) < 0.5 and d.get('profundidadMax', d['H']) >= 0, 'dato fuera de rango')
    exige(10 <= int(d.get('dovelas', 30)) <= 200, 'dovelas entre 10 y 200')


def fs_min_talud(d):
    return d.get('fsMinimo', 1.1 if d.get('kh', 0) > 0 else 1.5)


def circulo(d):
    datos_talud(d)
    r = circulo_fs(d, d['xc'], d['yc'], d['R'])
    exige(r is not None, 'círculo no válido')
    return {'FS': r[0], 'FSfellenius': r[1], 'cumple': r[0] >= fs_min_talud(d)}


def malla_talud(d, nx=21, ny=16, nr=24):
    """Mínimo de Bishop sobre una malla gruesa de círculos válidos (cota superior del mínimo real)."""
    datos_talud(d)
    H, L, D = d['H'], d['H'] / math.tan(rad(d['beta'])), d.get('profundidadMax', d['H'])
    mejor = None
    for ix in range(nx):
        xc = -1.5 * H + ix * (L + 2.5 * H) / (nx - 1)
        for iy in range(ny):
            yc = 1.05 * H + iy * (5 * H - 1.05 * H) / (ny - 1)
            rmax = yc + D
            for ir in range(nr):
                R = rmax * (0.30 + 0.70 * (ir + 1) / nr)
                r = circulo_fs(d, xc, yc, R)
                if r and (mejor is None or r[0] < mejor[0]):
                    mejor = (r[0], xc, yc, R)
    return mejor


# ---------------------------------------------------------------- casos
def casos():
    rnd = random.Random(96)
    cs = [{'id': 'emp-man4', 'tipo': 'empuje', 'datos': {'phi': 30, 'beta': 69.435, 'delta': 30, 'i': 0}},
          {'id': 'emp-cor024', 'tipo': 'empuje', 'datos': {'phi': 30, 'kh': 0.10}},
          {'id': 'emp-mider', 'tipo': 'empuje', 'datos': {'phi': 32, 'kh': 0.133, 'kv': 0.02}},
          {'id': 'emp-mive', 'tipo': 'empuje', 'datos': {'phi': 34, 'i': 25, 'delta': 17}},
          {'id': 'emp-mal', 'tipo': 'empuje', 'datos': {'phi': 30, 'i': 35}}]
    for k in range(40):
        phi = rnd.uniform(24, 42)
        cs.append({'id': 'emp-%02d' % k, 'tipo': 'empuje', 'datos': {
            'phi': round(phi, 1), 'beta': rnd.choice([90, 80, 70, 95]), 'delta': round(rnd.uniform(0, phi * 0.9), 1),
            'i': round(rnd.uniform(0, phi * 0.5), 1), 'kh': rnd.choice([0, 0.05, 0.10, 0.15]), 'kv': rnd.choice([0, 0.03])}})
    base_v = {'H': 5.0, 'B': 3.8, 'puntera': 0.8, 'espesorCorona': 0.25, 'espesorBase': 0.45, 'espesorZapata': 0.5,
              'gamma': 18, 'phi': 30, 'i': 0, 'q': 10, 'mu': 0.55, 'qadm': 196, 'qadmSismo': 261, 'kh': 0.10}
    cs.append({'id': 'vol-base', 'tipo': 'voladizo', 'datos': base_v})
    cs.append({'id': 'vol-inclinado', 'tipo': 'voladizo', 'datos': dict(base_v, i=15, kh=0, B=4.2)})
    cs.append({'id': 'vol-sin-inercia', 'tipo': 'voladizo', 'datos': dict(base_v, inerciaRelleno=False, puntoSismo=0.66, kv=0.03)})
    cs.append({'id': 'vol-mal-base', 'tipo': 'voladizo', 'datos': dict(base_v, B=1.0)})
    cs.append({'id': 'vol-mal-mo', 'tipo': 'voladizo', 'datos': dict(base_v, i=28, kh=0.2)})
    for k in range(40):
        H = rnd.uniform(2.5, 8)
        tb = round(max(0.3, H * rnd.uniform(0.08, 0.12)), 2)
        cs.append({'id': 'vol-%02d' % k, 'tipo': 'voladizo', 'datos': {
            'H': round(H, 2), 'B': round(H * rnd.uniform(0.6, 0.95), 2), 'puntera': round(H * rnd.uniform(0.08, 0.2), 2),
            'espesorCorona': 0.25, 'espesorBase': tb, 'espesorZapata': round(max(0.4, H * 0.1), 2),
            'gamma': rnd.choice([17, 18, 19, 20]), 'phi': rnd.choice([28, 30, 32, 35]), 'i': rnd.choice([0, 0, 10, 15]),
            'q': rnd.choice([0, 10, 15]), 'mu': rnd.choice([0.45, 0.5, 0.55]), 'qadm': rnd.choice([150, 200, 300]),
            'kh': rnd.choice([0, 0.08, 0.10, 0.15]), 'gammaHormigon': 24}})
    base_g = {'H': 4.0, 'B': 2.4, 'corona': 0.6, 'frente': 0.3, 'gammaMuro': 23, 'gamma': 18, 'phi': 32, 'delta': 21.3,
              'i': 0, 'q': 10, 'mu': 0.55, 'qadm': 250, 'kh': 0.10}
    cs.append({'id': 'gra-base', 'tipo': 'gravedad', 'datos': base_g})
    cs.append({'id': 'gra-vertical', 'tipo': 'gravedad', 'datos': dict(base_g, B=2.0, corona=1.7, frente=0.3, kh=0)})
    cs.append({'id': 'gra-mal', 'tipo': 'gravedad', 'datos': dict(base_g, B=0.5)})
    for k in range(30):
        H = rnd.uniform(2, 6)
        phi = rnd.choice([28, 30, 32, 35])
        cs.append({'id': 'gra-%02d' % k, 'tipo': 'gravedad', 'datos': {
            'H': round(H, 2), 'B': round(H * rnd.uniform(0.5, 0.75), 2), 'corona': round(rnd.uniform(0.4, 0.8), 2),
            'frente': round(H * rnd.uniform(0, 0.1), 2), 'gammaMuro': rnd.choice([22, 23, 24]), 'gamma': rnd.choice([18, 19, 20]),
            'phi': phi, 'delta': round(phi * rnd.choice([0, 0.5, 2 / 3]), 1), 'i': rnd.choice([0, 0, 10]),
            'q': rnd.choice([0, 10]), 'mu': rnd.choice([0.5, 0.55, 0.6]), 'qadm': rnd.choice([200, 300]),
            'kh': rnd.choice([0, 0.10])}})
    h4 = [{'ancho': 3, 'alto': 1}, {'ancho': 2, 'alto': 1}, {'ancho': 1.5, 'alto': 1}, {'ancho': 1, 'alto': 1}]
    base_b = {'hiladas': h4, 'alfa': 6, 'gammaPiedra': 2.43 * G, 'porosidad': 0.3, 'gamma': 1.8 * G, 'phi': 30,
              'q': 3.0 * G, 'mu': math.tan(rad(27)), 'qadm': 196, 'Pu': 8.6}
    cs.append({'id': 'gav-man4', 'tipo': 'gavion', 'datos': base_b})
    cs.append({'id': 'gav-sismo', 'tipo': 'gavion', 'datos': dict(base_b, kh=0.10, kv=0.05, q=0)})
    cs.append({'id': 'gav-frente', 'tipo': 'gavion', 'datos': dict(base_b, alfa=0, delta=27, hiladas=[
        {'ancho': 2.5, 'alto': 1}, {'ancho': 2, 'alto': 1, 'desfase': 0.5}, {'ancho': 1, 'alto': 1, 'desfase': 1.0}])})
    cs.append({'id': 'gav-mal', 'tipo': 'gavion', 'datos': dict(base_b, alfa=20)})
    for k in range(30):
        n = rnd.randint(2, 6)
        tope = rnd.choice([1.0, 1.0, 1.5])
        hil = [{'ancho': tope + 0.5 * (n - 1 - j), 'alto': rnd.choice([1.0, 1.0, 0.5])} for j in range(n)]
        cs.append({'id': 'gav-%02d' % k, 'tipo': 'gavion', 'datos': {
            'hiladas': hil, 'alfa': rnd.choice([0, 6, 6, 10]), 'gammaGavion': rnd.choice([16.5, 17, 18]),
            'gamma': rnd.choice([18, 19, 20]), 'phi': rnd.choice([28, 30, 33]), 'i': rnd.choice([0, 0, 10]),
            'q': rnd.choice([0, 10, 20]), 'mu': rnd.choice([0.5, 0.55, 0.6]), 'qadm': rnd.choice([150, 200]),
            'kh': rnd.choice([0, 0.10]), 'Pu': rnd.choice([8.6, 12])}})
    tal = {'H': 8, 'beta': 33.69, 'gamma': 19, 'c': 10, 'phi': 28}
    cs.append({'id': 'cir-base', 'tipo': 'circulo', 'datos': dict(tal, xc=2.0, yc=16.0, R=16.1245)})
    cs.append({'id': 'cir-phi0', 'tipo': 'circulo', 'datos': dict(tal, phi=0, c=40, xc=4.0, yc=14.0, R=15.0, profundidadMax=2)})
    cs.append({'id': 'cir-sismo', 'tipo': 'circulo', 'datos': dict(tal, kh=0.10, ru=0.2, xc=3.0, yc=15.0, R=15.3)})
    cs.append({'id': 'cir-mal', 'tipo': 'circulo', 'datos': dict(tal, xc=2.0, yc=5.0, R=3.0)})
    for k in range(40):
        H = rnd.uniform(4, 15)
        beta = rnd.uniform(20, 55)
        L = H / math.tan(rad(beta))
        xc, yc = round(rnd.uniform(-0.3 * H, 0.6 * L), 2), round(H * rnd.uniform(1.3, 2.5), 2)
        R = round(math.hypot(xc, yc) * rnd.uniform(0.97, 1.0), 3)
        cs.append({'id': 'cir-%02d' % k, 'tipo': 'circulo', 'datos': {
            'H': round(H, 2), 'beta': round(beta, 2), 'gamma': rnd.choice([18, 19, 20]), 'c': rnd.choice([5, 10, 20]),
            'phi': rnd.choice([0, 20, 28, 34]), 'ru': rnd.choice([0, 0, 0.25]), 'kh': rnd.choice([0, 0, 0.10]),
            'dovelas': rnd.choice([20, 30, 50]), 'xc': xc, 'yc': yc, 'R': R}})
    cs.append({'id': 'tal-base', 'tipo': 'talud', 'datos': tal})
    cs.append({'id': 'tal-sismo', 'tipo': 'talud', 'datos': dict(tal, kh=0.10)})
    cs.append({'id': 'tal-ru', 'tipo': 'talud', 'datos': dict(tal, ru=0.3, beta=26.57)})
    cs.append({'id': 'tal-arcilla', 'tipo': 'talud', 'datos': dict(tal, phi=0, c=45, profundidadMax=4)})
    cs.append({'id': 'tal-pie', 'tipo': 'talud', 'datos': dict(tal, profundidadMax=0)})
    cs.append({'id': 'tal-empinado', 'tipo': 'talud', 'datos': {'H': 5, 'beta': 60, 'gamma': 20, 'c': 22, 'phi': 30}})
    cs.append({'id': 'tal-relleno', 'tipo': 'talud', 'datos': {'H': 12, 'beta': 30, 'gamma': 20, 'c': 5, 'phi': 30}})
    return cs


FUNCS = {'empuje': empuje, 'voladizo': voladizo, 'gravedad': gravedad, 'gavion': gavion, 'circulo': circulo}


def referencia(caso):
    try:
        return FUNCS[caso['tipo']](caso['datos'])
    except Invalido:
        return None


def autoprueba():
    """Las ecuaciones reproducen los valores impresos en las fuentes (ficha §1 y §6)."""
    ok = True

    def igual(nombre, v, esp, rel=0.006):
        nonlocal ok
        if not cerca(v, esp, rel):
            ok = False
            falla('autoprueba %s: %.4f, la fuente da %.4f' % (nombre, v, esp))
    igual('Coulomb MAN-4', coulomb(30, 69.435, 30, 0), 0.5088)
    igual('Coulomb MAN-4 intermedia', coulomb(30, 77.565, 30, 0), 0.4098)
    igual('Rankine inclinado MI-VE', rankine_inclinado(34, 25), 0.3847)
    igual('Coulomb MI-VE', coulomb(34, 90, 17, 34), 0.7187)
    igual('Rankine MI-DER', rankine(32), 0.307)
    igual('K0 MI-DER', reposo(32), 0.470)
    igual('KAE COR-024', mononobe(30, 0, 0, 0, 0.10, 0)[2], 0.3966)
    th, psi, kae = mononobe(32, 0, 0, 0, 0.133, 0.02)
    igual('θ MI-DER', th, 7.75)
    igual('Ψ MI-DER', psi, 2.157)
    igual('KAE MI-DER', kae, 0.393)
    igual('M-O sin sismo = Coulomb', mononobe(33, 20, 12, 8, 0, 0)[2], coulomb(33, 78, 20, 8), 1e-9)
    # MAN-4 p16–18 con sus dos erratas (fuente=True), en toneladas
    d = {'hiladas': [{'ancho': 3, 'alto': 1}, {'ancho': 2, 'alto': 1}, {'ancho': 1.5, 'alto': 1}, {'ancho': 1, 'alto': 1}],
         'alfa': 6, 'gammaPiedra': 2.43, 'gamma': 1.8, 'phi': 30, 'q': 3.0, 'mu': math.tan(rad(30)), 'qadm': 20}
    W, Xg, Yg, B, xTop, h = bloque(d['hiladas'], gamma_gavion(d))
    r = nucleo(d, W, Xg, Yg, B, xTop, h, 6, d['mu'], fuente=True)
    for nombre, v, esp, rel in (('H', r['H'], 4.40, 0.006), ('E', r['Ea'], 15.56, 0.006), ('Ev', r['Ev'], 12.02, 0.006),
                                ('Eh', r['Eh'], 9.89, 0.006), ('W', W, 12.75, 0.006), ('CD', r['estatico']['FSd'], 1.77, 0.006),
                                ('Mv', r['estatico']['Mv'], 14.52, 0.006), ('Mr', r['estatico']['Mr'], 44.45, 0.006),
                                ('Cv', r['estatico']['FSv'], 3.06, 0.006), ('N', r['estatico']['N'], 25.67, 0.006)):
        igual('gavión MAN-4 ' + nombre, v, esp, rel)
    # con φ = 0 Bishop y Fellenius coinciden
    t = {'H': 8, 'beta': 33.69, 'gamma': 19, 'c': 40, 'phi': 0, 'profundidadMax': 2}
    b, f = circulo_fs(t, 4.0, 14.0, 15.0)
    igual('Bishop = Fellenius con φ = 0', b, f, 1e-6)
    return ok


CAMPOS = {
    'empuje': ['K0', 'KaRankine', 'KaRankineInclinado', 'KaCoulomb', 'theta', 'psi', 'KAE'],
    'voladizo': ['Ka', 'Hv', 'talon', 'Ea', 'Wmuro', 'Wrelleno', 'KAE', 'dEae'],
    'gravedad': ['beta', 'H', 'Ka', 'Ea', 'Ev', 'Eh', 'W', 'KAE', 'dEae'],
    'gavion': ['beta', 'H', 'Ka', 'Ea', 'Ev', 'Eh', 'W', 'gammaGavion', 'KAE', 'dEae'],
    'circulo': ['FS', 'FSfellenius'],
}
CASO = ['N', 'Mr', 'Mv', 'FSv', 'FSd', 'e', 'sigmaMax', 'sigmaMin']
BOOL = ['cumpleVuelco', 'cumpleDeslizamiento', 'cumpleExcentricidad', 'cumplePresion', 'cumple']
JUNTA = ['N', 'T', 'e', 'sigmaMax', 'sigmaAdm', 'tauMax', 'tauAdm']


def borde(v, lim):
    return abs(v - lim) <= 0.005 * max(abs(lim), 1e-9)


def comparar_num(pid, app, ref, campos):
    for k in campos:
        if ref.get(k) is None:
            continue
        if not cerca((app or {}).get(k), ref[k]):
            falla('%s: %s = %s, esperado %.5g' % (pid, k, (app or {}).get(k), ref[k]))


def comparar(caso, app, ref):
    pid, tipo = caso['id'], caso['tipo']
    comparar_num(pid, app, ref, CAMPOS[tipo])
    for k in ('estatico', 'sismo'):
        if k in ref:
            sub = app.get(k)
            if not isinstance(sub, dict):
                falla('%s: falta el bloque «%s»' % (pid, k))
                continue
            comparar_num(pid + '.' + k, sub, ref[k], CASO)
            # los veredictos solo se comparan lejos del límite
            if sub.get('cumple') != ref[k]['cumple'] and not cerca_de_limite(caso, ref[k], k == 'sismo'):
                falla('%s.%s: cumple = %s, esperado %s' % (pid, k, sub.get('cumple'), ref[k]['cumple']))
    if 'juntas' in ref:
        js = app.get('juntas') or []
        if len(js) != len(ref['juntas']):
            falla('%s: %d juntas, esperadas %d' % (pid, len(js), len(ref['juntas'])))
        else:
            for a, r in zip(js, ref['juntas']):
                comparar_num('%s.junta%d' % (pid, r['hilada']), a, r, JUNTA)


def cerca_de_limite(caso, r, sismo):
    d = caso['datos']
    base = BASE_GAV if caso['tipo'] == 'gavion' else BASE_HA
    fv, fd, eb = minimos(d, sismo, base)
    B = d['hiladas'][0]['ancho'] if caso['tipo'] == 'gavion' else d['B']
    q = d.get('qadmSismo', d['qadm']) if sismo else d['qadm']
    return borde(r['FSv'], fv) or borde(r['FSd'], fd) or borde(abs(r['e']), eb * B) or borde(r['sigmaMax'], q)


def comparar_talud(caso, app):
    pid, d = caso['id'], caso['datos']
    try:
        for k in ('FS', 'xc', 'yc', 'R'):
            if not isinstance(app.get(k), (int, float)):
                return falla('%s: falta %s' % (pid, k))
        r = circulo_fs(d, app['xc'], app['yc'], app['R'])
        if r is None:
            return falla('%s: el círculo crítico de la app no es válido (xc %.3f, yc %.3f, R %.3f)' % (pid, app['xc'], app['yc'], app['R']))
        if not cerca(app['FS'], r[0]):
            falla('%s: FS = %.4f, pero ese círculo da %.4f' % (pid, app['FS'], r[0]))
        m = min(malla_talud(d), malla_talud(dict(d, profundidadMax=0)))
        if app['FS'] > m[0] * 1.005:
            falla('%s: FS = %.4f no es el mínimo; la malla gruesa del validador halla %.4f (xc %.2f, yc %.2f, R %.2f)'
                  % ((pid, app['FS']) + m))
        lim = fs_min_talud(d)
        if app.get('cumple') != (r[0] >= lim) and not borde(r[0], lim):
            falla('%s: cumple = %s con FS %.3f y mínimo %.2f' % (pid, app.get('cumple'), r[0], lim))
        if d.get('kh', 0) == 0 and not cerca(app.get('FSfellenius'), r[1]):
            falla('%s: FSfellenius = %s, esperado %.4f' % (pid, app.get('FSfellenius'), r[1]))
    except Invalido as e:
        falla('%s: %s' % (pid, e))


def main():
    if not autoprueba():
        print('%d fallas' % len(fallas))
        return 1
    if '--autoprueba' in sys.argv:
        print('autoprueba correcta\n0 fallas')
        return 0
    cs = casos()
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'entrada.json'), os.path.join(tmp, 'salida.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(cs, f)
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_muro.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_muro.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
            print('%d fallas' % len(fallas))
            return 1
        with open(sal, encoding='utf-8') as f:
            salida = {r['id']: r for r in json.load(f)}
    for caso in cs:
        r = salida.get(caso['id'])
        if r is None:
            falla('%s: sin resultado' % caso['id'])
            continue
        if caso['tipo'] == 'talud':
            if not r.get('ok'):
                falla('%s: la app lo rechaza: %s' % (caso['id'], r.get('errores')))
            else:
                comparar_talud(caso, r.get('resultado') or {})
            continue
        ref = referencia(caso)
        if ref is None:
            if r.get('ok'):
                falla('%s: la app acepta un caso no válido' % caso['id'])
            elif not r.get('errores'):
                falla('%s: rechazo sin mensaje de error' % caso['id'])
            continue
        if not r.get('ok'):
            falla('%s: la app lo rechaza: %s' % (caso['id'], r.get('errores')))
            continue
        comparar(caso, r.get('resultado') or {}, ref)
    print('%d casos, %d fallas' % (len(cs), len(fallas)))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
