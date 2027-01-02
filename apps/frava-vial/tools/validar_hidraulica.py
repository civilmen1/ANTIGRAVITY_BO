#!/usr/bin/env python3
"""Validador independiente (Claude) de la hidráulica de FRAVA Vial: alcantarilla cajón y cuneta.

No importa el código de la app: reimplementa las ecuaciones desde las fuentes y compara.
Fuentes (copias oficiales en ROSA P):
  HDS-5 3.ª ed., FHWA-HIF-12-026 (2012): Ec. A.1–A.3, Tabla A.1 (cartas 8–10), Tabla C.2,
    Ec. 3.5, 3.6b, 3.9, §3.1.6, §3.3.4 y ejemplos DG 1.4 y DG 1.5.
  HEC-22 4.ª ed., FHWA-HIF-24-006 (2024): Ec. 5.2 y 5.9, Ejemplo 5.3.
Contrato: `node tools/casos_vial.js entrada.json salida.json` (lo escribe Codex).
Uso: python3 tools/validar_hidraulica.py   → termina con «N fallas».
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile

G = 9.81
KU_ENTRADA = 1.811          # HDS-5 Ec. A.1–A.3, unidades SI
KU_SALIDA = 19.63           # HDS-5 Ec. 3.5, SI
KU_IZZARD = 0.376           # HEC-22 Ec. 5.2, SI
FT = 0.3048

# HDS-5 Tabla A.1 (forma, K, M, c, Y) y ke de la Tabla C.2.
ENTRADAS = {
    '8-1': (1, 0.026, 1.0, 0.0347, 0.81, 0.4),
    '8-2': (1, 0.061, 0.75, 0.0400, 0.80, 0.5),
    '8-3': (1, 0.061, 0.75, 0.0423, 0.82, 0.7),
    '9-1': (2, 0.510, 0.667, 0.0309, 0.80, 0.2),
    '10-2': (2, 0.495, 0.667, 0.0314, 0.82, 0.2),
    '10-3': (2, 0.486, 0.667, 0.0252, 0.865, 0.2),
}

fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def cerca(a, b, tol_rel, tol_abs=1e-6):
    return a is not None and b is not None and abs(a - b) <= max(tol_rel * abs(b), tol_abs)


def biseccion(f, a, b, n=200):
    fa = f(a)
    for _ in range(n):
        m = (a + b) / 2
        fm = f(m)
        if (fm > 0) == (fa > 0):
            a, fa = m, fm
        else:
            b = m
    return (a + b) / 2


# ---------- cajón (por celda) ----------
def hw_entrada(q, B, D, S, ent):
    forma, K, M, c, Y, _ = ENTRADAS[ent]
    A = B * D
    x = KU_ENTRADA * q / (A * math.sqrt(D))
    dc = min((q / B) ** 2 / G, 1e9) ** (1 / 3)
    Hc = 1.5 * dc
    ks = -0.5

    def no_sum(xx):
        if forma == 1:
            return Hc / D + K * xx ** M + ks * S
        return K * xx ** M

    def sum_(xx):
        return c * xx ** 2 + Y + ks * S
    if x <= 3.5:
        r, reg = no_sum(x), 'no sumergido'
    elif x >= 4.0:
        r, reg = sum_(x), 'sumergido'
    else:
        # Hc en el límite 3.5 se recalcula con el caudal de ese límite
        q35 = 3.5 * A * math.sqrt(D) / KU_ENTRADA
        dc35 = ((q35 / B) ** 2 / G) ** (1 / 3)
        h35 = (1.5 * dc35 / D + K * 3.5 ** M + ks * S) if forma == 1 else K * 3.5 ** M
        h40 = sum_(4.0)
        r, reg = h35 + (h40 - h35) * (x - 3.5) / 0.5, 'transicion'
    return r * D, x, reg, min(dc, D)


def tirante_normal(q, B, n, S):
    if S <= 0:
        return math.inf

    def f(y):
        A = B * y
        R = A / (B + 2 * y)
        return A * R ** (2 / 3) * math.sqrt(S) / n - q
    return biseccion(f, 1e-6, 100.0)


def hw_salida(q, B, D, L, S, n, ke, TW, dc):
    A = B * D
    R = A / (2 * (B + D))
    V = q / A
    H = (1 + ke + KU_SALIDA * n ** 2 * L / R ** 1.33) * V ** 2 / (2 * G)
    ho = max(TW, (dc + D) / 2)
    hw = H + ho - L * S
    metodo = 'aproximado'
    if hw < 0.75 * D:
        hw = remanso(q, B, D, L, S, n, ke, max(min(TW, D), dc))
        metodo = 'remanso' if hw is not None else 'supercritico'
    return hw, metodo


def remanso(q, B, D, L, S, n, ke, y0, pasos=200):
    """Paso estándar aguas arriba desde la salida, sección rectangular por celda."""
    dx = L / pasos

    def energia(y):
        return y + (q / (B * y)) ** 2 / (2 * G)

    def sf(y):
        A = B * y
        R = A / (B + 2 * y)
        return (n * q / A) ** 2 / R ** (4 / 3)
    y = y0
    for _ in range(pasos):
        e2, s2 = energia(y), sf(y)
        # z1 = z2 + S·dx; E1 + z1 = E2 + z2 + dx·(Sf1+Sf2)/2
        def f(y1):
            return energia(y1) + S * dx - e2 - dx * (sf(y1) + s2) / 2
        yc = (q ** 2 / (G * B ** 2)) ** (1 / 3)
        lo, hi = yc * 1.0000001, max(D, y) * 3
        if f(lo) > 0:
            return None   # el perfil llega al crítico: flujo supercrítico, la salida no controla
        y1 = biseccion(f, lo, hi)
        y = min(y1, D)
    v = q / (B * y)
    return y + (1 + ke) * v ** 2 / (2 * G)


def cajon(d):
    Qd = d['Q'] * d.get('fClima', 1.0)
    nc = d.get('nCeldas', 1)
    q = Qd / nc
    B, D, L, S = d['B'], d['D'], d['L'], d['S']
    n = d.get('n', 0.012)
    ent = d['entrada']
    ke = ENTRADAS[ent][5]
    TW = d.get('TW', 0.0)

    def hw_de(qc):
        hi, x, reg, dc = hw_entrada(qc, B, D, S, ent)
        ho, met = hw_salida(qc, B, D, L, S, n, ke, TW, dc)
        return (hi if ho is None else max(hi, ho)), hi, ho, x, reg, dc, met
    HW, HWi, HWo, x, reg, dc, met = hw_de(q)
    control = 'entrada' if HWo is None or HWi >= HWo else 'salida'
    cota = d['cotaEntrada'] + HW
    sob = {'hay': False, 'Qcajon': Qd, 'Qcorona': 0.0, 'HWr': 0.0}
    if 'cotaCorona' in d and cota > d['cotaCorona']:
        Cd = 0.552 * d.get('kt', 1.0) * d.get('Cr', 3.0)
        Lr = d['longitudCorona']

        def f(qb):
            hwb = hw_de(qb / nc)[0]
            hr = d['cotaEntrada'] + hwb - d['cotaCorona']
            qo = Cd * Lr * max(hr, 0) ** 1.5
            return qb + qo - Qd
        qb = biseccion(f, 1e-6, Qd)
        hwb = hw_de(qb / nc)[0]
        hr = d['cotaEntrada'] + hwb - d['cotaCorona']
        sob = {'hay': True, 'Qcajon': qb, 'Qcorona': Qd - qb, 'HWr': hr}
        # Con sobrevertido, todo el estado hidráulico se informa con el caudal que pasa por el cajón.
        HW, HWi, HWo, x, reg, dc, met = hw_de(qb / nc)
        control = 'entrada' if HWo is None or HWi >= HWo else 'salida'
        cota = d['cotaEntrada'] + HW
    qs = sob['Qcajon'] / nc
    dcs = min(((qs / B) ** 2 / G) ** (1 / 3), D)
    if control == 'entrada':
        ys = min(tirante_normal(qs, B, n, S), D)
    else:
        ys = min(max(dcs, TW), D)
    vs = qs / (B * ys)
    return {'Qd': Qd, 'qCelda': sob['Qcajon'] / nc, 'x': x, 'regimen': reg, 'dc': dc, 'HWi': HWi, 'HWo': HWo,
            'metodoSalida': met, 'control': control, 'HW': HW, 'cotaHW': cota, 'ke': ke,
            'sobrevertido': sob, 'ySalida': ys, 'vSalida': vs}


# ---------- cuneta en V (HEC-22) ----------
def cuneta(d):
    if 'Q' in d:
        Q = d['Q']
    else:
        Q = d['C'] * d['i'] * (d['anchoTributario'] * d['longitud'] / 1e4) / 360
    Qd = Q * d.get('fClima', 1.0)
    sx1, sx2 = 1 / d['z1'], 1 / d['z2']
    sx = sx1 * sx2 / (sx1 + sx2)
    n, SL = d['n'], d['SL']
    T = (Qd * n / (KU_IZZARD * sx ** (5 / 3) * math.sqrt(SL))) ** 0.375
    y = T * sx
    A = T * y / 2
    Tmax = d['h'] * (d['z1'] + d['z2'])
    Qmax = KU_IZZARD / n * sx ** (5 / 3) * math.sqrt(SL) * Tmax ** (8 / 3)
    return {'Qd': Qd, 'Sx': sx, 'T': T, 'y': y, 'V': Qd / A, 'Qmax': Qmax, 'cumple': y <= d['h']}


# ---------- casos ----------
def casos():
    c = []
    # HDS-5 DG 1.4: Q50 = 300 ft³/s, TW 4 ft, S 0.02, L 250 ft, invert 100 ft, bordes rectos (carta 8, escala 2)
    base = {'Q': 300 * FT ** 3, 'TW': 4 * FT, 'S': 0.02, 'L': 250 * FT, 'cotaEntrada': 100 * FT, 'n': 0.012}
    c.append({'id': 'DG1.4-6x5', 'tipo': 'cajon', 'datos': {**base, 'B': 6 * FT, 'D': 5 * FT, 'entrada': '8-2'}})
    c.append({'id': 'DG1.4-5x5', 'tipo': 'cajon', 'datos': {**base, 'B': 5 * FT, 'D': 5 * FT, 'entrada': '8-2'}})
    c.append({'id': 'DG1.4-5x5-bisel', 'tipo': 'cajon', 'datos': {**base, 'B': 5 * FT, 'D': 5 * FT, 'entrada': '10-2'}})
    # HDS-5 DG 1.5: cajón 7x7 ft con muro de cabeza y bordes rectos, S 0.05, L 200 ft
    for qcfs, tw in ((400, 2.6), (600, 3.1)):
        c.append({'id': f'DG1.5-{qcfs}', 'tipo': 'cajon', 'datos': {
            'Q': qcfs * FT ** 3, 'TW': tw * FT, 'S': 0.05, 'L': 200 * FT, 'cotaEntrada': 100 * FT,
            'B': 7 * FT, 'D': 7 * FT, 'entrada': '8-2', 'n': 0.012}})
    # HEC-22 Ejemplo 5.3, paso 2: Q 0.050 m³/s, Sx1 0.25, Sx2 0.04, SL 0.01, n 0.016
    c.append({'id': 'HEC22-5.3', 'tipo': 'cuneta', 'datos': {
        'Q': 0.050, 'z1': 4.0, 'z2': 25.0, 'SL': 0.01, 'n': 0.016, 'h': 0.30}})
    # Casos aleatorios reproducibles
    rnd = random.Random(88)
    for k in range(30):
        B = rnd.choice([1.0, 1.5, 2.0, 2.5, 3.0])
        D = rnd.choice([1.0, 1.5, 2.0, 2.5])
        d = {'Q': round(rnd.uniform(0.5, 25), 3), 'fClima': rnd.choice([1.0, 1.1, 1.2]),
             'B': B, 'D': D, 'nCeldas': rnd.choice([1, 1, 2, 3]), 'L': round(rnd.uniform(10, 60), 1),
             'S': rnd.choice([0.002, 0.005, 0.01, 0.03]), 'n': 0.012, 'entrada': rnd.choice(list(ENTRADAS)),
             'TW': round(rnd.uniform(0, 1.5), 2), 'cotaEntrada': 100.0}
        if k % 3 == 0:
            d.update({'cotaCorona': 100.0 + D + rnd.choice([0.3, 0.8, 1.5]), 'longitudCorona': 60.0,
                      'Cr': 3.0, 'kt': 1.0})
        c.append({'id': f'cajon-{k}', 'tipo': 'cajon', 'datos': d})
    for k in range(15):
        d = {'C': rnd.choice([0.7, 0.8, 0.9]), 'i': rnd.choice([60, 90, 120]),
             'anchoTributario': rnd.choice([5, 10, 20]), 'longitud': rnd.choice([100, 400, 900]),
             'fClima': rnd.choice([1.0, 1.15]), 'z1': rnd.choice([2, 3, 4]), 'z2': rnd.choice([1, 1.5, 2]),
             'SL': rnd.choice([0.005, 0.02, 0.06]), 'n': 0.016, 'h': rnd.choice([0.15, 0.3, 0.45])}
        c.append({'id': f'cuneta-{k}', 'tipo': 'cuneta', 'datos': d})
    return c


def correr_app(lista):
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with tempfile.TemporaryDirectory() as t:
        ent, sal = os.path.join(t, 'e.json'), os.path.join(t, 's.json')
        with open(ent, 'w') as f:
            json.dump(lista, f)
        subprocess.run(['node', 'tools/casos_vial.js', ent, sal], cwd=raiz, check=True)
        with open(sal) as f:
            return {r['id']: r for r in json.load(f)}


def main():
    lista = casos()
    ref = {c['id']: (cajon(c['datos']) if c['tipo'] == 'cajon' else cuneta(c['datos'])) for c in lista}

    # 1) La reimplementación reproduce los valores publicados.
    publicados = [
        ('DG1.4-6x5', 'HWi', 7.9 * FT, 0.04, 'HDS-5 DG 1.4 paso 3 (nomograma)'),
        ('DG1.4-5x5', 'HWi', 9.65 * FT, 0.03, 'HDS-5 DG 1.4.2, HY-8'),
        ('DG1.4-5x5', 'vSalida', 20.8 * FT, 0.05, 'HDS-5 DG 1.4 paso 7 (tirante normal)'),
        ('DG1.4-5x5-bisel', 'HWi', 8.6 * FT, 0.04, 'HDS-5 DG 1.4 paso 6'),
        ('DG1.5-400', 'HWi', 8.1 * FT, 0.05, 'HDS-5 DG 1.5.1 (nomograma)'),
        ('DG1.5-600', 'HWi', 11.6 * FT, 0.04, 'HDS-5 DG 1.5.1 (nomograma)'),
        ('HEC22-5.3', 'T', 6.4 * FT, 0.02, 'HEC-22 Ej. 5.3 paso 2'),
    ]
    for cid, campo, valor, tol, fuente in publicados:
        if not cerca(ref[cid][campo], valor, tol):
            falla(f'referencia propia {cid}.{campo} = {ref[cid][campo]:.3f}, publicado {valor:.3f} ({fuente})')
    for cid in ('DG1.4-6x5', 'DG1.4-5x5', 'DG1.4-5x5-bisel', 'DG1.5-400', 'DG1.5-600'):
        if ref[cid]['control'] != 'entrada':
            falla(f'referencia propia {cid}: HDS-5 indica control de entrada')

    # 2) La app coincide con la reimplementación y con lo publicado.
    app = correr_app(lista)
    for cid, campo, valor, tol, fuente in publicados:
        r = app.get(cid, {}).get('resultado', {})
        if not cerca(r.get(campo), valor, tol):
            falla(f'{cid}.{campo} = {r.get(campo)}; publicado {valor:.3f} ({fuente})')
    campos_cajon = ['Qd', 'qCelda', 'x', 'dc', 'HWi', 'HWo', 'HW', 'cotaHW', 'ke', 'ySalida', 'vSalida']
    for c in lista:
        cid = c['id']
        if cid not in app or not app[cid].get('ok'):
            falla(f'{cid}: la app no devolvió resultado ({app.get(cid, {}).get("errores")})')
            continue
        r, e = app[cid]['resultado'], ref[cid]
        if c['tipo'] == 'cajon':
            for k in campos_cajon:
                if e[k] is None:
                    if r.get(k) is not None:
                        falla(f'{cid}.{k}: app {r.get(k)}; se esperaba null (flujo supercrítico)')
                    continue
                if not cerca(r.get(k), e[k], 0.02, 1e-3):
                    falla(f'{cid}.{k}: app {r.get(k)} ≠ {e[k]:.4f}')
            for k in ('control', 'regimen', 'metodoSalida'):
                if r.get(k) != e[k]:
                    falla(f'{cid}.{k}: app {r.get(k)} ≠ {e[k]}')
            so, se = r.get('sobrevertido') or {}, e['sobrevertido']
            if bool(so.get('hay')) != se['hay']:
                falla(f'{cid}: sobrevertido app {so.get("hay")} ≠ {se["hay"]}')
            elif se['hay']:
                for k in ('Qcajon', 'Qcorona', 'HWr'):
                    if not cerca(so.get(k), se[k], 0.03, 2e-3):
                        falla(f'{cid}.sobrevertido.{k}: app {so.get(k)} ≠ {se[k]:.4f}')
                if not cerca((so.get('Qcajon') or 0) + (so.get('Qcorona') or 0), e['Qd'], 0.005):
                    falla(f'{cid}: Qcajon + Qcorona ≠ Qd')
            if c['datos'].get('fClima', 1.0) != 1.0 and not any('clim' in a.lower() for a in r.get('avisos', []) + r.get('notas', [])):
                falla(f'{cid}: con fClima ≠ 1 la app debe declarar el multiplicador climático en avisos o notas')
        else:
            for k in ('Qd', 'Sx', 'T', 'y', 'V', 'Qmax'):
                if not cerca(r.get(k), e[k], 0.01, 1e-4):
                    falla(f'{cid}.{k}: app {r.get(k)} ≠ {e[k]:.5f}')
            if bool(r.get('cumple')) != e['cumple']:
                falla(f'{cid}.cumple: app {r.get("cumple")} ≠ {e["cumple"]}')

    # 3) Datos no válidos: la app responde ok=false con mensaje, sin excepción.
    malos = [
        {'id': 'malo-B', 'tipo': 'cajon', 'datos': {'Q': 5, 'B': 0, 'D': 1, 'L': 20, 'S': 0.01, 'entrada': '8-2', 'TW': 0, 'cotaEntrada': 0}},
        {'id': 'malo-entrada', 'tipo': 'cajon', 'datos': {'Q': 5, 'B': 2, 'D': 1, 'L': 20, 'S': 0.01, 'entrada': '99-9', 'TW': 0, 'cotaEntrada': 0}},
        {'id': 'malo-SL', 'tipo': 'cuneta', 'datos': {'Q': 0.05, 'z1': 3, 'z2': 1, 'SL': 0, 'n': 0.016, 'h': 0.3}},
    ]
    am = correr_app(malos)
    for m in malos:
        r = am.get(m['id'])
        if not r or r.get('ok') or not r.get('errores'):
            falla(f'{m["id"]}: se esperaba ok=false con errores')

    print(f'{len(lista)} casos, {len(publicados)} valores publicados')
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
