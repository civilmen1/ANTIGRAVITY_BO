#!/usr/bin/env python3
"""Validador independiente (Claude) del agua y el dentellón del muro en voladizo (tarea 205).
Fuentes y hipótesis: codex/fuentes/muro-agua-dentellon.md (FHWA NHI-06-089 y NHI-11-032).
Recalcula la estabilidad con su propio equilibrio y la compara con `tools/casos_muro.js` y con las memorias.
Uso: python3 tools/validar_agua_muro.py   → termina con «N fallas».
"""
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import validar_memorias_muro as mem  # noqa: E402
import validar_muro as v1  # noqa: E402

exige, Invalido, rad = v1.exige, v1.Invalido, v1.rad
GW = 9.81
fallas = []


def falla(m):
    fallas.append(m)
    print('FALLA:', m)


def tan2(g):
    return math.tan(rad(g)) ** 2


def voladizo(d):
    hw, D, w = d.get('nivelAgua', 0), d.get('dentellonProfundidad', 0), d.get('dentellonAncho', 0)
    for v in (hw, D, w):
        exige(math.isfinite(v) and v >= 0, 'agua o dentellón negativos')
    seco = v1.voladizo(d)
    if hw == 0 and D == 0 and w == 0:
        return seco
    H, B, p, tc, tb, hz = (d[k] for k in ('H', 'B', 'puntera', 'espesorCorona', 'espesorBase', 'espesorZapata'))
    g, phi, i, q, mu = d['gamma'], d['phi'], d.get('i', 0), d.get('q', 0), d['mu']
    kh, kv, ps = d.get('kh', 0), d.get('kv', 0), d.get('puntoSismo', 0.6)
    exige(hw <= H, 'el agua supera el muro')
    gsat = d.get('gammaSat', g)
    if hw > 0:
        exige(gsat >= g and gsat > GW, 'peso saturado')
    exige((D > 0) == (w > 0), 'dentellón incompleto')
    phif, gf = d.get('phiFundacion', phi), d.get('gammaFundacion', g)
    hc, x0 = d.get('coberturaFrente', 0), d.get('dentellonX', p)
    fe, fs, activo = d.get('fraccionPasivo', 1), d.get('fraccionPasivoSismo', 0.67), d.get('activoDentellon', True)
    if D > 0:
        exige(0 < phif < 50 and gf > 0 and hc >= 0, 'fundación')
        exige(0 <= x0 and x0 + w <= B + 1e-9, 'el dentellón se sale de la base')
        exige(0 <= fe <= 1 and 0 <= fs <= 1, 'fracción del pasivo')
        exige(isinstance(activo, bool), 'activo')
        exige(hw == 0 or gf > GW, 'fundación saturada')
    t, h = B - p - tb, H - hz
    Hv, Ka, ci, si = seco['Hv'], seco['Ka'], math.cos(rad(i)), math.sin(rad(i))
    sub = t * math.tan(rad(i))
    gc = d.get('gammaHormigon', 24)
    conc = [(gc * B * hz, B / 2, hz / 2), (gc * tc * h, p + tb - tc / 2, hz + h / 2),
            (gc * (tb - tc) * h / 2, p + 2 * (tb - tc) / 3, hz + h / 3)]
    rell = [(g * t * h, B - t / 2, hz + h / 2), (g * t * sub / 2, B - t / 3, H + sub / 3)]

    def dent(agua, frac):
        """Pasivo y activo sobre la altura del dentellón."""
        if D == 0:
            return 0.0, 0.0
        gg = gf - (GW if agua else 0)
        sv = q + g * (Hv - (hw if agua else 0)) + ((gsat - GW) * hw if agua else 0)
        # con cobertura, el trapecio de la fig. 10-20
        return frac * tan2(45 + phif / 2) * gg * (hc * D + D * D / 2), tan2(45 - phif / 2) * (sv * D + gg * D * D / 2)

    def bloque(agua, sismo, frac):
        a = Hv - (hw if agua else 0)
        b = hw if agua else 0.0
        # (fuerza, altura) del empuje efectivo por capas
        E = [(Ka * g * a * a / 2, b + a / 3), (Ka * g * a * b, b / 2), (Ka * (gsat - GW) * b * b / 2, b / 3), (Ka * q * Hv, Hv / 2)]
        if sismo:
            _, _, kae = v1.mononobe(phi, i, 0, i, kh, kv)
            E.append((max(0, g * Hv ** 2 * ((1 - kv) * kae - Ka) / 2) + max(0, (kae - Ka) * q * Hv), ps * Hv))
        pes = conc + rell + ([((gsat - g) * t * max(0, b - hz), B - t / 2, 0)] if agua else [])
        U = GW * b * B / 2
        V = sum(x[0] for x in pes) + si * sum(f for f, _ in E) - U
        masas = (conc + (rell if d.get('inerciaRelleno', True) else [])) if sismo else []
        Mr = sum(f * x for f, x, _ in pes) + si * B * sum(f for f, _ in E)
        Mv = ci * sum(f * y for f, y in E) + GW * b ** 3 / 6 + U * 2 * B / 3 + kh * sum(f * y for f, _, y in masas)
        Pp, Pad = dent(agua, frac)
        Hh = ci * sum(f for f, _ in E) + GW * b * b / 2 + kh * sum(f for f, _, _ in masas) + (Pad if activo else 0)
        exige(V > 0, 'el muro flota')
        e = B / 2 - (Mr - Mv) / V
        smax, smin = v1.presiones(V, e, B)
        r = {'N': V, 'Hh': Hh, 'Mr': Mr, 'Mv': Mv, 'FSv': Mr / Mv, 'FSd': (mu * V + Pp) / Hh, 'e': e,
             'sigmaMax': smax, 'sigmaMin': smin}
        if D > 0:
            r.update(Pp=Pp, Pad=Pad)
        v1.veredicto(d, r, sismo, v1.BASE_HA, B)
        return r, sum(f for f, _ in E)
    est, Ea = bloque(hw > 0, False, fe)
    r = {'Ka': Ka, 'Hv': Hv, 'talon': t, 'Ea': Ea, 'Wmuro': sum(x[0] for x in conc),
         'Wrelleno': sum(x[0] for x in rell) + (gsat - g) * t * max(0, hw - hz), 'estatico': est}
    partes = [est]
    if hw > 0:
        r['agua'] = {'Ew': GW * hw * hw / 2, 'U': GW * hw * B / 2}
        r['drenado'] = bloque(False, False, fe)[0]
        partes.append(r['drenado'])
    if D > 0:
        r['dentellon'] = {'Kp': tan2(45 + phif / 2), 'Ka': tan2(45 - phif / 2)}
    if kh > 0:
        r['KAE'], r['dEae'] = seco['KAE'], seco['dEae']
        r['sismo'] = bloque(False, True, fs)[0]
        partes.append(r['sismo'])
    r['cumple'] = all(x['cumple'] for x in partes)
    return r


BASE = dict(H=5, B=3.8, puntera=0.8, espesorCorona=0.25, espesorBase=0.45, espesorZapata=0.5, gamma=18, phi=30,
            i=0, q=10, mu=0.55, qadm=196, qadmSismo=261, kh=0.1, gammaHormigon=24, inerciaRelleno=True)
AGUA = dict(nivelAgua=2, gammaSat=20)
DIENTE = dict(dentellonProfundidad=0.6, dentellonAncho=0.4)


def casos():
    c = [
        ('base', {}), ('agua', AGUA), ('agua-al-tope', dict(nivelAgua=5, gammaSat=20.5, B=5.5)), ('agua-en-zapata', dict(nivelAgua=0.3, gammaSat=20)),
        ('agua-justo-zapata', dict(nivelAgua=0.5)), ('agua-estatico', dict(AGUA, kh=0)), ('agua-inclinado', dict(AGUA, i=12, B=4.4)),
        ('diente', DIENTE), ('diente-estatico', dict(DIENTE, kh=0)), ('diente-cubierto', dict(DIENTE, coberturaFrente=1)),
        ('diente-fig-10-20', dict(DIENTE, coberturaFrente=1, activoDentellon=False)),
        ('diente-suelo', dict(DIENTE, phiFundacion=34, gammaFundacion=20, fraccionPasivo=0.5, fraccionPasivoSismo=0.4)),
        ('diente-atras', dict(DIENTE, dentellonX=3.4)), ('diente-sin-pasivo', dict(DIENTE, fraccionPasivo=0, fraccionPasivoSismo=0)),
        ('todo', dict(AGUA, **DIENTE, coberturaFrente=0.8, activoDentellon=False)),
        ('todo-inclinado', dict(AGUA, **DIENTE, i=10, B=4.6, coberturaFrente=0.5, gammaFundacion=21, phiFundacion=35)),
        # solo el estado drenado incumple: la presión baja con la subpresión
        ('manda-drenado', dict(H=6.8, B=5.1, puntera=2.25, espesorZapata=0.65, gamma=17, phi=37.7, q=0, kh=0, nivelAgua=3.35, gammaSat=17, qadm=85, fsVuelco=1.2,
                               fsDeslizamiento=0.8, excentricidad=0.33)),
        # no válidos
        ('mal-agua-negativa', dict(nivelAgua=-1)), ('mal-agua-alta', dict(nivelAgua=5.2, gammaSat=20)), ('mal-sat', dict(nivelAgua=2, gammaSat=17)),
        ('mal-sat-liviano', dict(nivelAgua=2, gamma=9, gammaSat=9.5)), ('mal-solo-profundidad', dict(dentellonProfundidad=0.5)),
        ('mal-solo-ancho', dict(dentellonAncho=0.5)), ('mal-fuera', dict(DIENTE, dentellonX=3.6)), ('mal-x', dict(DIENTE, dentellonX=-0.1)),
        ('mal-cobertura', dict(DIENTE, coberturaFrente=-1)), ('mal-fraccion', dict(DIENTE, fraccionPasivo=1.2)),
        ('mal-fraccion-sismo', dict(DIENTE, fraccionPasivoSismo=-0.1)), ('mal-phi', dict(DIENTE, phiFundacion=55)),
        ('mal-fundacion', dict(DIENTE, gammaFundacion=0)), ('mal-vuelca', dict(nivelAgua=5, gammaSat=20, B=2.2, puntera=0.3)),
    ]
    rnd = random.Random(205)
    u = lambda a, b: round(rnd.uniform(a, b), 3)  # noqa: E731
    for n in range(160):
        H = u(2.5, 7)
        d = dict(H=H, B=u(0.6, 1.1) * H, espesorCorona=0.25, espesorBase=u(0.3, 0.7), espesorZapata=u(0.35, 0.8), puntera=u(0, 0.18) * H,
                 gamma=u(16, 20), phi=u(26, 38), i=rnd.choice([0, 0, u(0, 15)]), q=rnd.choice([0, 10, u(0, 20)]), mu=u(0.35, 0.65),
                 kh=rnd.choice([0, 0.05, 0.1]), kv=rnd.choice([0, 0.03]), qadm=u(120, 350), inerciaRelleno=rnd.random() < 0.5)
        if rnd.random() < 0.75:
            d.update(nivelAgua=u(0.1, 0.9) * H, gammaSat=d['gamma'] + u(0, 3))
        if rnd.random() < 0.75:
            d.update(dentellonProfundidad=u(0.2, 1.2), dentellonAncho=u(0.25, 0.6), coberturaFrente=rnd.choice([0, u(0, 1.5)]), phiFundacion=u(25, 40),
                     gammaFundacion=u(16, 22), activoDentellon=rnd.random() < 0.5, fraccionPasivo=rnd.choice([1, 0.5]), fraccionPasivoSismo=u(0.3, 1))
        c.append(('azar-%d' % n, d))
    return [{'id': k, 'tipo': 'voladizo', 'datos': {**BASE, **d}} for k, d in c]


def compara(pid, app, ref, ruta=''):
    for k, v in ref.items():
        a = app.get(k) if isinstance(app, dict) else None
        if isinstance(v, dict):
            compara(pid, a or {}, v, ruta + k + '.')
        elif isinstance(v, bool):
            if a is not v:
                falla('%s: %s%s = %s y debe ser %s' % (pid, ruta, k, a, v))
        elif not isinstance(a, (int, float)) or abs(a - v) > max(1e-6, 1e-6 * abs(v)):
            falla('%s: %s%s = %s y debe ser %.6f' % (pid, ruta, k, a, v))


def autoprueba():
    """Comprobaciones a mano del propio validador."""
    def igual(n, a, b, tol=0.01):
        if abs(a - b) > tol:
            falla('autoprueba %s: %.4f y a mano %.4f' % (n, a, b))
    d = {**BASE, 'kh': 0}
    igual('hw=0', voladizo(dict(d, nivelAgua=0))['estatico']['FSd'], v1.voladizo(d)['estatico']['FSd'], 1e-9)
    r = voladizo(dict(d, **AGUA))
    igual('Ew', r['agua']['Ew'], 19.62)                       # 9.81·2²/2
    igual('U', r['agua']['U'], 37.28)                         # 9.81·2·3.8/2
    igual('Ea', r['Ea'], (18 * 4.5 + 18 * 3 * 2 + 10.19 * 2 + 50) / 3)
    igual('Wrelleno', r['Wrelleno'], 18 * 2.55 * 4.5 + 2 * 2.55 * 1.5)
    r = voladizo(dict(d, **DIENTE, coberturaFrente=1))
    igual('Pp', r['estatico']['Pp'], 3 * 18 * (0.6 + 0.18))    # 42.12
    igual('Pad', r['estatico']['Pad'], (100 * 0.6 + 18 * 0.18) / 3)
    s = v1.voladizo(d)['estatico']
    igual('FSd con activo', r['estatico']['FSd'], (0.55 * s['N'] + 42.12) / (s['Hh'] + 21.08), 0.001)
    r = voladizo(dict(d, **DIENTE, coberturaFrente=1, activoDentellon=False))
    igual('FSd fig. 10-20', r['estatico']['FSd'], s['FSd'] + 42.12 / s['Hh'])


def memorias():
    nodo = subprocess.run(['node', os.path.join(AQUI, 'memorias_muro.js')], capture_output=True, text=True, cwd=mem.RAIZ)
    if nodo.returncode:
        return falla('memorias_muro.js: ' + nodo.stderr[-300:])
    condiciones = {
        'voladizo-agua': lambda e: e.get('nivelAgua', 0) > 0 and not e.get('dentellonProfundidad') and e.get('kh', 0) > 0,
        'voladizo-dentellon': lambda e: e.get('dentellonProfundidad', 0) > 0 and not e.get('nivelAgua'),
        'voladizo-agua-dentellon': lambda e: e.get('nivelAgua', 0) > 0 and e.get('dentellonProfundidad', 0) > 0 and e.get('kh', 0) == 0,
    }
    for pid, cond in condiciones.items():
        ruta = os.path.join(mem.SALIDA, pid)
        if not os.path.exists(ruta + '.json'):
            falla('falta la memoria ' + pid)
            continue
        caso, doc = json.load(open(ruta + '.json', encoding='utf-8')), open(ruta + '.html', encoding='utf-8').read()
        e = caso['entrada']
        if not cond(e):
            falla(pid + ': los datos no corresponden al caso')
        ref = voladizo(e)
        compara(pid, caso['resultado'], ref)
        filas, plano = mem.filas_tabla(doc), re.sub(r'\s+', ' ', mem.texto(doc))
        pide = [('Factor de seguridad al deslizamiento', ref['estatico']['FSd']), ('Factor de seguridad al vuelco', ref['estatico']['FSv']),
                ('Presión máxima en la base', ref['estatico']['sigmaMax'])]
        frases = ['NHI-06-089']
        if 'agua' in ref:
            pide += [('Empuje del agua', ref['agua']['Ew']), ('Subpresión', ref['agua']['U']),
                     ('Factor de seguridad al deslizamiento con relleno drenado', ref['drenado']['FSd']),
                     ('Factor de seguridad al vuelco con relleno drenado', ref['drenado']['FSv']),
                     ('Presión máxima en la base con relleno drenado', ref['drenado']['sigmaMax'])]
            if 'sismo' in ref:
                frases.append('El sismo se verifica con el relleno drenado')
        if 'dentellon' in ref:
            pide += [('Coeficiente de empuje pasivo Kp', ref['dentellon']['Kp']), ('Empuje pasivo en el dentellón', ref['estatico']['Pp']),
                     ('Empuje activo tras el dentellón', ref['estatico']['Pad'])]
            if 'sismo' in ref:
                pide.append(('Empuje pasivo en el dentellón con sismo', ref['sismo']['Pp']))
            frases.append('NHI-11-032')
        for etiqueta, v in pide:
            n = mem.numero(filas.get(etiqueta))
            if n is None or abs(n - v) > 0.0501:
                falla('%s: «%s» dice %s y debe ser %.2f' % (pid, etiqueta, filas.get(etiqueta), v))
        for f in frases:
            if f not in plano:
                falla('%s: falta «%s»' % (pid, f))
        for f in ('No se modela empuje hidrostático',) + (('Se omiten el empuje pasivo',) if 'dentellon' in ref else ()):
            if f in plano:
                falla('%s: contradice el cálculo: «%s»' % (pid, f))


def main():
    autoprueba()
    if fallas:
        print('%d fallas' % len(fallas))
        return 1
    with open(os.path.join(mem.RAIZ, 'src', 'calc', 'voladizo.js'), encoding='utf-8') as f:
        if 'nivelAgua' not in f.read():
            print('0 fallas · el agua y el dentellón llegan con la tarea 205')
            return 0
    cs = casos()
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
        json.dump(cs, open(ent, 'w', encoding='utf-8'))
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_muro.js'), ent, sal], capture_output=True, text=True)
        salida = {r['id']: r for r in json.load(open(sal, encoding='utf-8'))} if p.returncode == 0 else {}
    validos = 0
    for c in cs:
        r = salida.get(c['id']) or {}
        try:
            ref = voladizo(c['datos'])
        except Invalido as err:
            if r.get('ok') is not False or not r.get('errores'):
                falla('%s: debe rechazarse (%s)' % (c['id'], err))
            continue
        validos += 1
        if not r.get('ok'):
            falla('%s: la app lo rechaza: %s' % (c['id'], r.get('errores')))
            continue
        compara(c['id'], r['resultado'], ref)
        if c['id'] == 'base' and any(k in r['resultado'] for k in ('agua', 'drenado', 'dentellon')):
            falla('base: sin agua ni dentellón el resultado no debe cambiar')
        if c['id'] == 'manda-drenado' and not (ref['estatico']['cumple'] and not ref['drenado']['cumple']):
            falla('manda-drenado: el caso dejó de servir')
    memorias()
    print('%d casos válidos de %d, %d fallas' % (validos, len(cs), len(fallas)))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
