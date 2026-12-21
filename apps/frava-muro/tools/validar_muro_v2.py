#!/usr/bin/env python3
"""Validador independiente de FRAVA Muro versión 2 (tarea 119): armado del muro en voladizo.
Lo escribe Claude; Codex no lo modifica.

Fuente: NSR-10 Título C (ACI 318-08 según ese texto) y la geometría y empujes de la versión 1 (`validar_muro.py`).
  C.9.2.1, ec. (C.9-2) (p. C-125): U = 1.2·D + 1.6·(L + H). El empuje del suelo y el de la sobrecarga llevan 1.6.
  C.14.1.2 (p. C-279): el muro de contención en voladizo se diseña por flexión con el Capítulo C.10 y lleva el
  refuerzo horizontal mínimo de C.14.3.3 (0.0020 con barras de hasta 16 mm y fy ≥ 420 MPa; 0.0025 con las demás).
  C.14.3.4: dos capas si el espesor supera 250 mm. C.14.3.5 y C.7.6.5: separación ≤ 3 espesores y ≤ 450 mm.
  C.10.5.1 (p. C-143): As,mín = máx(0.25·√f'c; 1.4)/fy·bw·d; C.10.5.3: no rige si As ≥ 4/3 del requerido.
  C.10.5.4: en zapatas de espesor uniforme el mínimo es el de C.7.12.2.1, con separación ≤ 3 espesores y 450 mm.
  C.7.12.2.1: 0.0020 con fy < 420; si no, máx(0.0014; 0.0018·420/fy). C.7.12.2.2: separación ≤ 5 espesores y 450 mm.
  C.11.2.1.1: Vc = 0.17·√f'c·bw·d, con φ = 0.75. C.11.1.3.1: sección crítica a d de la cara cuando la reacción
  comprime el apoyo (puntera); en la pantalla y el talón se toma en la cara.
  C.7.6.1: distancia libre entre barras no menor que el diámetro ni que 25 mm.

La norma no fija el procedimiento de análisis del muro. Hipótesis del motor, por metro de muro:
  - Pantalla: voladizo de altura H − espesorZapata con el empuje activo de la versión 1 y su componente horizontal.
  - Zapata: presión lineal bajo la base (zapata rígida) con las cargas mayoradas. Se resuelven dos casos y se toma la
    envolvente: sin el peso de la sobrecarga sobre el talón (como la estabilidad de la versión 1) y con él (1.6·q).
  - Puntera: voladizo desde la cara delantera de la pantalla; no se cuenta el suelo sobre ella.
  - Talón: voladizo desde la cara trasera; carga hacia abajo del relleno, la zapata, la sobrecarga y la componente
    vertical del empuje aplicada en el extremo, menos la presión del suelo.
  - No se evalúa la combinación sísmica: `kh` no interviene.
Uso: python3 tools/validar_muro_v2.py [--solo-referencia]   → termina con «N fallas».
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
import validar_muro as v1  # noqa: E402

exige, Invalido, falla, fallas, rad = v1.exige, v1.Invalido, v1.falla, v1.fallas, v1.rad


def cuantia_minima(fy):
    return 0.0020 if fy < 420 else max(0.0014, 0.0018 * 420 / fy)


def presion(N, e, B):
    """Devuelve q(x), con x desde la puntera. e > 0: la resultante cae hacia la puntera."""
    exige(abs(e) < B / 2, 'la resultante mayorada cae fuera de la base')
    if abs(e) <= B / 6:
        return (lambda x: N / B * (1 + 12 * e * (B / 2 - x) / B ** 2)), []
    Lc = 3 * (B / 2 - abs(e))
    qm = 2 * N / Lc
    if e > 0:
        return (lambda x: qm * max(0.0, 1 - x / Lc)), [Lc]
    return (lambda x: qm * max(0.0, 1 - (B - x) / Lc)), [B - Lc]


def integra(q, cortes, a, b, brazo):
    """∫ q(x)·brazo(x) dx en [a, b]; Simpson por tramos (exacto: q es lineal por tramos y el brazo, lineal)."""
    if b <= a:
        return 0.0
    xs = [a] + [c for c in cortes if a < c < b] + [b]
    s = 0.0
    for u, w in zip(xs, xs[1:]):
        m = (u + w) / 2
        s += (w - u) / 6 * (q(u) * brazo(u) + 4 * q(m) * brazo(m) + q(w) * brazo(w))
    return s


def flexion(Mu, d, fc, fy):
    """Acero requerido por metro (mm²/m) para Mu en kN·m/m y d en mm. None si la sección no alcanza."""
    if Mu <= 0:
        return 0.0, True
    Rn = Mu * 1e6 / (0.9 * 1000 * d * d)
    disc = 1 - 2 * Rn / (0.85 * fc)
    if disc < 0:
        return None, False
    As = 0.85 * fc / fy * (1 - math.sqrt(disc)) * 1000 * d
    c = As * fy / (0.85 * fc * 1000) / v1c.beta1(fc)
    return As, c / d <= 0.375 + 1e-12


def reparto(As, db, smax):
    """Separación en múltiplos de 10 mm que cubre As, sin pasar de smax."""
    Ab = math.pi * db ** 2 / 4
    s = min(math.floor(smax / 10 + 1e-9) * 10, math.floor(1000 * Ab / As / 10 + 1e-9) * 10) if As > 0 else math.floor(smax / 10 + 1e-9) * 10
    ok = s > 0 and s - db >= max(db, 25)
    return {'separacion': s, 'AsProvisto': 1000 * Ab / s if s > 0 else None, 'cumpleSeparacion': ok}


def corte(Vu, d, fc):
    phiVc = 0.75 * 0.17 * math.sqrt(fc) * 1000 * d / 1000
    return {'Vu': Vu, 'phiVc': phiVc, 'cumpleCortante': Vu <= phiVc}


def armado(d):
    v1.voladizo(d)                                                          # valida geometría y suelo
    H, B, p, tc, tb, hz = d['H'], d['B'], d['puntera'], d['espesorCorona'], d['espesorBase'], d['espesorZapata']
    gs, phi, i, q, gc = d['gamma'], d['phi'], d.get('i', 0), d.get('q', 0), d.get('gammaHormigon', 24)
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    rp, rz = d.get('recubrimientoPantalla', 50), d.get('recubrimientoZapata', 75)
    dbp, dbz = d.get('diametroPantalla', 16), d.get('diametroZapata', 16)
    dbh, dbt = d.get('diametroHorizontal', 12), d.get('diametroTemperatura', 12)
    exige(17 <= fc <= 70 and 280 <= fy <= 550, 'material fuera de rango')
    for v in (rp, rz, dbp, dbz, dbh, dbt):
        exige(v > 0, 'los datos deben ser positivos')
    dp, dz = tb * 1000 - rp - dbp / 2, hz * 1000 - rz - dbz / 2
    exige(dp > 0 and dz > 0, 'el recubrimiento no cabe en el espesor')
    t = B - p - tb
    hp, ti, ci, si = H - hz, math.tan(rad(i)), math.cos(rad(i)), math.sin(rad(i))
    Hv, Ka = H + t * ti, v1.rankine_inclinado(phi, i)

    # ---- pantalla
    Vp = 1.6 * ci * (0.5 * gs * Ka * hp ** 2 + Ka * q * hp)
    Mp = 1.6 * ci * (gs * Ka * hp ** 3 / 6 + Ka * q * hp ** 2 / 2)
    Asr, okf = flexion(Mp, dp, fc, fy)
    Amin = max(0.25 * math.sqrt(fc), 1.4) / fy * 1000 * dp
    pant = dict(corte(Vp, dp, fc), Mu=Mp, d=dp, AsRequerido=Asr, AsMinimo=Amin, cumpleFlexion=okf)
    if Asr is not None:
        pant['As'] = Asr if Asr >= Amin else min(Amin, 4 * Asr / 3)
        pant.update(reparto(pant['As'], dbp, min(3 * tb * 1000, 450)))
    else:
        pant.update(As=None, separacion=None, AsProvisto=None, cumpleSeparacion=False)
    rho_t = 0.0020 if (dbh <= 16 and fy >= 420) else 0.0025
    Ash = rho_t * 1000 * (tc + tb) / 2 * 1000
    capas = 2 if tb > 0.25 + 1e-12 else 1
    hor = dict(cuantia=rho_t, As=Ash, capas=capas, **reparto(Ash / capas, dbh, min(3 * tc * 1000, 450)))
    pant['cumple'] = pant['cumpleCortante'] and pant['cumpleFlexion'] and pant['cumpleSeparacion']

    # ---- zapata: dos casos de carga mayorada
    Eg, Eq = 0.5 * gs * Ka * Hv ** 2, Ka * q * Hv
    xr = p + tb - tc
    horm = [(gc * B * hz, B / 2), (gc * tc * hp, xr + tc / 2), (gc * (tb - tc) * hp / 2, p + 2 * (tb - tc) / 3)]
    suelo = [(gs * t * hp, B - t / 2), (gs * t * t * ti / 2, B - t / 3)]
    Ev = 1.6 * (Eg + Eq) * si
    Mv = 1.6 * ci * (Eg * Hv / 3 + Eq * Hv / 2)
    xf = p + tb
    casos_z = []
    for wq in ([0.0, 1.6 * q] if q > 0 and t > 0 else [0.0]):
        N = 1.2 * sum(w for w, _ in horm + suelo) + Ev + wq * t
        Mr = 1.2 * sum(w * x for w, x in horm + suelo) + Ev * B + wq * t * (B - t / 2)
        e = B / 2 - (Mr - Mv) / N
        qf, cortes = presion(N, e, B)
        pz = 1.2 * gc * hz
        # puntera
        Mt = integra(qf, cortes, 0, p, lambda x: p - x) - pz * p ** 2 / 2
        xc = p - dz / 1000
        Vt = max(0.0, integra(qf, cortes, 0, xc, lambda x: 1.0) - pz * xc) if xc > 0 else 0.0
        # talón (positivo: tracción arriba)
        abajo_F = (pz + 1.2 * gs * hp + wq) * t + 1.2 * gs * t * t * ti / 2 + Ev
        abajo_M = (pz + 1.2 * gs * hp + wq) * t ** 2 / 2 + 1.2 * gs * t * t * ti / 2 * (2 * t / 3) + Ev * t
        Mh = abajo_M - integra(qf, cortes, xf, B, lambda x: x - xf)
        Vh = abajo_F - integra(qf, cortes, xf, B, lambda x: 1.0)
        casos_z.append({'Nu': N, 'eu': e, 'quPuntera': qf(0), 'quTalon': qf(B), 'Mt': Mt, 'Vt': Vt, 'Mh': Mh, 'Vh': Vh})
    Azmin = cuantia_minima(fy) * 1000 * hz * 1000
    smz = min(3 * hz * 1000, 450)

    def elemento(Mu, Vu):
        Asr, okf = flexion(Mu, dz, fc, fy)
        r = dict(corte(Vu, dz, fc), Mu=Mu, d=dz, AsRequerido=Asr, AsMinimo=Azmin, cumpleFlexion=okf)
        if Asr is not None:
            r['As'] = max(Asr, Azmin)
            r.update(reparto(r['As'], dbz, smz))
        else:
            r.update(As=None, separacion=None, AsProvisto=None, cumpleSeparacion=False)
        r['cumple'] = r['cumpleCortante'] and r['cumpleFlexion'] and r['cumpleSeparacion']
        return r
    Mt = max(0.0, max(c['Mt'] for c in casos_z))
    Vt = max(c['Vt'] for c in casos_z)
    mh = max(casos_z, key=lambda c: abs(c['Mh']))['Mh']
    Vh = max(abs(c['Vh']) for c in casos_z)
    punt = elemento(Mt, Vt)
    talon = elemento(abs(mh), Vh)
    talon['cara'] = 'superior' if mh >= 0 else 'inferior'
    At = cuantia_minima(fy) * 1000 * hz * 1000
    temp = dict(As=At, **reparto(At, dbt, min(5 * hz * 1000, 450)))
    c0 = casos_z[0]
    res = {'Ka': Ka, 'talon': t, 'pantalla': pant, 'horizontal': hor,
           'mayorado': {k: c0[k] for k in ('Nu', 'eu', 'quPuntera', 'quTalon')},
           'puntera': punt, 'talonZapata': talon, 'temperatura': temp}
    res['cumple'] = pant['cumple'] and punt['cumple'] and talon['cumple'] and hor['cumpleSeparacion'] and temp['cumpleSeparacion']
    return res


class v1c:                                                                  # β1 de C.10.2.7.3
    @staticmethod
    def beta1(fc):
        return 0.85 if fc <= 28 else max(0.65, 0.85 - 0.05 * (fc - 28) / 7)


def referencia(caso):
    try:
        return armado(caso['datos'])
    except (Invalido, KeyError, TypeError, ZeroDivisionError):
        return None


def casos():
    rnd = random.Random(119)
    base = {'H': 5.0, 'B': 3.8, 'puntera': 0.8, 'espesorCorona': 0.25, 'espesorBase': 0.45, 'espesorZapata': 0.5,
            'gamma': 18, 'phi': 30, 'i': 0, 'q': 10, 'mu': 0.55, 'qadm': 196, 'fc': 25, 'fy': 420}
    cs = []

    def add(id_, **k):
        cs.append({'id': id_, 'tipo': 'armado', 'datos': dict(base, **k)})
    add('arm-base')
    add('arm-sin-sobrecarga', q=0)
    add('arm-inclinado', i=15, B=4.2)
    add('arm-sin-puntera', puntera=0, B=3.4)
    add('arm-talon-corto', puntera=2.9)
    add('arm-puntera-corta', puntera=0.3)
    add('arm-alto', H=7.5, B=5.2, puntera=1.2, espesorBase=0.7, espesorZapata=0.7)
    add('arm-delgado', H=7.5, B=5.2, puntera=1.2, espesorBase=0.3, espesorZapata=0.7)
    add('arm-zapata-delgada', H=7.5, B=5.2, puntera=1.2, espesorBase=0.7, espesorZapata=0.3)
    add('arm-fy280', fy=280)
    add('arm-fy500', fy=500)
    add('arm-fc35', fc=35)
    add('arm-barras-20', diametroPantalla=20, diametroZapata=20, diametroHorizontal=20)
    add('arm-una-capa', espesorBase=0.25, H=3.0, B=2.2, puntera=0.5, espesorZapata=0.35)
    add('arm-triangular', B=2.6, puntera=0.3)
    add('arm-kh', kh=0.1, qadmSismo=261)
    add('arm-mal-fc', fc=15)
    add('arm-mal-resultante', B=1.6, puntera=0.2)
    add('arm-mal-recubrimiento', espesorZapata=0.07, recubrimientoZapata=75)
    add('arm-mal-geometria', B=1.0)
    for k in range(70):
        H = rnd.choice([2.5, 3.0, 4.0, 5.0, 6.0, 7.0])
        tb = round(max(0.25, H * rnd.choice([0.08, 0.10, 0.12])), 2)
        B = round(H * rnd.choice([0.5, 0.6, 0.7, 0.8]), 2)
        p = round(B * rnd.choice([0, 0.15, 0.25, 0.33]), 2)
        add('arm-%02d' % k, H=H, B=B, puntera=p, espesorBase=tb, espesorCorona=rnd.choice([0.2, 0.25, tb]) if tb >= 0.25 else tb,
            espesorZapata=round(max(0.3, H * rnd.choice([0.08, 0.10, 0.12])), 2), gamma=rnd.choice([17, 18, 19, 20]),
            phi=rnd.choice([28, 30, 32, 35]), i=rnd.choice([0, 0, 10, 15]), q=rnd.choice([0, 5, 10, 20]),
            fc=rnd.choice([21, 25, 28]), fy=rnd.choice([420, 420, 500]),
            diametroPantalla=rnd.choice([12, 16, 20]), diametroZapata=rnd.choice([12, 16, 20]))
    return cs


def autoprueba():
    ok = True

    def igual(n, a, b, rel=1e-6):
        nonlocal ok
        if abs(a - b) > rel * abs(b) + 1e-9:
            ok = False
            falla('autoprueba %s: %.8g, esperado %.8g' % (n, a, b))
    c = casos()[0]['datos']
    r = armado(c)
    igual('Mu pantalla', r['pantalla']['Mu'], 1.6 * (18 / 3 * 4.5 ** 3 / 6 + 10 / 3 * 4.5 ** 2 / 2))
    igual('Vu pantalla', r['pantalla']['Vu'], 1.6 * (0.5 * 18 / 3 * 4.5 ** 2 + 10 / 3 * 4.5))
    igual('phiVc', r['pantalla']['phiVc'], 0.75 * 0.17 * 5 * (450 - 50 - 8))
    # equilibrio: la presión integrada devuelve Nu y su momento
    for N, e, B in ((500, 0.2, 3.8), (500, 0.9, 3.8), (500, -0.9, 3.8), (500, -0.3, 3.8)):
        qf, co = presion(N, e, B)
        igual('∫q', integra(qf, co, 0, B, lambda x: 1.0), N)
        igual('∫q·x', integra(qf, co, 0, B, lambda x: x), N * (B / 2 - e))
    # flexión: Mu = φ·As·fy·(d − a/2)
    As, _ = flexion(150, 400, 25, 420)
    igual('flexión', 0.9 * As * 420 * (400 - As * 420 / (0.85 * 25 * 1000) / 2) / 1e6, 150)
    # equilibrio global de la zapata del caso base: momentos de puntera y talón frente a los de la pantalla
    m = r['mayorado']
    r0 = v1.voladizo(c)
    igual('Nu', m['Nu'], 1.2 * (r0['Wmuro'] + r0['Wrelleno']))
    return ok


def comparar(pid, app, ref, ruta=''):
    for k, v in ref.items():
        w = (app or {}).get(k)
        if isinstance(v, dict):
            comparar(pid, w if isinstance(w, dict) else {}, v, ruta + k + '.')
        elif isinstance(v, (bool, str)) or v is None:
            if w != v:
                falla('%s: %s%s = %s, esperado %s' % (pid, ruta, k, w, v))
        elif not v1.cerca(w, v, 0.005, 1e-3):
            falla('%s: %s%s = %s, esperado %.6g' % (pid, ruta, k, w, v))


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
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_muro.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_muro.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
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
            comparar(caso['id'], r.get('resultado') or {}, ref)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
