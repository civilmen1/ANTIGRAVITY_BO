#!/usr/bin/env python3
"""Validador independiente de FRAVA Muro versión 2 (tareas 119 y 191): armado del muro en voladizo.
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

Tarea 191. Páginas del PDF de la NSR-10:
  Combinaciones (C.9.2.1, p. 134). Con sismo, 1.0L sale de C.9-5 y 1.6H de C.9-7; se aplican juntos:
    1.2D + 1.6(H + L), sin y con el peso de q en el talón; 0.9D + 1.6(H + L);
    con kh > 0: 1.2D + 1.6H + 1.0L + 1.0E, sin y con q en el talón, y 0.9D + 1.6H + 1.0L + 1.0E.
    H es el empuje del suelo, L el de la sobrecarga y E el incremento de Mononobe-Okabe más la inercia de los pesos.
    En la pantalla, E es el incremento sobre su altura, aplicado a puntoSismo·h, más la inercia de la propia pantalla.
  C.10.6.4 (p. 157), en la pantalla: s ≤ mín(380·280/fs − 2.5·cc; 300·280/fs), con fs = 2/3·fy.
  C.15.8.2.2 (p. 304) y C.14.3.2 (p. 292): cuantía vertical en la junta 0.0012 (0.0015 con más de 16 mm o fy < 420).
    Con más de 250 mm va en dos capas (C.14.3.4), la mitad en cada una.
  C.12.5 (pp. 234–235): gancho de 90° de la pantalla en la zapata, k = 0.7 con 50 mm tras la pata.
  C.15.6 (p. 302), C.12.2 (p. 230) y C.12.5: barras de la zapata a cada lado de las caras de la pantalla.
  C.22.5.1 (p. 424) y C.22.4.7 (p. 423): el hormigón simple resiste 0.60·0.42·√f'c·(h − 50)²/6 si h ≥ 200 mm.
  C.11.6 (pp. 205–207): cortante por fricción en la junta, φ = 0.75 y μ = 0.6 (sin rugosidad
    intencional), sólo con el acero de la cara del relleno.
  C.12.15 (pp. 252–253): traslapo clase B, 1.3·ld ≥ 300 mm.
Tarea 206. Agua, dentellón y fisuración de la zapata (codex/fuentes/muro-agua-dentellon.md):
  - Con agua se agregan tres combinaciones estáticas. El empuje efectivo, el del agua y la subpresión llevan 1.6 (H de
    C.9.2.1 incluye el agua en el suelo). La subpresión también empuja hacia arriba la puntera y el talón.
  - El dentellón es un voladizo bajo la zapata. Se arma en U, igual en las dos caras, para el mayor entre el pasivo sin
    reducir y el activo, drenados y con 1.6. Mínimo y separación como en la zapata (C.10.5.4).
  - fisuracionZapata aplica C.10.6.4 a la puntera, el talón y el dentellón. C.10.6 habla de vigas y losas en una
    dirección, no de zapatas: por eso es opcional.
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
import validar_agua_muro as agua  # noqa: E402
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
    phiVc = 0.75 * 0.17 * min(math.sqrt(fc), 8.3) * 1000 * d / 1000  # C.11.1.2: √f´c ≤ 8.3 MPa
    return {'Vu': Vu, 'phiVc': phiVc, 'cumpleCortante': Vu <= phiVc}


def armado(d):
    agua.voladizo(d)                                                        # valida geometría, suelo, agua y dentellón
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

    kh, kv, ps = d.get('kh', 0), d.get('kv', 0), d.get('puntoSismo', 0.6)
    kae = v1.mononobe(phi, i, 0, i, kh, kv)[2] if kh > 0 else 0

    def incremento(z):
        """Incremento de Mononobe-Okabe sobre una altura z."""
        if kh <= 0:
            return 0.0
        return max(0.0, 0.5 * gs * z ** 2 * ((1 - kv) * kae - Ka)) + max(0.0, (kae - Ka) * q * z)

    xr, xf = p + tb - tc, p + tb
    fuste = [(gc * tc * hp, xr + tc / 2, hp / 2), (gc * (tb - tc) * hp / 2, p + 2 * (tb - tc) / 3, hp / 3)]   # y sobre la zapata
    zap = [(gc * B * hz, B / 2, hz / 2)]
    suelo = [(gs * t * hp, B - t / 2, hz + hp / 2), (gs * t * t * ti / 2, B - t / 3, H + t * ti / 3)]
    pesos = zap + [(w, x, y + hz) for w, x, y in fuste] + suelo
    masas = pesos if d.get('inerciaRelleno', True) else pesos[:3]
    Eg, Eq, dE, dEp = 0.5 * gs * Ka * Hv ** 2, Ka * q * Hv, incremento(Hv), incremento(hp)

    # ---- demandas de cada combinación
    hw, gsat = d.get('nivelAgua', 0), d.get('gammaSat', gs)
    gb, GW = gsat - agua.GW, agua.GW

    def capas_agua(alto, b):
        """Empuje efectivo y del agua sobre una altura `alto` con b metros sumergidos: (fuerza, momento) de cada uno."""
        a = alto - b
        F = Ka * (gs * a * a / 2 + gs * a * b + gb * b * b / 2)
        M = Ka * (gs * a * a / 2 * (b + a / 3) + gs * a * b * b / 2 + gb * b ** 3 / 6)
        return F, M, GW * b * b / 2, GW * b ** 3 / 6

    def con_agua(nombre, fD, wq):
        F, M, W_, Mw_ = capas_agua(hp, max(0.0, hw - hz))
        Mpan = 1.6 * (ci * (M + Ka * q * hp ** 2 / 2) + Mw_)
        Vpan = 1.6 * (ci * (F + Ka * q * hp) + W_)
        F, M, W_, Mw_ = capas_agua(Hv, hw)
        Ev, U = 1.6 * (F + Eq) * si, 1.6 * GW * hw * B / 2
        rel = suelo + [((gsat - gs) * t * max(0.0, hw - hz), B - t / 2, 0)]
        ps_ = pesos + rel[-1:]
        N = fD * sum(w for w, _, _ in ps_) + Ev + wq * t - U
        exige(N > 0, 'flota')
        Mr = fD * sum(w * x for w, x, _ in ps_) + Ev * B + wq * t * (B - t / 2)
        Mv = 1.6 * (ci * (M + Eq * Hv / 2) + Mw_) + U * 2 * B / 3
        e = B / 2 - (Mr - Mv) / N
        qf, co = presion(N, e, B)
        qt = lambda x: qf(x) + 1.6 * GW * hw * x / B                         # noqa: E731  contacto más subpresión
        pz, xc = fD * gc * hz, max(0.0, p - dz / 1000)
        down = (pz + wq) * t + fD * sum(w for w, _, _ in rel) + Ev
        Mdown = (pz + wq) * t ** 2 / 2 + fD * sum(w * (x - xf) for w, x, _ in rel) + Ev * t
        return {'nombre': nombre, 'Nu': N, 'eu': e, 'quPuntera': qf(0), 'quTalon': qf(B), 'Mpantalla': Mpan, 'Vpantalla': Vpan,
                'Mpuntera': integra(qt, co, 0, p, lambda x: p - x) - pz * p ** 2 / 2,
                'Vpuntera': integra(qt, co, 0, xc, lambda x: 1.0) - pz * xc,
                'Mtalon': Mdown - integra(qt, co, xf, B, lambda x: x - xf), 'Vtalon': down - integra(qt, co, xf, B, lambda x: 1.0)}

    def combinacion(nombre, fD, fL, fE, wq):
        Mpan = ci * (1.6 * gs * Ka * hp ** 3 / 6 + fL * Ka * q * hp ** 2 / 2 + fE * dEp * ps * hp) \
            + fE * kh * sum(w * y for w, _, y in fuste)
        Vpan = ci * (1.6 * gs * Ka * hp ** 2 / 2 + fL * Ka * q * hp + fE * dEp) + fE * kh * sum(w for w, _, _ in fuste)
        Ev = (1.6 * Eg + fL * Eq + fE * dE) * si
        N = fD * sum(w for w, _, _ in pesos) + Ev + wq * t
        Mr = fD * sum(w * x for w, x, _ in pesos) + Ev * B + wq * t * (B - t / 2)
        Mv = ci * Hv * (1.6 * Eg / 3 + fL * Eq / 2 + fE * dE * ps) + fE * kh * sum(w * y for w, _, y in masas)
        e = B / 2 - (Mr - Mv) / N
        qf, co = presion(N, e, B)
        pz, xc = fD * gc * hz, max(0.0, p - dz / 1000)
        Mt = integra(qf, co, 0, p, lambda x: p - x) - pz * p ** 2 / 2
        Vt = integra(qf, co, 0, xc, lambda x: 1.0) - pz * xc
        F = (pz + wq) * t + fD * sum(w for w, _, _ in suelo) + Ev
        M = (pz + wq) * t ** 2 / 2 + fD * sum(w * (x - xf) for w, x, _ in suelo) + Ev * t
        return {'nombre': nombre, 'Nu': N, 'eu': e, 'quPuntera': qf(0), 'quTalon': qf(B), 'Mpantalla': Mpan,
                'Vpantalla': Vpan, 'Mpuntera': Mt, 'Vpuntera': Vt,
                'Mtalon': M - integra(qf, co, xf, B, lambda x: x - xf),      # positivo: tracción arriba
                'Vtalon': F - integra(qf, co, xf, B, lambda x: 1.0)}
    con_q = q > 0 and t > 0
    cs = [combinacion('1.2D + 1.6(H + L)', 1.2, 1.6, 0, 0)]
    if con_q:
        cs.append(combinacion('1.2D + 1.6(H + L), q en el talón', 1.2, 1.6, 0, 1.6 * q))
    cs.append(combinacion('0.9D + 1.6(H + L)', 0.9, 1.6, 0, 0))
    if kh > 0:
        cs.append(combinacion('1.2D + 1.6H + 1.0L + 1.0E', 1.2, 1.0, 1, 0))
        if con_q:
            cs.append(combinacion('1.2D + 1.6H + 1.0L + 1.0E, q en el talón', 1.2, 1.0, 1, q))
        cs.append(combinacion('0.9D + 1.6H + 1.0L + 1.0E', 0.9, 1.0, 1, 0))
    if hw > 0:
        cs.append(con_agua('1.2D + 1.6(H + L) · con agua', 1.2, 0))
        if con_q:
            cs.append(con_agua('1.2D + 1.6(H + L), q en el talón · con agua', 1.2, 1.6 * q))
        cs.append(con_agua('0.9D + 1.6(H + L) · con agua', 0.9, 0))
    maximo = lambda k: max(c[k] for c in cs)                                 # noqa: E731

    # ---- pantalla
    raiz = min(math.sqrt(fc), 8.3)
    capas = 2 if tb > 0.25 + 1e-12 else 1
    rho_v = lambda db: 0.0012 if db <= 16 and fy >= 420 else 0.0015          # noqa: E731
    Mp, Vp = maximo('Mpantalla'), maximo('Vpantalla')
    Asr, okf = flexion(Mp, dp, fc, fy)
    Amin = max(0.25 * math.sqrt(fc), 1.4) / fy * 1000 * dp
    Aj = rho_v(dbp) * 1e6 * tb / capas
    fs = 2 * fy / 3
    sfis = min(380 * 280 / fs - 2.5 * rp, 300 * 280 / fs)
    exige(sfis >= 10, 'el recubrimiento no admite el control de fisuración')
    pant = dict(corte(Vp, dp, fc), Mu=Mp, d=dp, AsRequerido=Asr, AsMinimo=Amin, AsJunta=Aj, sFisuracion=sfis,
                cumpleFlexion=okf)
    if Asr is not None:
        pant['As'] = max(Asr, min(Amin, 4 * Asr / 3), Aj)
        pant.update(reparto(pant['As'], dbp, min(3 * tb * 1000, 450, sfis)))
    else:
        pant.update(As=None, separacion=None, AsProvisto=None, cumpleSeparacion=False)
    ext = lambda db: (5 if db > 25 else 4) * db                              # noqa: E731  cara exterior del doblez
    desarrollo = lambda db: fy * db / ((2.1 if db <= 20 else 1.7) * raiz)    # noqa: E731
    disp = hz * 1000 - rz - dbz - dbt
    pata = ext(dbp) + 12 * dbp
    if pata <= (p + tb) * 1000 - rp - rz + 1e-9:
        sentido = 'puntera'
    elif pata <= t * 1000 + rp + dbp - rz + 1e-9:
        sentido = 'talon'
    else:
        sentido = None
    kg = 0.7 if rz >= 50 else 1.0
    prov = pant['AsProvisto']
    ldh = max(150, 8 * dbp, 0.24 * fy / raiz * dbp * kg * min(1, Asr / prov)) if prov else None

    def largo_vertical(db):
        return H * 1000 - rp - rz - dbz - dbt - ext(db) + math.pi / 2 * (ext(db) - db / 2) + 12 * db
    pant['anclaje'] = {'disponible': disp, 'k': kg, 'ldh': ldh, 'sentido': sentido,
                       'traslapo': max(300, 1.3 * desarrollo(dbp)), 'longitud': largo_vertical(dbp),
                       'cumple': ldh is not None and disp >= ldh and sentido is not None}
    pant['cumple'] = pant['cumpleCortante'] and pant['cumpleFlexion'] and pant['cumpleSeparacion'] and pant['anclaje']['cumple']
    # cara frontal: la otra mitad del mínimo vertical
    frente = None
    if capas == 2:
        Af = rho_v(dbh) * 1e6 * tb / 2
        frente = dict(As=Af, longitud=largo_vertical(dbh), **reparto(Af, dbh, min(3 * tc * 1000, 450)))
    rho_t = 0.0020 if (dbh <= 16 and fy >= 420) else 0.0025
    Ash = rho_t * 1000 * (tc + tb) / 2 * 1000
    hor = dict(cuantia=rho_t, As=Ash, capas=capas, **reparto(Ash / capas, dbh, min(3 * tc * 1000, 450)))
    # junta pantalla–zapata, sólo con el acero de la cara del relleno
    Vn = min(0.6 * prov * min(fy, 420), min(0.2 * fc, 5.5) * tb * 1e6) / 1000 if prov else None
    junta = {'Vu': Vp, 'phiVn': 0.75 * Vn if prov else None, 'cumple': bool(prov) and Vp <= 0.75 * Vn}

    # ---- zapata
    Azmin = cuantia_minima(fy) * 1000 * hz * 1000
    sfz = min(380 * 280 / fs - 2.5 * rz, 300 * 280 / fs) if d.get('fisuracionZapata', False) else math.inf
    exige(sfz >= 10, 'el recubrimiento de la zapata no admite el control de fisuración')
    smz = min(3 * hz * 1000, 450, sfz)
    simple = 0.60 * 0.42 * raiz * 1000 * (hz * 1000 - 50) ** 2 / 6 / 1e6 if hz >= 0.2 else 0.0

    def elemento(Mu, Vu):
        Asr_, okf_ = flexion(Mu, dz, fc, fy)
        r = dict(corte(Vu, dz, fc), Mu=Mu, d=dz, AsRequerido=Asr_, AsMinimo=Azmin, cumpleFlexion=okf_)
        if Asr_ is not None:
            r['As'] = max(Asr_, Azmin)
            r.update(reparto(r['As'], dbz, smz))
        else:
            r.update(As=None, separacion=None, AsProvisto=None, cumpleSeparacion=False)
        return r

    def anclaje(Mu, prov_, vuelo, superior):
        """Un lado de la sección crítica. vuelo en m, medido hasta el borde de la zapata."""
        libre = vuelo * 1000 - rz
        if Mu <= simple:
            return {'disponible': libre, 'tipo': 'sin acero', 'cumple': True}
        if not prov_:
            return {'disponible': libre, 'tipo': None, 'cumple': False}
        A = flexion(Mu, dz, fc, fy)[0]
        ld = max(300, (1.3 if superior and hz * 1000 - rz - dbz > 300 else 1.0) * desarrollo(dbz))
        lh = max(150, 8 * dbz, 0.24 * fy / raiz * dbz * (0.7 if rz >= 65 else 1.0) * min(1, A / prov_))
        cabe = ext(dbz) + 12 * dbz <= hz * 1000 - rz - 50
        tipo = 'recta' if libre >= ld else 'gancho' if libre >= lh and cabe else None
        return {'disponible': libre, 'ld': ld, 'ldh': lh, 'tipo': tipo, 'cumple': tipo is not None}
    Mt, Vt = max(0.0, maximo('Mpuntera')), max(0.0, maximo('Vpuntera'))
    mh = max((c['Mtalon'] for c in cs), key=abs)
    cara = 'superior' if mh >= 0 else 'inferior'
    punt, talon = elemento(Mt, Vt), elemento(abs(mh), max(abs(c['Vtalon']) for c in cs))
    talon['cara'] = cara
    punt['anclaje'] = anclaje(Mt, punt['AsProvisto'], p, False)
    punt['anclajeInterior'] = anclaje(Mt, punt['AsProvisto'], B - p, False)
    talon['anclaje'] = anclaje(talon['Mu'], talon['AsProvisto'], t, cara == 'superior')
    talon['anclajeInterior'] = anclaje(talon['Mu'], talon['AsProvisto'], p + tb, cara == 'superior')
    for r in (punt, talon):
        r['cumple'] = r['cumpleCortante'] and r['cumpleFlexion'] and r['cumpleSeparacion'] and \
            r['anclaje']['cumple'] and r['anclajeInterior']['cumple']
    At = cuantia_minima(fy) * 1000 * hz * 1000
    ct = 2 if cara == 'superior' else 1
    temp = dict(As=At, capas=ct, **reparto(At / ct, dbt, min(5 * hz * 1000, 450)))
    res = {'Ka': Ka, 'talon': t, 'combinaciones': cs, 'pantalla': pant, 'frente': frente, 'horizontal': hor, 'junta': junta,
           'momentoSimple': simple, 'mayorado': {k: cs[0][k] for k in ('Nu', 'eu', 'quPuntera', 'quTalon')},
           'puntera': punt, 'talonZapata': talon, 'temperatura': temp}
    if math.isfinite(sfz):
        res['sFisuracionZapata'] = sfz
    D, w = d.get('dentellonProfundidad', 0), d.get('dentellonAncho', 0)
    if D > 0:
        phif, gf, hc, db = d.get('phiFundacion', phi), d.get('gammaFundacion', gs), d.get('coberturaFrente', 0), d.get('diametroDentellon', 12)
        exige(db > 0 and w * 1000 - rz - db / 2 > 0, 'el recubrimiento no cabe en el dentellón')
        kp, ka, sv = math.tan(rad(45 + phif / 2)) ** 2, math.tan(rad(45 - phif / 2)) ** 2, q + gs * Hv
        dd = w * 1000 - rz - db / 2
        Mk = 1.6 * max(kp * gf * (hc * D ** 2 / 2 + D ** 3 / 3), ka * (sv * D ** 2 / 2 + gf * D ** 3 / 3))
        Vk = 1.6 * max(kp * gf * (hc * D + D ** 2 / 2), ka * (sv * D + gf * D ** 2 / 2))
        A, okd = flexion(Mk, dd, fc, fy)
        k = dict(corte(Vk, dd, fc), Mu=Mk, d=dd, AsRequerido=A, AsMinimo=cuantia_minima(fy) * 1e6 * w, cumpleFlexion=okd)
        if A is None:
            k.update(As=None, separacion=None, AsProvisto=None, cumpleSeparacion=False)
        else:
            k['As'] = max(A, k['AsMinimo'])
            k.update(reparto(k['As'], db, min(3 * w * 1000, 450, sfz)))
        sub, baj = hz * 1000 - rz - dbz - dbt, D * 1000 - rz
        if k['AsProvisto'] and A is not None:
            ld = max(300, desarrollo(db))
            lh = max(150, 8 * db, 0.24 * fy / raiz * db * (0.7 if rz >= 65 else 1.0) * min(1, A / k['AsProvisto']))
            arriba = 'recta' if sub >= ld else 'gancho' if sub >= lh else None
            cabe = w * 1000 - 2 * rz >= 2 * ext(db)
            k['anclaje'] = {'arriba': arriba, 'disponibleArriba': sub, 'disponibleAbajo': baj, 'ld': ld, 'ldh': lh,
                            'cumple': arriba is not None and baj >= lh and cabe}
            k['longitud'] = 2 * (baj + sub) + w * 1000 - 2 * rz + (24 * db if arriba == 'gancho' else 0)
        else:
            k['anclaje'] = {'cumple': False}
        Al = cuantia_minima(fy) * 1e6 * w * D
        k['longitudinal'] = {'As': Al, 'barras': max(4, 2 * math.ceil(Al / (math.pi * dbt ** 2 / 4) / 2 - 1e-9), 2 * (math.ceil((D * 1000 - rz) / 450 - 1e-9) + 1))}
        k['cumple'] = k['cumpleCortante'] and k['cumpleFlexion'] and k['cumpleSeparacion'] and k['anclaje']['cumple']
        res['dentellon'] = k
    res['cumple'] = all((res.get('dentellon', {'cumple': True})['cumple'], pant['cumple'], punt['cumple'], talon['cumple'], hor['cumpleSeparacion'], temp['cumpleSeparacion'],
                         frente is None or frente['cumpleSeparacion'], junta['cumple']))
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
    add('arm-kh-inclinado', kh=0.1, kv=0.03, i=12, B=4.4, puntoSismo=0.66, qadmSismo=400)
    add('arm-kh-sin-relleno', kh=0.15, inerciaRelleno=False, B=4.2, qadmSismo=400)
    add('arm-kh-sin-q', kh=0.1, q=0, qadmSismo=400)
    add('arm-gancho-no-cabe', H=3.0, B=2.4, puntera=0.6, espesorBase=0.3, espesorZapata=0.3, diametroPantalla=25)
    add('arm-pata-al-talon', H=2.5, B=1.8, puntera=0, espesorBase=0.25, espesorZapata=0.35)
    add('arm-junta', H=1.5, B=3.0, puntera=0.6, espesorBase=0.6, espesorCorona=0.6, espesorZapata=0.4, q=150)
    add('arm-punta-gancho', puntera=0.6, espesorZapata=0.5, fc=21, kh=0.1)
    add('arm-fc70', fc=70)
    add('arm-mal-sismo', kh=0.3, B=2.6, puntera=0.3)
    add('arm-mal-fisura', recubrimientoPantalla=150, espesorBase=0.6)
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
            diametroPantalla=rnd.choice([12, 16, 20]), diametroZapata=rnd.choice([12, 16, 20]),
            **({'kh': rnd.choice([0.05, 0.1, 0.15]), 'qadmSismo': 800} if k % 2 else {}))
    return cs


def casos_agua():
    """Casos de la tarea 206; sólo cuentan cuando el motor ya los conoce."""
    base = {**casos()[0]['datos'], 'gammaSat': 20}
    A, K = {'nivelAgua': 2.0}, {'dentellonProfundidad': 0.6, 'dentellonAncho': 0.4}
    lista = [('agua', A), ('agua-zapata', {'nivelAgua': 0.4}), ('agua-sin-q', {**A, 'q': 0}), ('agua-sismo', {**A, 'kh': 0.1, 'qadmSismo': 400}),
             ('agua-inclinado', {**A, 'i': 12, 'B': 4.4}), ('agua-alta', {'nivelAgua': 4.5, 'B': 5.5, 'gammaSat': 21}), ('agua-sin-puntera', {**A, 'puntera': 0}),
             ('fisura', {'fisuracionZapata': True}), ('fisura-rec', {'fisuracionZapata': True, 'recubrimientoZapata': 150, 'espesorZapata': 0.6}),
             ('dent', K), ('dent-cubierto', {**K, 'coberturaFrente': 1.5, 'phiFundacion': 36, 'gammaFundacion': 20}),
             ('dent-hondo', {'dentellonProfundidad': 1.4, 'dentellonAncho': 0.3, 'coberturaFrente': 1.5, 'phiFundacion': 38}),
             ('dent-corto', {'dentellonProfundidad': 0.2, 'dentellonAncho': 0.4}), ('dent-angosto', {'dentellonProfundidad': 0.6, 'dentellonAncho': 0.2}),
             ('dent-16', {**K, 'diametroDentellon': 16, 'espesorZapata': 0.35}), ('dent-25', {**K, 'diametroDentellon': 25, 'espesorZapata': 0.35}),
             ('todo', {**A, **K, 'kh': 0.1, 'qadmSismo': 400, 'fisuracionZapata': True, 'coberturaFrente': 0.8}),
             ('mal-vuelca', {'nivelAgua': 5, 'B': 2.4, 'puntera': 0.3}), ('mal-agua', {'nivelAgua': 6}), ('mal-dent', {'dentellonAncho': 0.4}),
             ('mal-dent-rec', {'dentellonProfundidad': 0.5, 'dentellonAncho': 0.07}), ('mal-db', {**K, 'diametroDentellon': 0})]
    rnd = random.Random(206)
    for k in range(60):
        H = rnd.choice([3.0, 4.0, 5.0, 6.0])
        g = rnd.choice([17, 18, 19])
        d = {'H': H, 'B': round(H * rnd.uniform(0.65, 1), 2), 'puntera': round(H * rnd.uniform(0, 0.2), 2), 'espesorBase': round(H * 0.1, 2),
             'espesorZapata': round(max(0.4, H * 0.1), 2), 'gamma': g, 'gammaSat': g + rnd.choice([0, 1, 2]), 'phi': rnd.choice([28, 30, 34]),
             'i': rnd.choice([0, 0, 10]), 'q': rnd.choice([0, 10]), 'fc': rnd.choice([21, 28]), 'kh': rnd.choice([0, 0, 0.1]), 'qadmSismo': 800,
             'fisuracionZapata': rnd.random() < 0.3}
        if k % 3:
            d['nivelAgua'] = round(H * rnd.uniform(0.1, 0.7), 2)
        if k % 4:
            d.update(dentellonProfundidad=round(rnd.uniform(0.3, 1.2), 2), dentellonAncho=round(rnd.uniform(0.3, 0.6), 2),
                     coberturaFrente=rnd.choice([0, 1]), phiFundacion=rnd.choice([30, 36]), gammaFundacion=19, diametroDentellon=rnd.choice([10, 12, 16]))
        lista.append(('azar-%02d' % k, d))
    return [{'id': 'aa-' + n, 'tipo': 'armado', 'datos': {**base, **x}} for n, x in lista]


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
    # con sismo, eu se recompone con los momentos del validador de la versión 1
    ks = dict(c, kh=0.1, kv=0.02, qadmSismo=261)
    sis, est = v1.voladizo(ks)['sismo'], v1.voladizo(ks)['estatico']
    u = armado(ks)['combinaciones'][-1]
    Mv = 1.6 * (0.5 * 18 / 3 * 25) * 5 / 3 + 10 / 3 * 25 / 2 + (sis['Mv'] - est['Mv'])
    igual('eu con sismo', u['eu'], 3.8 / 2 - (0.9 * est['Mr'] - Mv) / (0.9 * est['N']))
    # equilibrio de momentos respecto de la cara trasera: la zapata y el fuste cierran con el empuje
    qf, co = presion(m['Nu'], m['eu'], 3.8)
    k0 = r['combinaciones'][0]
    fuste = 1.2 * 24 * (0.25 * 4.5 * -0.125 + 0.1 * 4.5 * (0.8 + 0.4 / 3 - 1.25))
    izquierda = integra(qf, co, 0, 1.25, lambda x: 1.25 - x) - 1.2 * 24 * 0.5 * 1.25 ** 2 / 2
    igual('equilibrio', izquierda + fuste + k0['Mtalon'], 1.6 * (6 * 125 / 6 + 10 / 3 * 25 / 2))
    # tarea 206
    z = armado(dict(c, nivelAgua=2, gammaSat=20))
    a = [x for x in z['combinaciones'] if x['nombre'] == '1.2D + 1.6(H + L) · con agua'][0]
    igual('V pantalla con agua', a['Vpantalla'], 1.6 * ((18 * 4.5 + 18 * 3 * 1.5 + 10.19 * 1.125 + 45) / 3 + 9.81 * 1.125))
    igual('M pantalla con agua', a['Mpantalla'], 1.6 * ((18 * 4.5 * 2.5 + 18 * 3 * 1.5 * .75 + 10.19 * 1.125 * .5 + 10 * 10.125) / 3 + 9.81 * 1.125 * .5))
    igual('Nu con agua', a['Nu'], m['Nu'] + 1.2 * 2 * 2.55 * 1.5 - 1.6 * 9.81 * 3.8)
    # equilibrio de la zapata con agua: contacto más subpresión contra el fuste y el empuje
    izq = a['Mpuntera'] + 0
    qf, co = presion(a['Nu'], a['eu'], 3.8)
    qt = lambda x: qf(x) + 1.6 * 9.81 * 2 * x / 3.8                          # noqa: E731
    izq = integra(qt, co, 0, 1.25, lambda x: 1.25 - x) - 1.2 * 24 * 0.5 * 1.25 ** 2 / 2
    Mh = 1.6 * ((9 * 9 * 3 + 18 * 3 * 2 * 1 + 10.19 * 2 * 2 / 3 + 50 * 2.5) / 3 + 19.62 * 2 / 3)
    igual('equilibrio con agua', izq + fuste + a['Mtalon'], Mh)
    k1 = armado(dict(c, dentellonProfundidad=0.6, dentellonAncho=0.4, coberturaFrente=1))['dentellon']
    igual('Vu dentellón', k1['Vu'], 1.6 * 3 * 18 * 0.78)
    igual('Mu dentellón', k1['Mu'], 1.6 * 3 * 18 * (0.18 + 0.072))
    return ok


def comparar(pid, app, ref, ruta=''):
    for k, v in ref.items():
        w = (app or {}).get(k)
        if isinstance(v, list):
            w = w if isinstance(w, list) else []
            if [c.get('nombre') for c in w] != [c['nombre'] for c in v]:
                falla('%s: %s = %s, esperado %s' % (pid, k, [c.get('nombre') for c in w], [c['nombre'] for c in v]))
                continue
            for a, b in zip(w, v):
                comparar(pid, a, b, 'combinación «%s».' % b['nombre'])
        elif isinstance(v, dict):
            comparar(pid, w if isinstance(w, dict) else {}, v, ruta + k + '.')
        elif isinstance(v, (bool, str)) or v is None:
            if w != v:
                falla('%s: %s%s = %s, esperado %s' % (pid, ruta, k, w, v))
        elif not v1.cerca(w, v, 0.005, 1e-3):
            falla('%s: %s%s = %s, esperado %.6g' % (pid, ruta, k, w, v))


def gobiernan(pid, app):
    """`combinacionM` y `combinacionV` nombran una combinación que da el máximo (dentro del 0,1 %)."""
    cs = {c.get('nombre'): c for c in app.get('combinaciones') or []}
    for k, m in (('pantalla', 'pantalla'), ('puntera', 'puntera'), ('talonZapata', 'talon')):
        el = app.get(k) or {}
        for letra in 'MV':
            u = el.get(letra + 'u')
            if not u:
                continue
            c = cs.get(el.get('combinacion' + letra))
            if c is None or abs(abs(c.get(letra + m) or 0) - u) > 1e-3 * u:
                falla('%s: %s.combinacion%s = %s no da %su = %.4g' % (pid, k, letra, el.get('combinacion' + letra), letra, u))


def memorias():
    """Las dos memorias nuevas: el resultado se recalcula y las demandas del dentellón están impresas."""
    raiz = os.path.dirname(AQUI)
    p = subprocess.run(['node', os.path.join(AQUI, 'memorias_muro.js')], capture_output=True, text=True, cwd=raiz)
    for pid, k in (('armado-agua', 'nivelAgua'), ('armado-dentellon', 'dentellonProfundidad')):
        ruta = os.path.join(raiz, 'tools', 'salida', 'memorias_muro', pid)
        if p.returncode or not os.path.exists(ruta + '.json'):
            falla('falta la memoria ' + pid)
            continue
        with open(ruta + '.json', encoding='utf-8') as f:
            c = json.load(f)
        with open(ruta + '.html', encoding='utf-8') as f:
            doc = f.read()
        if not c['entrada'].get(k, 0) > 0:
            falla('%s: el caso no usa %s' % (pid, k))
        ref = armado(c['entrada'])
        comparar(pid, c['resultado'], ref)
        if 'Quedan fuera el dentellón' in doc:
            falla(pid + ': la nota de alcance contradice el cálculo')
        for v in [ref['dentellon']['Mu'], ref['dentellon']['Vu']] if 'dentellon' in ref else []:
            if '%g' % round(v, 2) not in doc:
                falla('%s: no aparece %.2f del dentellón' % (pid, v))
        if 'nivelAgua' in c['entrada'] and c['entrada']['nivelAgua'] and '· con agua' not in doc:
            falla(pid + ': faltan las combinaciones con agua')


def main():
    if not autoprueba():
        print('%d fallas' % len(fallas))
        return 1
    cs = casos()
    with open(os.path.join(os.path.dirname(AQUI), 'src', 'calc', 'armado.js'), encoding='utf-8') as f:
        listo = 'diametroDentellon' in f.read()
    if listo or '--solo-referencia' in sys.argv:
        cs += casos_agua()
    else:
        print('el agua y el dentellón del armado llegan con la tarea 206')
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
            gobiernan(caso['id'], r.get('resultado') or {})
    if listo:
        memorias()
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
