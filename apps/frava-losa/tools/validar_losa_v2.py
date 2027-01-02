#!/usr/bin/env python3
"""Validador independiente de FRAVA Losa versión 2 (tarea 113): losa maciza en una dirección (simple, continua y
voladizo) y losa nervada en una dirección vaciada en sitio.
Lo escribe Claude; Codex no lo modifica.

Fuentes: `codex/fuentes/losa.md` y `codex/fuentes/v2-hormigon.md` (ACI 318-08 según el texto de NSR-10 Título C).
Los límites dimensionales de la losa nervada son los de NSR-10 C.8.13, que la propia norma declara distintos de ACI.
Unidades: mm, MPa; luces en m; cargas en kN/m²; momentos en kN·m (por metro de franja o por nervio).

Contrato: `node tools/casos_losa.js entrada.json salida.json`, tipos 'unaDireccion' y 'nervada'.
Uso: python3 tools/validar_losa_v2.py   (desde apps/frava-losa) → termina con «N fallas».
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


def beta1(fc):
    return 0.85 if fc <= 28 else max(0.65, 0.85 - 0.05 * (fc - 28) / 7)


def area(db):
    return math.pi * db ** 2 / 4


def phi_de(et, fy):
    ety = fy / ES
    return 0.65 if et <= ety else 0.90 if et >= 0.005 else 0.65 + (et - ety) * 0.25 / (0.005 - ety)


def cuantia_temp(fy):                                   # C.7.12.2.1
    return 0.002 if fy < 420 else max(0.0014, 0.0018 * 420 / fy)


def as_rect(M, b, d, fc, fy):
    """Acero para φMn = M con φ = 0,90 en sección rectangular. None si no alcanza."""
    k = fy / (1.7 * fc * b)
    disc = d ** 2 - 4 * k * (M * 1e6 / 0.9) / fy
    return None if disc < 0 else (d - math.sqrt(disc)) / (2 * k)


def mn_rect(As, b, d, fc, fy):
    a = As * fy / (0.85 * fc * b)
    c = a / beta1(fc)
    et = 0.003 * (d - c) / c
    return et, phi_de(et, fy) * As * fy * (d - a / 2) / 1e6


# ---------------------------------------------------------------- tramo y coeficientes (C.13.5.5.3)
def comunes(d, rec_def, db_min, db_max):
    fc, fy = d.get('fc', 21), d.get('fy', 420)
    rec, db = d.get('recubrimiento', rec_def), d.get('diametro', 10)
    cm, cv = d.get('cargaMuerta', 0), d['cargaViva']
    pg = d.get('pesoHormigon', 24)
    fD, fL = d.get('factorMuerta', 1.2), d.get('factorViva', 1.6)
    ln, h = d['ln'], d['h']
    for v in (ln, h, rec, pg, fD, fL):
        exige(isinstance(v, (int, float)) and v > 0, 'datos positivos')
    exige(cm >= 0 and cv >= 0, 'cargas no negativas')
    exige(17 <= fc <= 70 and 280 <= fy <= 550 and db_min <= db <= db_max, 'material o diámetro fuera de rango')
    tramo = d.get('tramo')
    exige(tramo in ('simple', 'voladizo', 'extremo', 'interior'), 'tramo desconocido')
    vanos = d.get('vanos', 3)
    ext = d.get('apoyoExterior', 'viga')
    if tramo in ('extremo', 'interior'):
        exige(vanos == int(vanos) and vanos >= 2, 'el método aproximado exige dos o más vanos')
        exige(tramo == 'extremo' or vanos >= 3, 'un vano interior exige tres o más vanos')
    if tramo == 'extremo':
        exige(ext in ('libre', 'viga', 'columna'), 'apoyo exterior desconocido')
    return fc, fy, rec, db, cm, cv, pg, fD, fL, ln, h, tramo, vanos, ext


def coeficientes(tramo, vanos, ext, ln):
    """(cPos, cNegInterior, cNegExterior, cV) por wu·ln² y por wu·ln."""
    if tramo == 'simple':
        return 1 / 8, None, None, 0.5
    if tramo == 'voladizo':
        return None, 1 / 2, None, 1.0
    corta = ln <= 3.0
    if tramo == 'interior':
        return 1 / 16, 1 / 12 if corta else 1 / 11, None, 0.5
    neg = 1 / 12 if corta else 1 / 9 if vanos == 2 else 1 / 10
    return (1 / 11 if ext == 'libre' else 1 / 14), neg, {'libre': None, 'viga': 1 / 24, 'columna': 1 / 16}[ext], 0.575


DIV_MACIZA = dict(simple=20, extremo=24, interior=28, voladizo=10)      # tabla C.9.5(a)
DIV_NERVADA = dict(simple=16, extremo=18.5, interior=21, voladizo=8)


# ---------------------------------------------------------------- losa maciza en una dirección
def unaDireccion(d):
    fc, fy, rec, db, cm, cv, pg, fD, fL, ln, h, tramo, vanos, ext = comunes(d, 20, 8, 25)
    pp = pg * h / 1000
    exige(tramo in ('simple', 'voladizo') or cv <= 3 * (pp + cm), 'la carga viva supera tres veces la muerta')
    qu = fD * (pp + cm) + fL * cv
    dd = h - rec - db / 2
    exige(dd > 0, 'el espesor no alcanza')
    cP, cNI, cNE, cV = coeficientes(tramo, vanos, ext, ln)
    b = 1000.0
    asmin = cuantia_temp(fy) * b * h                    # C.10.5.4
    fs = 2 * fy / 3                                     # C.10.6.4
    smax = min(3 * h, 450, 380 * 280 / fs - 2.5 * rec, 300 * 280 / fs)  # C.7.6.5, C.10.5.4 y C.10-4

    def franja(c):
        if c is None:
            return None
        M = c * qu * ln ** 2
        req = as_rect(M, b, dd, fc, fy)
        if req is None:
            return dict(M=M, d=dd, AsReq=None, As=None, s=None, cumple=False)
        As = max(asmin, req)
        scal = b * area(db) / As
        s = math.floor(min(scal, smax) / 10 + 1e-9) * 10
        if s < 10:
            return dict(M=M, d=dd, AsReq=req, As=As, s=None, cumple=False)
        prov = b * area(db) / s
        et, pmn = mn_rect(prov, b, dd, fc, fy)
        return dict(M=M, d=dd, AsReq=req, As=As, sCalculo=scal, s=s, AsProvisto=prov, et=et, phiMn=pmn,
                    cumple=pmn >= M and et >= 0.004)

    fr = dict(positivo=franja(cP), negativoInterior=franja(cNI), negativoExterior=franja(cNE))
    Vu = cV * qu * ln
    pvc = 0.75 * 0.17 * min(math.sqrt(fc), 8.3) * b * dd / 1000
    hmin = ln * 1000 / DIV_MACIZA[tramo] * (0.4 + fy / 700)
    stemp = math.floor(min(b * area(db) / asmin, 5 * h, 450) / 10 + 1e-9) * 10
    r = dict(pesoPropio=pp, qu=qu, d=dd, AsMin=asmin, sMax=smax, franjas=fr, Vu=Vu, phiVc=pvc, hMinimo=hmin,
             temperatura=dict(As=asmin, s=stemp), cumpleEspesor=h >= hmin - 1e-9, cumpleCortante=Vu <= pvc)
    r['cumpleFlexion'] = all(f['cumple'] for f in fr.values() if f)
    r['cumple'] = r['cumpleFlexion'] and r['cumpleEspesor'] and r['cumpleCortante']
    return r


# ---------------------------------------------------------------- losa nervada en una dirección (C.8.13)
def nervada(d):
    fc, fy, rec, db, cm, cv, pg, fD, fL, ln, h, tramo, vanos, ext = comunes(d, 20, 10, 25)
    hf, bw, s = d['hf'], d['bw'], d['s']
    alig = d.get('aligeramiento')
    pal = d.get('pesoAligeramiento', 0)
    exige(alig in ('permanente', 'removible'), 'aligeramiento desconocido')
    exige(hf > 0 and bw > 0 and s > bw and h > hf and pal >= 0, 'geometría del nervio')
    libre = s - bw
    # límites de NSR-10 C.8.13.2, C.8.13.3, C.8.13.5.2 y C.8.13.6.1
    hfmin = max(40.0, libre / 20) if alig == 'permanente' else max(50.0, libre / 12)
    smaxn = min(2.5 * h, 1200.0)
    geo = dict(anchoMinimo=100.0, alturaMaxima=5 * bw, separacionMaxima=smaxn, losetaMinima=hfmin,
               cumpleAncho=bw >= 100, cumpleAltura=h <= 5 * bw, cumpleSeparacion=s <= smaxn, cumpleLoseta=hf >= hfmin)
    geo['cumple'] = all(geo[k] for k in ('cumpleAncho', 'cumpleAltura', 'cumpleSeparacion', 'cumpleLoseta'))
    seprio = min(10 * h, 4000.0)                         # C.8.13.3.1
    riostras = max(0, math.ceil(ln * 1000 / seprio - 1e-9) - 1)
    pp = pg * (hf + bw * (h - hf) / s) / 1000 + pal      # kN/m²
    exige(tramo in ('simple', 'voladizo') or cv <= 3 * (pp + cm), 'la carga viva supera tres veces la muerta')
    qu = fD * (pp + cm) + fL * cv
    wu = qu * s / 1000                                   # kN/m por nervio
    dd = h - rec - db / 2
    util = bw - 2 * rec - db
    exige(dd > hf and util >= 0, 'el nervio no alcanza para el recubrimiento y la barra')
    nmax = int(math.floor(util / (db + max(db, 25.0)) + 1e-9)) + 1
    bf = min(float(s), ln * 1000 / 4, bw + 16 * hf)      # C.8.12.2
    cP, cNI, cNE, cV = coeficientes(tramo, vanos, ext, ln)
    rf = math.sqrt(fc)
    amin_w = max(0.25 * rf, 1.4) * bw * dd / fy          # C.10.5.1

    def positivo(c):
        if c is None:
            return None
        M = c * wu * ln ** 2
        # acero requerido con ala comprimida
        req = as_rect(M, bf, dd, fc, fy)
        if req is not None and req * fy / (0.85 * fc * bf) > hf:
            cf = 0.85 * fc * (bf - bw) * hf
            disc = dd ** 2 - 2 * (M * 1e6 / 0.9 - cf * (dd - hf / 2)) / (0.85 * fc * bw)
            req = None if disc < 0 else (cf + 0.85 * fc * bw * (dd - math.sqrt(disc))) / fy
        if req is None:
            return dict(M=M, d=dd, bf=bf, AsReq=None, barras=None, cumple=False)
        piso = min(amin_w, 4 * req / 3)                  # C.10.5.3
        for n in range(1, nmax + 1):
            As = n * area(db)
            T = As * fy
            a = T / (0.85 * fc * bf)
            if a <= hf:
                Mn = T * (dd - a / 2)
            else:
                cf = 0.85 * fc * (bf - bw) * hf
                a = (T - cf) / (0.85 * fc * bw)
                Mn = cf * (dd - hf / 2) + (T - cf) * (dd - a / 2)
            c_ = a / beta1(fc)
            et = 0.003 * (dd - c_) / c_
            pmn = phi_de(et, fy) * Mn / 1e6
            if pmn >= M and As >= piso - 1e-6:
                return dict(M=M, d=dd, bf=bf, AsReq=req, AsMin=piso, barras=n, AsProvisto=As, et=et, phiMn=pmn,
                            cumple=et >= 0.004)
        return dict(M=M, d=dd, bf=bf, AsReq=req, AsMin=piso, barras=None, cumple=False)

    def negativo(c):
        if c is None:
            return None
        M = c * wu * ln ** 2
        req = as_rect(M, bw, dd, fc, fy)
        if req is None:
            return dict(M=M, d=dd, AsReq=None, As=None, cumple=False)
        # C.10.5.2: en voladizo (isostático, ala en tracción) bw se reemplaza por mín(2·bw, ancho del ala)
        amin = amin_w * (min(2 * bw, bf) / bw if tramo == 'voladizo' else 1)
        As = max(req, min(amin, 4 * req / 3))
        et, pmn = mn_rect(As, bw, dd, fc, fy)
        return dict(M=M, d=dd, AsReq=req, As=As, et=et, phiMn=pmn, cumple=pmn >= M - 1e-9 and et >= 0.004)

    fr = dict(positivo=positivo(cP), negativoInterior=negativo(cNI), negativoExterior=negativo(cNE))
    Vu = cV * wu * ln
    pvc = 0.75 * 1.10 * 0.17 * rf * bw * dd / 1000       # C.8.13.8
    hmin = ln * 1000 / DIV_NERVADA[tramo] * (0.4 + fy / 700)
    astemp = cuantia_temp(fy) * 1000 * hf                # C.8.13.5.3 / C.8.13.6.2 → C.7.12
    r = dict(geometria=geo, separacionRiostras=seprio, riostras=riostras, pesoPropio=pp, qu=qu, wu=wu, d=dd, bf=bf,
             nMax=nmax, nervio=fr, Vu=Vu, phiVc=pvc, hMinimo=hmin,
             loseta=dict(As=astemp, sMax=min(5 * hf, 450.0)),
             cumpleEspesor=h >= hmin - 1e-9, cumpleCortante=Vu <= pvc)
    r['cumpleFlexion'] = all(f['cumple'] for f in fr.values() if f)
    r['cumple'] = geo['cumple'] and r['cumpleFlexion'] and r['cumpleEspesor'] and r['cumpleCortante']
    return r


CALC = {'unaDireccion': unaDireccion, 'nervada': nervada}


def referencia(caso):
    try:
        return CALC[caso['tipo']](caso['datos'])
    except (Invalido, KeyError, TypeError):
        return None


# ---------------------------------------------------------------- casos
MAC = dict(h=180, ln=3.6, tramo='simple', fc=21, fy=420, recubrimiento=20, diametro=10, cargaMuerta=1.5, cargaViva=2.0)
NER = dict(h=250, hf=50, bw=100, s=600, ln=4.0, tramo='simple', aligeramiento='permanente', pesoAligeramiento=0.6,
           fc=21, fy=420, recubrimiento=20, diametro=12, cargaMuerta=1.5, cargaViva=2.0)


def casos():
    c = []

    def add(i, tipo, base, **k):
        d = dict(base)
        d.update(k)
        for q in [q for q, v in d.items() if v is None]:
            del d[q]
        c.append(dict(id=i, tipo=tipo, datos=d))

    add('mac-simple', 'unaDireccion', MAC)
    add('mac-delgada', 'unaDireccion', MAC, h=120)
    add('mac-voladizo', 'unaDireccion', MAC, tramo='voladizo', ln=1.5)
    add('mac-voladizo-largo', 'unaDireccion', MAC, tramo='voladizo', ln=2.5, h=200, diametro=12)
    add('mac-extremo-2', 'unaDireccion', MAC, tramo='extremo', vanos=2, apoyoExterior='viga', ln=4.2, h=160)
    add('mac-extremo-3', 'unaDireccion', MAC, tramo='extremo', vanos=4, apoyoExterior='columna', ln=4.2, h=160)
    add('mac-extremo-libre', 'unaDireccion', MAC, tramo='extremo', vanos=3, apoyoExterior='libre', ln=4.2, h=160)
    add('mac-extremo-corta', 'unaDireccion', MAC, tramo='extremo', vanos=2, apoyoExterior='viga', ln=3.0, h=130)
    add('mac-interior', 'unaDireccion', MAC, tramo='interior', vanos=3, ln=4.5, h=160)
    add('mac-interior-corta', 'unaDireccion', MAC, tramo='interior', vanos=5, ln=2.8, h=100)
    add('mac-fy280', 'unaDireccion', MAC, fy=280)
    add('mac-carga-alta', 'unaDireccion', MAC, cargaViva=60, h=120)
    add('mac-mal-viva', 'unaDireccion', MAC, tramo='interior', vanos=3, cargaViva=20)
    add('mac-mal-vanos', 'unaDireccion', MAC, tramo='interior', vanos=2)
    add('mac-mal-tramo', 'unaDireccion', MAC, tramo='empotrado')
    add('mac-mal-fc', 'unaDireccion', MAC, fc=15)
    add('mac-mal-apoyo', 'unaDireccion', MAC, tramo='extremo', vanos=2, apoyoExterior='muro')
    add('ner-simple', 'nervada', NER)
    add('ner-removible', 'nervada', NER, aligeramiento='removible', pesoAligeramiento=0, hf=50, s=700)
    add('ner-loseta-corta', 'nervada', NER, aligeramiento='removible', pesoAligeramiento=0, hf=40)
    add('ner-separada', 'nervada', NER, s=800, hf=60)
    add('ner-esbelta', 'nervada', NER, h=550, hf=50, bw=100, ln=8)
    add('ner-angosta', 'nervada', NER, bw=80, diametro=10)
    add('ner-extremo', 'nervada', NER, tramo='extremo', vanos=3, apoyoExterior='viga', ln=5.5, h=300, bw=120)
    add('ner-interior', 'nervada', NER, tramo='interior', vanos=4, ln=6.0, h=300, bw=120)
    add('ner-voladizo', 'nervada', NER, tramo='voladizo', ln=1.8)
    add('ner-larga', 'nervada', NER, ln=9, h=450, hf=60, bw=150, s=800, diametro=20)
    add('ner-dos-barras', 'nervada', NER, ln=6.5, h=350, bw=150, diametro=16)
    add('ner-cortante', 'nervada', NER, cargaViva=4.5, cargaMuerta=6, ln=6, h=300)
    add('ner-mal-alig', 'nervada', NER, aligeramiento='plastoformo')
    add('ner-mal-s', 'nervada', NER, s=90)
    add('ner-mal-hf', 'nervada', NER, hf=250)
    add('ner-mal-nervio', 'nervada', NER, bw=40)
    rnd = random.Random(113)
    for i in range(40):
        tramo = rnd.choice(['simple', 'voladizo', 'extremo', 'interior'])
        k = dict(tramo=tramo, fc=rnd.choice([21, 25, 30]), cargaMuerta=rnd.choice([1.0, 2.0, 3.0]),
                 cargaViva=rnd.choice([2.0, 3.0, 5.0]))
        if tramo == 'extremo':
            k.update(vanos=rnd.choice([2, 3, 5]), apoyoExterior=rnd.choice(['libre', 'viga', 'columna']))
        elif tramo == 'interior':
            k.update(vanos=rnd.choice([3, 4]))
        if i % 2 == 0:
            ln = rnd.choice([1.2, 1.8, 2.4]) if tramo == 'voladizo' else rnd.choice([2.5, 3.0, 3.5, 4.5, 5.5])
            add('az-mac-%02d' % i, 'unaDireccion', MAC, ln=ln, h=rnd.choice([100, 120, 150, 180, 220]),
                diametro=rnd.choice([8, 10, 12, 16]), **k)
        else:
            ln = rnd.choice([1.5, 2.0, 2.5]) if tramo == 'voladizo' else rnd.choice([4.0, 5.0, 6.0, 7.5, 9.0])
            add('az-ner-%02d' % i, 'nervada', NER, ln=ln, h=rnd.choice([200, 250, 300, 350, 400, 500]),
                hf=rnd.choice([40, 50, 60, 80]), bw=rnd.choice([100, 120, 150]), s=rnd.choice([500, 600, 700, 800, 1000]),
                aligeramiento=rnd.choice(['permanente', 'removible']), diametro=rnd.choice([10, 12, 16, 20]), **k)
    return c


def autoprueba():
    """Números hechos a mano para detectar errores del propio validador."""
    def igual(nombre, v, esp, rel=0.003):
        if not cerca(v, esp, rel):
            falla('autoprueba %s: %.6g, esperado %.6g' % (nombre, v, esp))

    r = unaDireccion(MAC)
    igual('pp maciza', r['pesoPropio'], 4.32)            # 24 · 0,18
    igual('qu maciza', r['qu'], 10.184)                  # 1,2·(4,32 + 1,5) + 1,6·2
    igual('M maciza', r['franjas']['positivo']['M'], 16.498)     # 10,184 · 3,6² / 8
    igual('AsMin maciza', r['AsMin'], 324.0)             # 0,0018 · 1000 · 180
    igual('hMin maciza', r['hMinimo'], 180.0)            # 3600 / 20
    igual('phiVc maciza', r['phiVc'], 90.56)             # 0,75 · 0,17 · √21 · 1000 · 155 / 1000
    r = nervada(NER)
    igual('pp nervada', r['pesoPropio'], 2.6)            # 24·(0,05 + 0,1·0,2/0,6) + 0,6
    igual('wu nervada', r['wu'], 4.872)                  # (1,2·4,1 + 1,6·2) · 0,6
    igual('M nervada', r['nervio']['positivo']['M'], 9.744)      # 4,872 · 16 / 8
    igual('bf nervada', r['bf'], 600)
    igual('loseta min', r['geometria']['losetaMinima'], 40)      # máx(40; 500/20)
    igual('sep max', r['geometria']['separacionMaxima'], 625)    # 2,5 · 250
    igual('riostras', r['riostras'], 1)                  # separación 2500 mm en 4 m → 1
    igual('phiVc nervada', r['phiVc'], 14.40)            # 0,75 · 1,1 · 0,17 · √21 · 100 · 224 / 1000


# ---------------------------------------------------------------- comparación
def cmp_dict(etq, a, r):
    if not isinstance(a, dict):
        falla('%s: se esperaba un objeto' % etq)
        return
    for k, v in r.items():
        w = a.get(k)
        if v is None:
            if w is not None:
                falla('%s: %s debía ser nulo y es %r' % (etq, k, w))
        elif isinstance(v, dict):
            cmp_dict('%s.%s' % (etq, k), w, v)
        elif isinstance(v, (bool, str)):
            if w != v:
                falla('%s: %s = %r, esperado %r' % (etq, k, w, v))
        elif not cerca(w, v, 0.005, 1e-4 if k == 'et' else 0.01):
            falla('%s: %s = %r, esperado %.6g' % (etq, k, w, v))


def comparar(caso, app, ref):
    i = caso['id']
    if ref is None:
        if app.get('ok') is not False or not app.get('errores'):
            falla('%s: el caso es inválido y la app no lo rechazó con mensaje' % i)
        return
    if app.get('ok') is not True or not isinstance(app.get('resultado'), dict):
        falla('%s: la app rechazó un caso válido: %s' % (i, app.get('errores')))
        return
    cmp_dict(i, app['resultado'], ref)


def main():
    autoprueba()
    cs = casos()
    refs = [referencia(c) for c in cs]
    validos = [r for r in refs if r is not None]
    print('%d casos (%d válidos, %d inválidos); cumplen %d' % (len(cs), len(validos), len(cs) - len(validos),
                                                              sum(r['cumple'] for r in validos)))
    if '--solo-referencia' in sys.argv:
        print('%d fallas' % len(fallas))
        return 1 if fallas else 0
    with tempfile.TemporaryDirectory() as tmp:
        ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
        with open(ent, 'w', encoding='utf-8') as f:
            json.dump(cs, f)
        p = subprocess.run(['node', os.path.join(AQUI, 'casos_losa.js'), ent, sal], capture_output=True, text=True)
        if p.returncode != 0 or not os.path.exists(sal):
            falla('casos_losa.js no terminó bien: %s' % (p.stderr or p.stdout)[-400:])
            print('%d fallas' % len(fallas))
            return 1
        with open(sal, encoding='utf-8') as f:
            out = json.load(f)
    por_id = {o.get('id'): o for o in out if isinstance(o, dict)}
    for c, r in zip(cs, refs):
        if c['id'] not in por_id:
            falla('%s: falta en la salida' % c['id'])
        else:
            comparar(c, por_id[c['id']], r)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
