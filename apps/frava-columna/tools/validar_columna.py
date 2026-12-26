#!/usr/bin/env python3
"""Validador independiente de FRAVA Columna (tarea 102): diagrama de interacción, verificación y esbeltez.
Lo escribe Claude; Codex no lo modifica.

Reimplementa desde `codex/fuentes/columna.md` (ACI 318-08 según el texto de NSR-10 Título C; §10 = cómo se combina).
Unidades: mm, MPa, kN, kN·m.

Contrato con la app: `node tools/casos_columna.js entrada.json salida.json` (lo escribe Codex).
  - Entrada: lista {id, tipo: 'diagrama' | 'verificar' | 'esbeltez', datos}.  Salida: lista {id, ok, errores, resultado}.
Uso: python3 tools/validar_columna.py   (desde apps/frava-columna) → termina con «N fallas».
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
ES = 200000.0
fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def cerca(a, b, rel=0.005, abs_=0.05):
    return isinstance(a, (int, float)) and not isinstance(a, bool) and abs(a - b) <= max(abs_, rel * abs(b))


class Invalido(ValueError):
    pass


def exige(cond, msg):
    if not cond:
        raise Invalido(msg)


# ---------------------------------------------------------------- sección
def beta1(fc):
    return 0.85 if fc <= 28 else max(0.65, 0.85 - 0.05 * (fc - 28) / 7)


def capas(b, h, arm):
    """Armado perimetral: barrasX por cara perpendicular a h, barrasY por cara lateral (con las esquinas)."""
    nx, ny, db = arm['barrasX'], arm['barrasY'], arm['diametro']
    exige(nx == int(nx) and ny == int(ny) and nx >= 2 and ny >= 2, 'al menos 2 barras por cara')
    d0 = arm.get('recubrimiento', 40) + arm.get('estribo', 10) + db / 2
    exige(h - 2 * d0 > 0 and b - 2 * d0 > 0, 'el armado no cabe en la sección')
    Ab = math.pi * db ** 2 / 4
    return [(d0 + j * (h - 2 * d0) / (ny - 1), (nx if j in (0, ny - 1) else 2) * Ab) for j in range(int(ny))]


class Seccion:
    def __init__(self, d, girada=False):
        self.b, self.h = (d['h'], d['b']) if girada else (d['b'], d['h'])
        self.fc, self.fy = d.get('fc', 21), d.get('fy', 420)
        arm = d['armado']
        for v in (self.b, self.h, arm['diametro']):
            exige(v > 0, 'los datos deben ser positivos')
        exige(17 <= self.fc <= 70 and 280 <= self.fy <= 550, 'material fuera de rango')
        if girada:
            arm = dict(arm, barrasX=arm['barrasY'], barrasY=arm['barrasX'])
        self.capas = capas(self.b, self.h, arm)
        self.espiral = d.get('refuerzoTransversal', 'estribos') == 'espiral'
        exige(d.get('refuerzoTransversal', 'estribos') in ('estribos', 'espiral'), 'refuerzo transversal no válido')
        self.phic = 0.75 if self.espiral else 0.65
        self.fmax = d.get('factorPnMax', 0.80 if self.espiral else 0.75)
        exige(0.5 <= self.fmax <= 1, 'factorPnMax fuera de rango')
        self.Ast = sum(a for _, a in self.capas)
        self.Ag = self.b * self.h
        self.Po = (0.85 * self.fc * (self.Ag - self.Ast) + self.fy * self.Ast) / 1000
        self.phiPnMax = self.fmax * self.phic * self.Po
        self.dt = self.capas[-1][0]
        self.ety = self.fy / ES
        self.b1 = beta1(self.fc)

    def phi(self, et):
        if et <= self.ety:
            return self.phic
        if et >= 0.005:
            return 0.90
        return self.phic + (et - self.ety) * (0.90 - self.phic) / (0.005 - self.ety)

    def punto(self, c):
        a = min(self.b1 * c, self.h)
        Cc = 0.85 * self.fc * a * self.b
        P, M = Cc, Cc * (self.h / 2 - a / 2)
        for di, As in self.capas:
            fs = max(-self.fy, min(self.fy, ES * 0.003 * (c - di) / c))
            P += fs * As
            M += fs * As * (self.h / 2 - di)
        et = 0.003 * (self.dt - c) / c
        f = self.phi(et)
        return {'c': c, 'Pn': P / 1000, 'Mn': M / 1e6, 'et': et, 'phi': f, 'phiPn': f * P / 1000, 'phiMn': f * M / 1e6}

    def rayo(self, e_mm):
        """Punto del diagrama con excentricidad e = Mn/Pn (compresión)."""
        if e_mm <= 1e-9:
            return None
        f = lambda c: self.punto(c)['Mn'] * 1000 - e_mm * self.punto(c)['Pn']
        lo, hi = 1e-3 * self.h, 20 * self.h
        exige(f(lo) > 0 > f(hi), 'no se halla el punto del diagrama para esa excentricidad')
        for _ in range(200):
            mid = (lo + hi) / 2
            if f(mid) > 0:
                lo = mid
            else:
                hi = mid
        return self.punto((lo + hi) / 2)

    def capacidad(self, Pu, Mu):
        """φPn sobre el rayo de excentricidad Mu/Pu, limitado por φPn,máx."""
        p = self.rayo(abs(Mu) * 1000 / Pu)
        if p is None:
            return self.phiPnMax, 0.0, None
        return min(p['phiPn'], self.phiPnMax), p['phiMn'], p


def cuantia(s, d):
    rho = s.Ast / s.Ag
    return rho, 0.01 <= rho <= d.get('cuantiaMax', 0.04)


def diagrama(d):
    s = Seccion(d)
    cb = 0.003 * s.dt / (0.003 + s.ety)
    rho, ok = cuantia(s, d)
    return {'Ast': s.Ast, 'cuantia': rho, 'cumpleCuantia': ok, 'beta1': s.b1, 'Po': s.Po, 'phiPnMax': s.phiPnMax,
            'balanceado': s.punto(cb), 'traccionControlada': s.punto(0.375 * s.dt),
            'traccionPura': {'Pn': -s.Ast * s.fy / 1000, 'phiPn': -0.9 * s.Ast * s.fy / 1000},
            'curva': [s.punto(s.h * (1.30 - 0.05 * i)) for i in range(26)]}


def verificar(d):
    Pu, Mux, Muy = d['Pu'], abs(d.get('Mux', 0)), abs(d.get('Muy', 0))
    exige(Pu > 0, 'solo compresión: Pu debe ser positivo')
    sx = Seccion(d)
    rho, okc = cuantia(sx, d)
    r = {'cuantia': rho, 'cumpleCuantia': okc, 'Po': sx.Po, 'phiPnMax': sx.phiPnMax}
    if Muy == 0:
        cap, m, _ = sx.capacidad(Pu, Mux)
        r.update(phiPn=cap, phiMn=m, biaxial=False)
    else:
        sy = Seccion(d, girada=True)
        px, _, qx = sx.capacidad(Pu, Mux)
        py, _, qy = sy.capacidad(Pu, Muy)
        cap = min(1 / (1 / px + 1 / py - 1 / (sx.phic * sx.Po)), sx.phiPnMax)
        r.update(phiPnx=px, phiPny=py, phiPn=cap, biaxial=True)
    r['relacion'] = Pu / cap
    r['cumple'] = r['relacion'] <= 1 and okc
    return r


def esbeltez(d):
    b, h, lu, k = d['b'], d['h'], d['lu'], d.get('k', 1.0)
    Pu, M2, M1 = d['Pu'], abs(d['M2']), d.get('M1', 0)
    fc, bd = d.get('fc', 21), d.get('betaDns', 0.6)
    for v in (b, h, lu, k, Pu):
        exige(v > 0, 'los datos deben ser positivos')
    exige(17 <= fc <= 70 and 0 <= bd <= 1 and abs(M1) <= M2 + 1e-9, 'dato fuera de rango (|M1| ≤ M2, 0 ≤ βdns ≤ 1)')
    rel = M1 / M2 if M2 > 0 else 1.0
    esb, lim = k * lu / (0.30 * h), min(40.0, 34 - 12 * rel)
    M2min = Pu * (15 + 0.03 * h) / 1000
    r = {'esbeltez': esb, 'limite': lim, 'esbelta': esb > lim, 'M2min': M2min}
    if not r['esbelta']:
        r.update(delta=1.0, Mc=M2, cumple=True)
        return r
    Cm = 1.0 if (d.get('cargaTransversal') or M2 == 0) else 0.6 + 0.4 * rel
    EI = 0.4 * 4700 * math.sqrt(fc) * b * h ** 3 / 12 / (1 + bd)
    Pc = math.pi ** 2 * EI / (k * lu) ** 2 / 1000
    exige(Pu < 0.75 * Pc, 'Pu alcanza 0.75·Pc: la columna es inestable')
    delta = max(1.0, Cm / (1 - Pu / (0.75 * Pc)))
    r.update(Cm=Cm, EI=EI / 1e9, Pc=Pc, delta=delta, Mc=delta * max(M2, M2min), cumple=delta <= 1.4)
    return r


FUNCS = {'diagrama': diagrama, 'verificar': verificar, 'esbeltez': esbeltez}


def referencia(caso):
    try:
        return FUNCS[caso['tipo']](caso['datos'])
    except Invalido:
        return None


# ---------------------------------------------------------------- casos
def casos():
    rnd = random.Random(102)
    base = {'b': 400, 'h': 400, 'fc': 25, 'fy': 420,
            'armado': {'barrasX': 3, 'barrasY': 3, 'diametro': 20, 'recubrimiento': 40, 'estribo': 10}}
    cs = [{'id': 'dia-control', 'tipo': 'diagrama', 'datos': base},
          {'id': 'dia-espiral', 'tipo': 'diagrama', 'datos': dict(base, refuerzoTransversal='espiral')},
          {'id': 'dia-fc35', 'tipo': 'diagrama', 'datos': dict(base, fc=35, h=600)},
          {'id': 'dia-aci', 'tipo': 'diagrama', 'datos': dict(base, factorPnMax=0.80, cuantiaMax=0.08)},
          {'id': 'dia-mal', 'tipo': 'diagrama', 'datos': dict(base, b=80)},
          {'id': 'ver-centrada', 'tipo': 'verificar', 'datos': dict(base, Pu=1500)},
          {'id': 'ver-uniaxial', 'tipo': 'verificar', 'datos': dict(base, Pu=900, Mux=150)},
          {'id': 'ver-traccion', 'tipo': 'verificar', 'datos': dict(base, Pu=200, Mux=180)},
          {'id': 'ver-biaxial', 'tipo': 'verificar', 'datos': dict(base, Pu=1200, Mux=80, Muy=60)},
          {'id': 'ver-mal', 'tipo': 'verificar', 'datos': dict(base, Pu=-50, Mux=20)},
          {'id': 'esb-corta', 'tipo': 'esbeltez', 'datos': {'b': 400, 'h': 400, 'fc': 25, 'lu': 3000, 'Pu': 900, 'M2': 80, 'M1': -40}},
          {'id': 'esb-esbelta', 'tipo': 'esbeltez', 'datos': {'b': 300, 'h': 300, 'fc': 25, 'lu': 4500, 'Pu': 500, 'M2': 40, 'M1': 40}},
          {'id': 'esb-min', 'tipo': 'esbeltez', 'datos': {'b': 300, 'h': 300, 'fc': 25, 'lu': 4500, 'Pu': 500, 'M2': 0}},
          {'id': 'esb-mal', 'tipo': 'esbeltez', 'datos': {'b': 200, 'h': 200, 'fc': 21, 'lu': 9000, 'Pu': 900, 'M2': 30, 'M1': 30}}]

    def seccion():
        b, h = rnd.choice([300, 350, 400, 500]), rnd.choice([300, 400, 500, 600])
        return {'b': b, 'h': h, 'fc': rnd.choice([21, 25, 28, 35]), 'fy': rnd.choice([420, 420, 500]),
                'refuerzoTransversal': rnd.choice(['estribos', 'estribos', 'espiral']),
                'armado': {'barrasX': rnd.choice([2, 3, 4]), 'barrasY': rnd.choice([2, 3, 4]),
                           'diametro': rnd.choice([16, 20, 25]), 'recubrimiento': 40, 'estribo': rnd.choice([8, 10])}}
    for k in range(25):
        cs.append({'id': 'dia-%02d' % k, 'tipo': 'diagrama', 'datos': seccion()})
    for k in range(50):
        s = seccion()
        po = Seccion(s).Po
        Pu = round(po * rnd.uniform(0.05, 0.6), 1)
        s.update(Pu=Pu, Mux=round(Pu * s['h'] / 1000 * rnd.choice([0, 0.05, 0.15, 0.3, 0.6]), 1),
                 Muy=round(Pu * s['b'] / 1000 * rnd.choice([0, 0, 0.05, 0.15]), 1))
        cs.append({'id': 'ver-%02d' % k, 'tipo': 'verificar', 'datos': s})
    for k in range(30):
        h = rnd.choice([300, 400, 500])
        M2 = rnd.uniform(20, 200)
        cs.append({'id': 'esb-%02d' % k, 'tipo': 'esbeltez', 'datos': {
            'b': rnd.choice([300, 400]), 'h': h, 'fc': rnd.choice([21, 25, 28]), 'lu': rnd.choice([2800, 3500, 4500, 6000]),
            'k': rnd.choice([1.0, 1.0, 0.8]), 'Pu': round(rnd.uniform(200, 1500), 1), 'M2': round(M2, 1),
            'M1': round(M2 * rnd.choice([-1, -0.5, 0, 0.5, 1]), 1), 'betaDns': rnd.choice([0.4, 0.6, 0.8]),
            'cargaTransversal': rnd.choice([False, False, True])}})
    return cs


def autoprueba():
    """Caso de control de la ficha §8 y comprobaciones C1 y C2 de EST-016."""
    ok = True

    def igual(nombre, v, esp, rel=0.001):
        nonlocal ok
        if not cerca(v, esp, rel, 0.02):
            ok = False
            falla('autoprueba %s: %.4f, se esperaba %.4f' % (nombre, v, esp))
    s = Seccion(casos()[0]['datos'])
    igual('Ast', s.Ast, 2512, 0.001)
    igual('Po', s.Po, 4401.66)
    igual('φPn,máx', s.phiPnMax, 2145.81)
    for c, Pn, Mn, phi in ((400, 3558.8, 130.22, 0.65), (200, 1445.0, 276.95, 0.65), (127.5, 610.5, 231.60, 0.90),
                           (100, 289.2, 200.83, 0.90)):
        p = s.punto(c)
        igual('Pn con c = %g' % c, p['Pn'], Pn)
        igual('Mn con c = %g' % c, p['Mn'], Mn)
        igual('φ con c = %g' % c, p['phi'], phi)
    igual('c balanceado', 0.003 * s.dt / (0.003 + s.ety), 200.0)
    igual('β1 con 35 MPa', beta1(35), 0.80)
    igual('C1 EST-016 excentricidad mínima', 15 + 0.03 * 300, 24)
    p = s.rayo(276.95 / 1445.0 * 1000)
    igual('rayo de vuelta al punto balanceado', p['c'], 200.0, 0.002)
    return ok


PUNTO = ['c', 'Pn', 'Mn', 'phi', 'phiPn', 'phiMn']
CAMPOS = {'diagrama': ['Ast', 'cuantia', 'beta1', 'Po', 'phiPnMax'],
          'verificar': ['cuantia', 'Po', 'phiPnMax', 'phiPn', 'phiMn', 'phiPnx', 'phiPny', 'relacion'],
          'esbeltez': ['esbeltez', 'limite', 'M2min', 'Cm', 'EI', 'Pc', 'delta', 'Mc']}
LOGICOS = {'diagrama': ['cumpleCuantia'], 'verificar': ['cumpleCuantia', 'biaxial'], 'esbeltez': ['esbelta']}


def comparar_punto(pid, app, ref, campos=PUNTO):
    if not isinstance(app, dict):
        return falla('%s: falta el punto' % pid)
    for k in campos:
        if not cerca(app.get(k), ref[k], 0.005, 0.05 if k != 'phi' else 0.002):
            falla('%s: %s = %s, esperado %.5g' % (pid, k, app.get(k), ref[k]))
    if 'et' in ref and not cerca(app.get('et'), ref['et'], 0.005, 2e-5):
        falla('%s: et = %s, esperado %.5f' % (pid, app.get('et'), ref['et']))


def comparar(caso, app, ref):
    pid, tipo = caso['id'], caso['tipo']
    for k in CAMPOS[tipo]:
        if k in ref and not cerca(app.get(k), ref[k], 0.005, 1e-4 if k in ('cuantia', 'relacion', 'delta', 'Cm') else 0.05):
            falla('%s: %s = %s, esperado %.5g' % (pid, k, app.get(k), ref[k]))
    for k in LOGICOS[tipo]:
        if app.get(k) != ref[k]:
            falla('%s: %s = %s, esperado %s' % (pid, k, app.get(k), ref[k]))
    if tipo == 'diagrama':
        comparar_punto(pid + '.balanceado', app.get('balanceado'), ref['balanceado'])
        comparar_punto(pid + '.traccionControlada', app.get('traccionControlada'), ref['traccionControlada'])
        comparar_punto(pid + '.traccionPura', app.get('traccionPura'), ref['traccionPura'], ['Pn', 'phiPn'])
        curva = app.get('curva') or []
        if len(curva) != len(ref['curva']):
            return falla('%s: la curva tiene %d puntos, se esperan %d' % (pid, len(curva), len(ref['curva'])))
        for i, (a, r) in enumerate(zip(curva, ref['curva'])):
            comparar_punto('%s.curva[%d]' % (pid, i), a, r)
    else:
        limite = abs(ref['relacion'] - 1) < 0.005 if tipo == 'verificar' else abs(ref['delta'] - 1.4) < 0.005
        if not limite and app.get('cumple') != ref['cumple']:
            falla('%s: cumple = %s, esperado %s' % (pid, app.get('cumple'), ref['cumple']))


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
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_columna.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_columna.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
            print('%d fallas' % len(fallas))
            return 1
        with open(sal, encoding='utf-8') as f:
            salida = {r['id']: r for r in json.load(f)}
    for caso in cs:
        r, ref = salida.get(caso['id']), referencia(caso)
        if r is None:
            falla('%s: sin resultado' % caso['id'])
        elif ref is None:
            if r.get('ok'):
                falla('%s: la app acepta un caso no válido' % caso['id'])
            elif not r.get('errores'):
                falla('%s: rechazo sin mensaje de error' % caso['id'])
        elif not r.get('ok'):
            falla('%s: la app lo rechaza: %s' % (caso['id'], r.get('errores')))
        else:
            comparar(caso, r.get('resultado') or {}, ref)
    print('%d casos, %d fallas' % (len(cs), len(fallas)))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
