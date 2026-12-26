#!/usr/bin/env python3
"""Validador independiente de FRAVA Columna versión 2 (tarea 117): sección circular y refuerzo transversal.
Lo escribe Claude; Codex no lo modifica.

Fuente: `codex/fuentes/columna.md` (NSR-10 C.10; ACI 318-08 según ese texto) y, para esta ampliación:
  C.10.10.1.2 (p. 164): r = 0.25·D en elementos circulares.
  C.10.9.2 (p. 160): al menos 4 barras dentro de estribos circulares y 6 con espiral.
  C.10.9.3 (p. 160): ρs ≥ 0.45·(Ag/Ach − 1)·f'c/fyt, con fyt ≤ 700 MPa.
  C.7.10.4 (p. 118): espiral de barra no menor de 10 mm y espaciamiento libre entre 25 y 75 mm.
  C.7.10.5 (p. 119): estribo de 10 mm con barras de hasta 32 mm y de 12 mm con mayores; separación no mayor que
  16 diámetros de barra longitudinal, 48 del estribo ni la menor dimensión de la columna.

Contrato: los tipos de la versión 1 ('diagrama', 'verificar', 'esbeltez') aceptan `seccion: 'circular'` con `D` en
lugar de `b` y `h`, y armado {barras, diametro, recubrimiento, estribo}. Tipo nuevo 'transversal'.
Uso: python3 tools/validar_columna_v2.py [--solo-referencia]   → termina con «N fallas».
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
import validar_columna as v1  # noqa: E402

exige, Invalido, falla, fallas, ES = v1.exige, v1.Invalido, v1.falla, v1.fallas, v1.ES


class Circular(v1.Seccion):
    """Sección circular con n barras iguales repartidas en un círculo; una barra en la fibra más comprimida."""

    def __init__(self, d):
        D = d['D']
        arm = d['armado']
        n, db = arm['barras'], arm['diametro']
        self.fc, self.fy = d.get('fc', 21), d.get('fy', 420)
        exige(D > 0 and db > 0, 'los datos deben ser positivos')
        exige(17 <= self.fc <= 70 and 280 <= self.fy <= 550, 'material fuera de rango')
        tr = d.get('refuerzoTransversal', 'estribos')
        exige(tr in ('estribos', 'espiral'), 'refuerzo transversal no válido')
        self.espiral = tr == 'espiral'
        exige(n == int(n) and n >= (6 if self.espiral else 4), 'mínimo 4 barras con estribos y 6 con espiral (C.10.9.2)')
        Rs = D / 2 - arm.get('recubrimiento', 40) - arm.get('estribo', 10) - db / 2
        exige(Rs > 0, 'el armado no cabe en la sección')
        Ab = math.pi * db ** 2 / 4
        self.capas = sorted((D / 2 - Rs * math.cos(2 * math.pi * i / n), Ab) for i in range(int(n)))
        self.b = self.h = self.D = D
        self.phic = 0.75 if self.espiral else 0.65
        self.fmax = d.get('factorPnMax', 0.80 if self.espiral else 0.75)
        exige(0.5 <= self.fmax <= 1, 'factorPnMax fuera de rango')
        self.Ast = n * Ab
        self.Ag = math.pi * D ** 2 / 4
        self.Po = (0.85 * self.fc * (self.Ag - self.Ast) + self.fy * self.Ast) / 1000
        self.phiPnMax = self.fmax * self.phic * self.Po
        self.dt = self.capas[-1][0]
        self.ety = self.fy / ES
        self.b1 = v1.beta1(self.fc)

    def punto(self, c):
        R = self.D / 2
        a = min(self.b1 * c, self.D)
        th = math.acos(max(-1.0, min(1.0, (R - a) / R)))
        area = R * R * (th - math.sin(th) * math.cos(th))                      # segmento circular
        brazo = 2 * R * math.sin(th) ** 3 / (3 * (th - math.sin(th) * math.cos(th))) if area > 0 else 0.0
        Cc = 0.85 * self.fc * area
        P, M = Cc, Cc * brazo
        for di, As in self.capas:
            fs = max(-self.fy, min(self.fy, ES * 0.003 * (c - di) / c))
            P += fs * As
            M += fs * As * (R - di)
        et = 0.003 * (self.dt - c) / c
        f = self.phi(et)
        return {'c': c, 'Pn': P / 1000, 'Mn': M / 1e6, 'et': et, 'phi': f, 'phiPn': f * P / 1000, 'phiMn': f * M / 1e6}


def diagrama(d):
    s = Circular(d)
    cb = 0.003 * s.dt / (0.003 + s.ety)
    rho, ok = v1.cuantia(s, d)
    return {'Ast': s.Ast, 'cuantia': rho, 'cumpleCuantia': ok, 'beta1': s.b1, 'Po': s.Po, 'phiPnMax': s.phiPnMax,
            'balanceado': s.punto(cb), 'traccionControlada': s.punto(0.375 * s.dt),
            'traccionPura': {'Pn': -s.Ast * s.fy / 1000, 'phiPn': -0.9 * s.Ast * s.fy / 1000},
            'curva': [s.punto(s.D * (1.30 - 0.05 * i)) for i in range(26)]}


def verificar(d):
    """En la sección circular los dos momentos se componen: Mu = √(Mux² + Muy²). No se usa Bresler."""
    Pu = d['Pu']
    Mu = math.hypot(d.get('Mux', 0), d.get('Muy', 0))
    exige(Pu > 0, 'solo compresión: Pu debe ser positivo')
    s = Circular(d)
    rho, okc = v1.cuantia(s, d)
    cap, m, _ = s.capacidad(Pu, Mu)
    r = {'cuantia': rho, 'cumpleCuantia': okc, 'Po': s.Po, 'phiPnMax': s.phiPnMax, 'Mu': Mu, 'phiPn': cap, 'phiMn': m,
         'biaxial': False, 'relacion': Pu / cap}
    r['cumple'] = r['relacion'] <= 1 and okc
    return r


def esbeltez(d):
    D, lu, k = d['D'], d['lu'], d.get('k', 1.0)
    Pu, M2, M1 = d['Pu'], abs(d['M2']), d.get('M1', 0)
    fc, bd = d.get('fc', 21), d.get('betaDns', 0.6)
    for v in (D, lu, k, Pu):
        exige(v > 0, 'los datos deben ser positivos')
    exige(17 <= fc <= 70 and 0 <= bd <= 1 and abs(M1) <= M2 + 1e-9, 'dato fuera de rango')
    rel = M1 / M2 if M2 > 0 else 1.0
    esb, lim = k * lu / (0.25 * D), min(40.0, 34 - 12 * rel)
    M2min = Pu * (15 + 0.03 * D) / 1000
    r = {'esbeltez': esb, 'limite': lim, 'esbelta': esb > lim, 'M2min': M2min}
    if not r['esbelta']:
        r.update(delta=1.0, Mc=M2, cumple=True)
        return r
    Cm = 1.0 if (d.get('cargaTransversal') or M2 == 0) else 0.6 + 0.4 * rel
    EI = 0.4 * 4700 * math.sqrt(fc) * math.pi * D ** 4 / 64 / (1 + bd)
    Pc = math.pi ** 2 * EI / (k * lu) ** 2 / 1000
    exige(Pu < 0.75 * Pc, 'Pu alcanza 0.75·Pc: la columna es inestable')
    delta = max(1.0, Cm / (1 - Pu / (0.75 * Pc)))
    r.update(Cm=Cm, EI=EI / 1e9, Pc=Pc, delta=delta, Mc=delta * max(M2, M2min), cumple=delta <= 1.4)
    return r


def transversal(d):
    sec = d.get('seccion', 'rectangular')
    tr = d.get('refuerzoTransversal', 'estribos')
    dbl, dbt, s = d['diametroLongitudinal'], d['diametroTransversal'], d['separacion']
    exige(sec in ('rectangular', 'circular') and tr in ('estribos', 'espiral'), 'sección o refuerzo no válido')
    exige(dbl > 0 and dbt > 0 and s > 0, 'los datos deben ser positivos')
    menor = d['D'] if sec == 'circular' else min(d['b'], d['h'])
    exige(menor > 0, 'los datos deben ser positivos')
    if tr == 'estribos':
        dmin = 10.0 if dbl <= 32 else 12.0
        smax = min(16 * dbl, 48 * dbt, menor)
        r = dict(diametroMinimo=dmin, separacionMaxima=smax, cumpleDiametro=dbt >= dmin, cumpleSeparacion=s <= smax)
        r['cumple'] = r['cumpleDiametro'] and r['cumpleSeparacion']
        return r
    exige(sec == 'circular', 'la espiral sólo se revisa en sección circular')
    fc, fyt, rec = d.get('fc', 21), d.get('fyt', 420), d.get('recubrimiento', 40)
    exige(17 <= fc <= 70 and fyt > 0 and rec > 0, 'material fuera de rango')
    D = d['D']
    Dc = D - 2 * rec                                                       # núcleo, medido al exterior de la espiral
    exige(Dc > dbt and s > dbt, 'la espiral no cabe')
    Ag, Ach, Asp = math.pi * D ** 2 / 4, math.pi * Dc ** 2 / 4, math.pi * dbt ** 2 / 4
    rmin = 0.45 * (Ag / Ach - 1) * fc / min(fyt, 700.0)
    k = 4 * Asp * (Dc - dbt) / Dc ** 2                                     # ρs·s: volumen de espiral / volumen de núcleo
    libre = s - dbt
    r = dict(diametroMinimo=10.0, nucleo=Dc, cuantiaMinima=rmin, cuantia=k / s, pasoMaximoPorCuantia=k / rmin,
             pasoLibre=libre, cumpleDiametro=dbt >= 10, cumplePaso=25 <= libre <= 75, cumpleCuantia=k / s >= rmin)
    r['cumple'] = r['cumpleDiametro'] and r['cumplePaso'] and r['cumpleCuantia']
    return r


FUNCS = {'diagrama': diagrama, 'verificar': verificar, 'esbeltez': esbeltez, 'transversal': transversal}


def referencia(caso):
    try:
        return FUNCS[caso['tipo']](caso['datos'])
    except (Invalido, KeyError, TypeError, ZeroDivisionError):
        return None


def casos():
    rnd = random.Random(117)
    arm = {'barras': 8, 'diametro': 20, 'recubrimiento': 40, 'estribo': 10}
    base = {'seccion': 'circular', 'D': 500, 'fc': 25, 'fy': 420, 'refuerzoTransversal': 'espiral', 'armado': arm}
    esb = {'seccion': 'circular', 'D': 400, 'fc': 25, 'lu': 3000, 'Pu': 900, 'M2': 80, 'M1': -40}
    tre = {'seccion': 'rectangular', 'b': 400, 'h': 500, 'diametroLongitudinal': 20, 'diametroTransversal': 10,
           'refuerzoTransversal': 'estribos', 'separacion': 300}
    tes = {'seccion': 'circular', 'D': 500, 'diametroLongitudinal': 20, 'diametroTransversal': 10, 'fc': 25, 'fyt': 420,
           'refuerzoTransversal': 'espiral', 'separacion': 50, 'recubrimiento': 40}
    cs = []

    def add(i, tipo, base_, **k):
        cs.append({'id': i, 'tipo': tipo, 'datos': dict(base_, **k)})

    add('cir-espiral', 'diagrama', base)
    add('cir-estribos', 'diagrama', base, refuerzoTransversal='estribos')
    add('cir-6', 'diagrama', base, armado=dict(arm, barras=6))
    add('cir-4-estribos', 'diagrama', base, refuerzoTransversal='estribos', armado=dict(arm, barras=4))
    add('cir-fc35', 'diagrama', base, fc=35, D=700, armado=dict(arm, barras=12, diametro=25))
    add('cir-cuantia', 'diagrama', base, D=300, armado=dict(arm, barras=10, diametro=25))
    add('cir-mal-4-espiral', 'diagrama', base, armado=dict(arm, barras=4))
    add('cir-mal-3', 'diagrama', base, refuerzoTransversal='estribos', armado=dict(arm, barras=3))
    add('cir-mal-cabe', 'diagrama', base, D=120)
    add('cver-centrada', 'verificar', base, Pu=2000)
    add('cver-uniaxial', 'verificar', base, Pu=1500, Mux=200)
    add('cver-biaxial', 'verificar', base, Pu=1500, Mux=120, Muy=160)
    add('cver-traccion', 'verificar', base, Pu=300, Mux=250)
    add('cver-no', 'verificar', base, Pu=3500, Mux=300)
    add('cver-mal', 'verificar', base, Pu=-10, Mux=20)
    add('cesb-corta', 'esbeltez', esb)
    add('cesb-esbelta', 'esbeltez', esb, D=300, lu=4500, Pu=500, M2=40, M1=40)
    add('cesb-min', 'esbeltez', esb, D=300, lu=4500, Pu=500, M2=0, M1=0)
    add('cesb-mal', 'esbeltez', esb, D=200, lu=9000, fc=21, M2=30, M1=30)
    add('tr-estribos', 'transversal', tre)
    add('tr-estribos-16', 'transversal', tre, diametroLongitudinal=16, separacion=300)
    add('tr-estribos-36', 'transversal', tre, diametroLongitudinal=36, separacion=400)
    add('tr-estribos-36-12', 'transversal', tre, diametroLongitudinal=36, diametroTransversal=12, separacion=400)
    add('tr-estribos-angosta', 'transversal', tre, b=250, separacion=300)
    add('tr-estribos-circular', 'transversal', tes, refuerzoTransversal='estribos', separacion=300)
    add('tr-espiral', 'transversal', tes)
    add('tr-espiral-abierta', 'transversal', tes, separacion=100)
    add('tr-espiral-cerrada', 'transversal', tes, separacion=30)
    add('tr-espiral-8', 'transversal', tes, diametroTransversal=8, separacion=40)
    add('tr-espiral-12', 'transversal', tes, diametroTransversal=12, separacion=70, D=800)
    add('tr-espiral-fyt', 'transversal', tes, fyt=800)
    add('tr-mal-rect-espiral', 'transversal', tre, refuerzoTransversal='espiral')
    add('tr-mal-seccion', 'transversal', tre, seccion='hexagonal')

    def sec():
        D = rnd.choice([300, 400, 500, 600, 800])
        tr = rnd.choice(['estribos', 'espiral'])
        return {'seccion': 'circular', 'D': D, 'fc': rnd.choice([21, 25, 28, 35]), 'fy': rnd.choice([420, 420, 500]),
                'refuerzoTransversal': tr,
                'armado': {'barras': rnd.choice([6, 8, 10, 12] if tr == 'espiral' else [4, 6, 8, 12]),
                           'diametro': rnd.choice([16, 20, 25]), 'recubrimiento': 40, 'estribo': rnd.choice([8, 10])}}
    for k in range(20):
        add('cir-%02d' % k, 'diagrama', sec())
    for k in range(40):
        s = sec()
        Pu = round(Circular(s).Po * rnd.uniform(0.05, 0.6), 1)
        add('cver-%02d' % k, 'verificar', s, Pu=Pu, Mux=round(Pu * s['D'] / 1000 * rnd.choice([0, 0.05, 0.15, 0.3, 0.6]), 1),
            Muy=round(Pu * s['D'] / 1000 * rnd.choice([0, 0, 0.05, 0.15]), 1))
    for k in range(20):
        M2 = rnd.uniform(20, 200)
        add('cesb-%02d' % k, 'esbeltez', {'seccion': 'circular', 'D': rnd.choice([300, 400, 500]),
            'fc': rnd.choice([21, 25, 28]), 'lu': rnd.choice([2800, 3500, 4500, 6000]), 'k': rnd.choice([1.0, 0.8]),
            'Pu': round(rnd.uniform(200, 1500), 1), 'M2': round(M2, 1), 'M1': round(M2 * rnd.choice([-1, -0.5, 0, 0.5, 1]), 1),
            'betaDns': rnd.choice([0.4, 0.6, 0.8]), 'cargaTransversal': rnd.choice([False, False, True])})
    return cs


def autoprueba():
    ok = True

    def igual(n, a, b, rel=0.002):
        nonlocal ok
        if abs(a - b) > rel * abs(b) + 1e-9:
            ok = False
            falla('autoprueba %s: %.6g, esperado %.6g' % (n, a, b))
    s = Circular({'D': 500, 'fc': 25, 'fy': 420, 'armado': {'barras': 8, 'diametro': 20}})
    igual('Ag', s.Ag, 196349.5)
    igual('Ast', s.Ast, 8 * 314.159)
    igual('Po', s.Po, (0.85 * 25 * (196349.5 - 2513.27) + 420 * 2513.27) / 1000)
    # con c muy grande toda la sección está comprimida con fy: Pn → Po + 0.85·f'c·Ast (no se descuenta el hormigón desplazado)
    p = s.punto(1e6)
    igual('Pn comprimida', p['Pn'], (0.85 * 25 * 196349.5 + 420 * 2513.27) / 1000)
    igual('Mn comprimida', p['Mn'] + 1, 1, 1e-6)
    # semicírculo comprimido (a = R): área πR²/2 y brazo 4R/(3π)
    s2 = Circular({'D': 500, 'fc': 28, 'fy': 420, 'armado': {'barras': 8, 'diametro': 20}})
    c = 250 / 0.85
    Cc = 0.85 * 28 * math.pi * 250 ** 2 / 2
    acero = sum(max(-420, min(420, ES * 0.003 * (c - di) / c)) * a for di, a in s2.capas)
    igual('Pn semicírculo', s2.punto(c)['Pn'], (Cc + acero) / 1000)
    t = transversal({'seccion': 'circular', 'D': 500, 'diametroLongitudinal': 20, 'diametroTransversal': 10, 'fc': 25,
                     'fyt': 420, 'refuerzoTransversal': 'espiral', 'separacion': 50})
    igual('rhoMin', t['cuantiaMinima'], 0.45 * (500 ** 2 / 420 ** 2 - 1) * 25 / 420)
    igual('rho', t['cuantia'], 4 * 78.5398 * 410 / (420 ** 2 * 50))
    return ok


def cmp_transversal(i, a, r):
    for k, v in r.items():
        w = a.get(k)
        if isinstance(v, bool):
            if w is not v:
                falla('%s: %s = %s, esperado %s' % (i, k, w, v))
        elif not v1.cerca(w, v, 0.005, 1e-5):
            falla('%s: %s = %s, esperado %.6g' % (i, k, w, v))


def main():
    if not autoprueba():
        print('%d fallas' % len(fallas))
        return 1
    cs = casos()
    refs = {c['id']: referencia(c) for c in cs}
    validos = [c for c in cs if refs[c['id']] is not None]
    print('%d casos (%d válidos, %d inválidos)' % (len(cs), len(validos), len(cs) - len(validos)))
    if '--solo-referencia' in sys.argv:
        print('%d fallas' % len(fallas))
        return 1 if fallas else 0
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
        r, ref = salida.get(caso['id']), refs[caso['id']]
        if r is None:
            falla('%s: sin resultado' % caso['id'])
        elif ref is None:
            if r.get('ok') or not r.get('errores'):
                falla('%s: la app debe rechazar el caso con un mensaje' % caso['id'])
        elif not r.get('ok'):
            falla('%s: la app lo rechaza: %s' % (caso['id'], r.get('errores')))
        elif caso['tipo'] == 'transversal':
            cmp_transversal(caso['id'], r.get('resultado') or {}, ref)
        else:
            v1.comparar(caso, r.get('resultado') or {}, ref)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
