#!/usr/bin/env python3
"""Validador independiente de FRAVA Viga (tarea 105): flexión, cortante y flecha de una viga rectangular.
Lo escribe Claude; Codex no lo modifica.

Reimplementa desde `codex/fuentes/viga.md` (ACI 318-08 según el texto de NSR-10 Título C; §10 = cómo se combina).
Unidades: mm, MPa, kN, kN·m; luces en m y cargas en kN/m; flechas en mm.

Contrato con la app: `node tools/casos_viga.js entrada.json salida.json` (lo escribe Codex).
  - Entrada: lista {id, tipo: 'flexion' | 'cortante' | 'flecha', datos}.  Salida: lista {id, ok, errores, resultado}.
Uso: python3 tools/validar_viga.py   (desde apps/frava-viga) → termina con «N fallas».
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


def cerca(a, b, rel=0.005, abs_=0.01):
    return isinstance(a, (int, float)) and not isinstance(a, bool) and abs(a - b) <= max(abs_, rel * abs(b))


class Invalido(ValueError):
    pass


def exige(cond, msg):
    if not cond:
        raise Invalido(msg)


def techo(x):
    return int(math.ceil(x - 1e-9))


def beta1(fc):
    return 0.85 if fc <= 28 else max(0.65, 0.85 - 0.05 * (fc - 28) / 7)


def area(db):
    return math.pi * db ** 2 / 4


def seccion(d):
    b, h = d['b'], d['h']
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    rec, est, db = d.get('recubrimiento', 40), d.get('estribo', 10), d.get('diametro', 16)
    for v in (b, h, rec, est, db):
        exige(v > 0, 'los datos deben ser positivos')
    exige(17 <= fc <= 70 and 280 <= fy <= 550 and 10 <= db <= 32, 'material fuera de rango')
    dd = h - rec - est - db / 2
    exige(dd > 0 and b - 2 * (rec + est) - db > 0, 'la sección no alcanza para el recubrimiento y las barras')
    return b, h, fc, fy, rec, est, db, dd


def phi_de(et, fy):
    ety = fy / ES
    return 0.65 if et <= ety else (0.90 if et >= 0.005 else 0.65 + (et - ety) * 0.25 / (0.005 - ety))


def momento_nominal(As, b, dd, fc, fy):
    a = As * fy / (0.85 * fc * b)
    c = a / beta1(fc)
    et = 0.003 * (dd - c) / c
    return a, c, et, As * fy * (dd - a / 2) / 1e6


def desarrollo(db, fc, fy, libre=math.inf):
    # C.12.2.2 y C.12.1.2. Con separación libre menor que db rigen los «otros casos».
    k = (2.1 if db <= 20 else 1.7) if libre >= db - 1e-9 else (1.4 if db <= 20 else 1.1)
    return max(300.0, fy / (k * min(math.sqrt(fc), 8.3)) * db)


# ---------------------------------------------------------------- flexión (§2, §3, §6, §10.4–10.6)
def flexion(d):
    b, h, fc, fy, rec, est, db, dd = seccion(d)
    Mu = d['Mu']
    exige(Mu > 0, 'Mu debe ser positivo')
    k = fy / (1.7 * fc * b)
    disc = dd ** 2 - 4 * k * (Mu * 1e6 / 0.9) / fy
    amin = max(0.25 * math.sqrt(fc) / fy, 1.4 / fy) * b * dd
    r = {'d': dd, 'AsMin': amin, 'ld': desarrollo(db, fc, fy)}
    util = b - 2 * (rec + est) - db
    if disc < 0 and 'barras' not in d:
        r.update(AsReq=None, As=None, barras=None, cumple=False)
        return r
    req = (dd - math.sqrt(disc)) / (2 * k) if disc >= 0 else None
    piso = amin if req is None else min(amin, 4 * req / 3)
    As = None if req is None else max(req, piso)
    n = d['barras'] if 'barras' in d else max(2, techo(As / area(db)))
    exige(n == int(n) and n >= 2, 'al menos 2 barras')
    prov = n * area(db)
    a, c, et, Mn = momento_nominal(prov, b, dd, fc, fy)
    f = phi_de(et, fy)
    sep = util / (n - 1)
    fs = 2 * fy / 3
    smax = min(380 * 280 / fs - 2.5 * (rec + est), 300 * 280 / fs)
    r['ld'] = desarrollo(db, fc, fy, sep - db)
    r.update(AsReq=req, As=As, barras=int(n), AsProvisto=prov, a=a, c=c, et=et, phi=f, Mn=Mn, phiMn=f * Mn,
             separacion=sep, sMaxFisuracion=smax,
             cumpleResistencia=f * Mn >= Mu, cumpleDuctilidad=et >= 0.004, cumpleMinimo=prov >= piso - 1e-6,
             cumpleFisuracion=sep <= smax, cumpleCabida=sep - db >= max(db, 25) - 1e-6)  # C.7.6.1
    r['cumple'] = all(r[k] for k in ('cumpleResistencia', 'cumpleDuctilidad', 'cumpleMinimo', 'cumpleFisuracion',
                                     'cumpleCabida'))
    return r


# ---------------------------------------------------------------- cortante (§4, §10.7)
def cortante(d):
    b, h, fc, fy, rec, est, db, dd = seccion(d)
    Vu, fyt, ramas = d['Vu'], min(d.get('fyt', 420), 420), d.get('ramas', 2)
    exige(Vu >= 0 and ramas >= 2 and d.get('fyt', 420) > 0, 'Vu no puede ser negativo; al menos 2 ramas')
    rf = min(math.sqrt(fc), 8.3)
    Vc = 0.17 * rf * b * dd / 1000
    Av = ramas * area(est)
    r = {'d': dd, 'Vc': Vc, 'phiVc': 0.75 * Vc, 'Av': Av, 'VsMax': 0.66 * rf * b * dd / 1000}
    if Vu <= 0.5 * 0.75 * Vc:
        r.update(estribos='ninguno', Vs=0.0, s=None, phiVn=0.75 * Vc, cumple=True)
        return r
    smin = Av * fyt / max(0.062 * math.sqrt(fc) * b, 0.35 * b)          # separación que da Av,mín (C.11-13)
    Vs = max(0.0, Vu / 0.75 - Vc)
    fuerte = Vs > 0.33 * rf * b * dd / 1000
    smax = min(dd / 4, 300) if fuerte else min(dd / 2, 600)
    scal = Av * fyt * dd / (Vs * 1000) if Vs > 0 else math.inf
    s = math.floor(min(smin, smax, scal) / 10 + 1e-9) * 10
    exige(s >= 10, 'la separación de estribos resulta menor que 10 mm')
    VsProv = Av * fyt * dd / s / 1000
    r.update(estribos='calculo' if Vs > 0 else 'minimo', Vs=Vs, sMinimo=smin, sMaximo=smax,
             sCalculo=None if Vs == 0 else scal, s=s, phiVn=0.75 * (Vc + VsProv), cumple=Vs <= r['VsMax'])
    return r


# ---------------------------------------------------------------- flecha (§5, §10.8)
def agrietada(b, dd, As, n):
    x = (-n * As + math.sqrt((n * As) ** 2 + 2 * b * n * As * dd)) / b
    return x, b * x ** 3 / 3 + n * As * (dd - x) ** 2


def flecha(d):
    b, h, fc, fy, rec, est, db, dd = seccion(d)
    L, wD, wL = d['L'], d['wD'], d.get('wL', 0)
    n_b = d['barras']
    exige(L > 0 and wD > 0 and wL >= 0 and n_b >= 2, 'L y wD positivos; wL no negativa; al menos 2 barras')
    frac, xi, Asc = d.get('fraccionSostenida', 0), d.get('xi', 2.0), d.get('AsCompresion', 0)
    exige(0 <= frac <= 1 and 1.0 <= xi <= 2.0 and Asc >= 0, 'dato fuera de rango')
    As = n_b * area(db)
    Ec = 4700 * math.sqrt(fc)
    n = ES / Ec
    Ig = b * h ** 3 / 12
    Mcr = 0.62 * math.sqrt(fc) * Ig / (h / 2) / 1e6
    x, Icr = agrietada(b, dd, As, n)

    def ie(Ma):
        if Ma <= Mcr:
            return Ig
        k = (Mcr / Ma) ** 3
        return min(Ig, k * Ig + (1 - k) * Icr)

    def delta(w):
        return 5 * w * (L * 1000) ** 4 / (384 * Ec * ie(w * L ** 2 / 8)), ie(w * L ** 2 / 8)
    (fD, IeD), (fDL, IeDL), (fS, IeS) = delta(wD), delta(wD + wL), delta(wD + frac * wL)
    lam = xi / (1 + 50 * Asc / (b * dd))
    limV, limT = L * 1000 / d.get('limiteViva', 360), L * 1000 / d.get('limiteTotal', 240)
    r = {'d': dd, 'Ec': Ec, 'n': n, 'Ig': Ig, 'Mcr': Mcr, 'x': x, 'Icr': Icr, 'MaD': wD * L ** 2 / 8,
         'MaDL': (wD + wL) * L ** 2 / 8, 'IeD': IeD, 'IeDL': IeDL, 'IeS': IeS, 'flechaD': fD, 'flechaDL': fDL,
         'flechaViva': fDL - fD, 'lambda': lam, 'flechaDiferida': lam * fS, 'flechaTotal': lam * fS + fDL - fD,
         'limiteViva': limV, 'limiteTotal': limT, 'hMinimo': L * 1000 / 16 * (0.4 + fy / 700)}
    r['cumpleViva'], r['cumpleTotal'] = r['flechaViva'] <= limV, r['flechaTotal'] <= limT
    r['cumple'] = r['cumpleViva'] and r['cumpleTotal']
    return r


FUNCS = {'flexion': flexion, 'cortante': cortante, 'flecha': flecha}


def referencia(caso):
    try:
        return FUNCS[caso['tipo']](caso['datos'])
    except Invalido:
        return None


# ---------------------------------------------------------------- casos
def casos():
    rnd = random.Random(105)
    base = {'b': 300, 'h': 500, 'fc': 25, 'fy': 420}
    cs = [{'id': 'fle-base', 'tipo': 'flexion', 'datos': dict(base, Mu=150)},
          {'id': 'fle-minimo', 'tipo': 'flexion', 'datos': dict(base, Mu=20)},
          {'id': 'fle-tercio', 'tipo': 'flexion', 'datos': dict(base, Mu=45, diametro=12)},
          {'id': 'fle-insuficiente', 'tipo': 'flexion', 'datos': dict(base, Mu=900)},
          {'id': 'fle-revisar', 'tipo': 'flexion', 'datos': dict(base, Mu=180, barras=4, diametro=20)},
          {'id': 'fle-fragil', 'tipo': 'flexion', 'datos': dict(base, Mu=250, barras=6, diametro=25, b=250, h=400)},
          {'id': 'fle-mal', 'tipo': 'flexion', 'datos': dict(base, Mu=-5)},
          {'id': 'fle-mal-seccion', 'tipo': 'flexion', 'datos': dict(base, b=90, Mu=20)},
          {'id': 'cor-ninguno', 'tipo': 'cortante', 'datos': dict(base, Vu=25)},
          {'id': 'cor-minimo', 'tipo': 'cortante', 'datos': dict(base, Vu=70)},
          {'id': 'cor-calculo', 'tipo': 'cortante', 'datos': dict(base, Vu=180)},
          {'id': 'cor-fuerte', 'tipo': 'cortante', 'datos': dict(base, Vu=330)},
          {'id': 'cor-excede', 'tipo': 'cortante', 'datos': dict(base, Vu=520)},
          {'id': 'cor-mal', 'tipo': 'cortante', 'datos': dict(base, Vu=-1)},
          {'id': 'fla-base', 'tipo': 'flecha', 'datos': dict(base, L=6, wD=15, wL=10, barras=4, diametro=20)},
          {'id': 'fla-sin-fisurar', 'tipo': 'flecha', 'datos': dict(base, L=3, wD=4, wL=2, barras=3)},
          {'id': 'fla-sostenida', 'tipo': 'flecha', 'datos': dict(base, L=7, wD=18, wL=12, barras=4, diametro=25,
                                                                 fraccionSostenida=0.3, AsCompresion=402, limiteTotal=480)},
          {'id': 'fla-mal', 'tipo': 'flecha', 'datos': dict(base, L=6, wD=0, barras=3)}]
    for k in range(50):
        b, h = rnd.choice([200, 250, 300, 400]), rnd.choice([350, 400, 500, 600, 700])
        d = {'b': b, 'h': h, 'fc': rnd.choice([21, 25, 28, 35]), 'fy': rnd.choice([420, 420, 500]),
             'diametro': rnd.choice([12, 16, 20, 25]), 'estribo': rnd.choice([8, 10]),
             'Mu': round(b * h * h * rnd.uniform(0.2, 4.5) / 1e6, 1)}
        if k % 3 == 0:
            d['barras'] = rnd.randint(2, 6)
        cs.append({'id': 'fle-%02d' % k, 'tipo': 'flexion', 'datos': d})
    for k in range(40):
        b, h = rnd.choice([200, 250, 300, 400]), rnd.choice([350, 400, 500, 600, 700])
        cs.append({'id': 'cor-%02d' % k, 'tipo': 'cortante', 'datos': {
            'b': b, 'h': h, 'fc': rnd.choice([21, 25, 28, 35, 70]), 'estribo': rnd.choice([8, 10, 12]),
            'ramas': rnd.choice([2, 2, 4]), 'fyt': rnd.choice([420, 420, 500]),
            'Vu': round(b * h * rnd.uniform(0.1, 3.2) / 1000, 1)}})
    for k in range(40):
        b, h = rnd.choice([200, 250, 300]), rnd.choice([350, 400, 500, 600])
        L = rnd.choice([3, 4, 5, 6, 7, 8])
        cs.append({'id': 'fla-%02d' % k, 'tipo': 'flecha', 'datos': {
            'b': b, 'h': h, 'fc': rnd.choice([21, 25, 28]), 'fy': 420, 'L': L, 'wD': round(rnd.uniform(3, 25), 1),
            'wL': round(rnd.uniform(0, 15), 1), 'barras': rnd.randint(2, 5), 'diametro': rnd.choice([12, 16, 20, 25]),
            'fraccionSostenida': rnd.choice([0, 0, 0.25, 0.5]), 'xi': rnd.choice([2.0, 2.0, 1.4]),
            'AsCompresion': rnd.choice([0, 0, 226, 402])}})
    return cs


def autoprueba():
    """Ejemplos de McCormac y casos de control de la ficha §8."""
    ok = True

    def igual(nombre, v, esp, rel=0.002):
        nonlocal ok
        if not cerca(v, esp, rel, 0.005):
            ok = False
            falla('autoprueba %s: %.4f, se esperaba %.4f' % (nombre, v, esp))
    a, _, _, Mn = momento_nominal(1530, 300, 430, 28, 420)
    igual('McC 2.10 a', a, 90.0)
    igual('McC 2.10 Mn', Mn, 247.4)
    igual('McC 2.49 Mn', momento_nominal(3 * 1006, 320, 600, 28, 350)[3], 560.5)
    igual('McC 2.51 Mn', momento_nominal(3 * 819, 400, 660, 42, 420)[3], 643.8)
    x, I = agrietada(12, 17, 3.0, 9)                          # McC 2.3, en pulgadas
    igual('McC 2.3 x', x, 6.781)
    igual('McC 2.3 Icr', I, 4067)
    igual('As,mín de control', max(0.25 * 5 / 420, 1.4 / 420) * 300 * 450, 450)
    igual('Vc de control', 0.17 * 5 * 300 * 450 / 1000, 114.75)
    igual('EST-016 φVc', 0.75 * 0.17 * 5 * 1000 * 154 / 1000, 98.2)
    igual('EST-016 límite L/360', 4050 / 360, 11.25)
    r = flexion({'b': 300, 'h': 500, 'fc': 25, 'fy': 420, 'Mu': 150})
    igual('flexión: φMn ≥ Mu', min(r['phiMn'], 150.0), 150.0, 1e-9)
    return ok


CAMPOS = {'flexion': ['d', 'AsMin', 'ld', 'AsReq', 'As', 'AsProvisto', 'a', 'c', 'Mn', 'phiMn', 'separacion',
                      'sMaxFisuracion'],
          'cortante': ['d', 'Vc', 'phiVc', 'Av', 'VsMax', 'Vs', 'sMinimo', 'sMaximo', 'sCalculo', 'phiVn'],
          'flecha': ['d', 'Ec', 'n', 'Ig', 'Mcr', 'x', 'Icr', 'MaD', 'MaDL', 'IeD', 'IeDL', 'IeS', 'flechaD', 'flechaDL',
                     'flechaViva', 'lambda', 'flechaDiferida', 'flechaTotal', 'limiteViva', 'limiteTotal', 'hMinimo']}


def casi(a, b):
    return abs(a - b) <= 0.005 * max(abs(b), 1e-9)


def comparar(caso, app, ref):
    pid, tipo, d = caso['id'], caso['tipo'], caso['datos']
    for k in CAMPOS[tipo]:
        if k not in ref:
            continue
        if ref[k] is None:
            if app.get(k) is not None:
                falla('%s: %s debe ser null' % (pid, k))
        elif not cerca(app.get(k), ref[k]):
            falla('%s: %s = %s, esperado %.6g' % (pid, k, app.get(k), ref[k]))
    limite = False
    if tipo == 'flexion' and ref.get('barras') is not None:
        for k, tol in (('et', 2e-5), ('phi', 0.002)):
            if not cerca(app.get(k), ref[k], 0.005, tol):
                falla('%s: %s = %s, esperado %.5f' % (pid, k, app.get(k), ref[k]))
        x = ref['As'] / area(d.get('diametro', 16)) if ref['As'] is not None else 0.5
        if 'barras' in d or abs(x - round(x)) > 1e-3:
            if app.get('barras') != ref['barras']:
                falla('%s: barras = %s, esperado %d' % (pid, app.get('barras'), ref['barras']))
        pares = (('cumpleResistencia', ref['phiMn'], d['Mu']), ('cumpleDuctilidad', ref['et'], 0.004),
                 ('cumpleFisuracion', ref['separacion'], ref['sMaxFisuracion']), ('cumpleMinimo', 1, 2))
        for k, v, lim in pares:
            junto = casi(v, lim)
            limite = limite or junto
            if not junto and app.get(k) != ref[k]:
                falla('%s: %s = %s, esperado %s' % (pid, k, app.get(k), ref[k]))
    if tipo == 'cortante':
        if app.get('estribos') != ref['estribos'] and not (casi(d['Vu'], ref['phiVc']) or casi(d['Vu'], 0.5 * ref['phiVc'])):
            falla('%s: estribos = %s, esperado %s' % (pid, app.get('estribos'), ref['estribos']))
        if ref['s'] is None:
            if app.get('s') is not None:
                falla('%s: s debe ser null sin estribos' % pid)
        else:
            m = min(ref['sMinimo'], ref['sMaximo'], ref['sCalculo'] or math.inf) / 10
            if abs(m - round(m)) > 1e-3 and app.get('s') != ref['s']:
                falla('%s: s = %s, esperado %d' % (pid, app.get('s'), ref['s']))
        limite = casi(ref['Vs'], ref['VsMax'])
    if tipo == 'flecha':
        for k, v, lim in (('cumpleViva', ref['flechaViva'], ref['limiteViva']), ('cumpleTotal', ref['flechaTotal'], ref['limiteTotal'])):
            junto = casi(v, lim)
            limite = limite or junto
            if not junto and app.get(k) != ref[k]:
                falla('%s: %s = %s, esperado %s' % (pid, k, app.get(k), ref[k]))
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
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_viga.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_viga.js terminó con código %d: %s' % (p.returncode, (p.stderr or p.stdout)[-400:]))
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
