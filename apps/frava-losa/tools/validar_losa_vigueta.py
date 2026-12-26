#!/usr/bin/env python3
"""Validador independiente de la losa aligerada con vigueta pretensada SOBOPRET (tarea 131).
Lo escribe Claude; Codex no lo modifica.

Fuente: codex/fuentes/viguetas-sobopret.md y .csv (ficha de SOBOCE, marzo y diciembre de 2025).
Contrato: `node tools/casos_losa.js entrada.json salida.json`, tipo 'vigueta'.
Unidades: mm, m, MPa, kN/m²; momentos en kN·m por metro de ancho; cortantes en kN por nervio.
Uso: python3 tools/validar_losa_vigueta.py   (desde apps/frava-losa) → termina con «N fallas».
"""
import csv
import json
import math
import os
import random
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import validar_losa_v2 as v2  # noqa: E402

G = 9.80665 / 1000                                      # kg → kN
SERIES = ('VT10', 'VT20', 'VT30', 'VT40', 'VT50', 'VT60')
exige, falla, fallas, cerca = v2.exige, v2.falla, v2.fallas, v2.cerca


def leer_tabla():
    ruta = os.path.join(AQUI, '..', '..', '..', 'codex', 'fuentes', 'viguetas-sobopret.csv')
    t = {}
    for f in csv.DictReader(open(ruta, encoding='utf-8'), delimiter=';'):
        m = {s: float(f[s]) for s in SERIES}
        k = (int(f['paso_mm']), int(f['H_mm']))
        if k == (710, 170):
            m['VT50'] = None                            # celda inconsistente en la ficha
        t[k] = dict(tipo=f['tipo'], paso=k[0], h=k[1], altoComplemento=int(f['B_mm']),
                    anchoComplemento=int(f['anchoComplemento_mm']), hormigon=float(f['hormigon_m3_m2']),
                    peso=float(f['pesoPropio_kg_m2']), momentos=m)
    return t


TABLA = leer_tabla()


def menor_serie(fila, Mu):
    for s in SERIES:
        m = fila['momentos'][s]
        if m is not None and m * G >= Mu:
            return s
    return None


def vigueta(d):
    paso, h, ln, apoyo = d['paso'], d['h'], d['ln'], d['apoyo']
    fc = d.get('fc', 21)
    cm, cv = d.get('cargaMuerta', 0), d['cargaViva']
    fD, fL = d.get('factorMuerta', 1.2), d.get('factorViva', 1.6)
    pedida = d.get('serie')
    exige((paso, h) in TABLA, 'combinación de paso y altura fuera de la ficha')
    for v in (ln, apoyo, fD, fL):
        exige(isinstance(v, (int, float)) and v > 0, 'datos positivos')
    exige(cm >= 0 and cv >= 0 and 17 <= fc <= 70, 'cargas o material')
    f = TABLA[(paso, h)]
    exige(pedida is None or (pedida in SERIES and f['momentos'][pedida] is not None), 'serie no disponible')

    def carga(fila):
        return fD * (fila['peso'] * G + cm) + fL * cv
    qu = carga(f)
    Mu = qu * ln ** 2 / 8
    series = {s: dict(momento=None if m is None else m * G, cumple=m is not None and m * G >= Mu)
              for s, m in f['momentos'].items()}
    minima = menor_serie(f, Mu)
    serie = pedida or minima
    # cortante por nervio, como hormigón sin pretensar
    wu = qu * paso / 1000
    Vu = wu * ln / 2
    dd = 0.8 * h
    bw = paso - f['anchoComplemento']
    pv = 0.75 * 0.17 * math.sqrt(fc) * dd / 1000        # kN por mm de ancho
    phiVc, phiMac = pv * bw, pv * paso
    xm = max(0.0, (Vu - phiVc) / wu)
    macizado = math.ceil(xm * 20 - 1e-9) / 20           # m en cada extremo, hacia arriba a 0,05 m
    largo = ln + 2 * apoyo / 1000
    porPaso = 1 if f['tipo'] == 'simple' else 2
    alternativas = []
    for (p, hh), fila in TABLA.items():
        q = carga(fila)
        alternativas.append(dict(tipo=fila['tipo'], paso=p, h=hh, pesoPropio=fila['peso'] * G, Mu=q * ln ** 2 / 8,
                                 hormigon=fila['hormigon'], serie=menor_serie(fila, q * ln ** 2 / 8)))
    r = dict(tipoVigueta=f['tipo'], altoComplemento=f['altoComplemento'], anchoComplemento=f['anchoComplemento'],
             pesoPropio=f['peso'] * G, qu=qu, Mu=Mu, series=series, serieMinima=minima, serie=serie,
             momentoSerie=None if serie is None else series[serie]['momento'],
             wu=wu, Vu=Vu, d=dd, bw=bw, phiVc=phiVc, phiVcMacizo=phiMac, macizado=macizado,
             largoVigueta=largo, largoMaximo=8.5,
             loseta=dict(As=0.0018 * 1000 * 50, sMax=250.0),
             cantidades=dict(viguetas=porPaso * 1000 / paso, complementos=1000 / paso, hormigon=f['hormigon']),
             cumpleFlexion=serie is not None and series[serie]['cumple'], cumpleCortante=Vu <= phiMac,
             cumpleLargo=largo <= 8.5 + 1e-9)
    r['cumple'] = r['cumpleFlexion'] and r['cumpleCortante'] and r['cumpleLargo']
    r['alternativas'] = alternativas
    return r


def referencia(caso):
    try:
        return vigueta(caso['datos'])
    except (v2.Invalido, KeyError, TypeError):
        return None


BASE = dict(paso=500, h=200, ln=4.5, apoyo=100, fc=21, cargaMuerta=1.5, cargaViva=2.0)


def casos():
    c = []

    def add(i, **k):
        d = {**BASE, **k}
        c.append(dict(id=i, tipo='vigueta', datos={q: v for q, v in d.items() if v is not None}))
    add('vig-base')
    add('vig-serie', serie='VT40')
    add('vig-serie-corta', serie='VT10', ln=5.5)
    add('vig-doble', paso=610, h=250, ln=6.5, cargaViva=3)
    add('vig-larga', ln=8.4)
    add('vig-limite', ln=8.3, paso=510, h=250)
    add('vig-sin-serie', ln=7.5, h=150, cargaViva=5)
    add('vig-corta-ligera', ln=2.0, cargaMuerta=0.5, cargaViva=1)
    add('vig-omision', fc=None, cargaMuerta=None)
    add('vig-anomala', paso=710, h=170, ln=6.0, cargaViva=4, cargaMuerta=2)
    add('vig-anomala-limite', paso=710, h=170, ln=6.0, cargaViva=5.0, cargaMuerta=2.4)
    add('vig-cortante', paso=600, h=150, ln=1.6, cargaViva=60)
    add('vig-factores', factorMuerta=1.4, factorViva=1.7)
    add('vig-mal-anomala', paso=710, h=170, serie='VT50')
    add('vig-mal-paso', paso=450)
    add('vig-mal-h', h=220)
    add('vig-mal-serie', serie='VT70')
    add('vig-mal-ln', ln=0)
    add('vig-mal-apoyo', apoyo=None)
    add('vig-mal-fc', fc=15)
    add('vig-mal-viva', cargaViva=-1)
    rnd = random.Random(131)
    for k, (p, h) in enumerate([*TABLA] * 2):
        add('az-vig-%02d' % k, paso=p, h=h, ln=rnd.choice([3, 3.6, 4.2, 5, 5.8, 6.5, 7.4]),
            cargaMuerta=rnd.choice([0.8, 1.5, 2.5]), cargaViva=rnd.choice([1.5, 2, 3, 5]), fc=rnd.choice([21, 25, 30]))
    return c


def autoprueba():
    def igual(n, v, e, rel=0.002):
        if not cerca(v, e, rel, 1e-6):
            falla('autoprueba %s: %.6g, esperado %.6g' % (n, v, e))
    r = vigueta(BASE)
    igual('peso', r['pesoPropio'], 1.84443)             # 188,08 · 0,00980665
    igual('qu', r['qu'], 7.21332)                       # 1,2·(1,84443 + 1,5) + 3,2
    igual('Mu', r['Mu'], 18.2587)                       # · 4,5² / 8
    if r['serie'] != 'VT40' or r['serieMinima'] != 'VT40':   # 18,2587 kN·m = 1861,9 kg·m > VT30 (1856,45)
        falla('autoprueba: serie %s, esperada VT40' % r['serie'])
    igual('Vu', r['Vu'], 8.11498)                       # 3,60666 · 2,25
    igual('phiVc', r['phiVc'], 6.54401)                 # 0,75·0,17·√21·70·160/1000
    igual('macizado', r['macizado'], 0.45)              # (8,115 − 6,544)/3,60666 = 0,4356
    if len(TABLA) != 24 or sum(f['tipo'] == 'doble' for f in TABLA.values()) != 12:
        falla('autoprueba: la tabla debe tener 12 filas simples y 12 dobles')


def comparar(caso, app, ref):
    i = caso['id']
    if ref is not None and app.get('ok') is True and isinstance(app.get('resultado'), dict):
        ref = dict(ref)
        alt = ref.pop('alternativas')
        mias = {(a['paso'], a['h']): a for a in app['resultado'].get('alternativas') or [] if isinstance(a, dict)}
        if len(mias) != 24:
            falla('%s: alternativas trae %d filas distintas, esperadas 24' % (i, len(mias)))
        for a in alt:
            v2.cmp_dict('%s: alternativa %s/%s' % (i, a['paso'], a['h']), mias.get((a['paso'], a['h'])), a)
        textos = ' '.join([*(app.get('notas') or []), *(app.get('avisos') or [])])
        for t in ('SOBOCE', 'diciembre de 2025', 'momento mayorado', 'no publica', 'contraflecha', 'C.11.2.1.1'):
            if t.lower() not in textos.lower():
                falla('%s: falta «%s» en las notas o avisos' % (i, t))
    v2.comparar(caso, app, ref)


def main():
    autoprueba()
    cs = casos()
    refs = [referencia(c) for c in cs]
    ok = [r for r in refs if r]
    print('%d casos (%d válidos, %d inválidos); cumplen %d; con macizado %d' % (
        len(cs), len(ok), len(cs) - len(ok), sum(r['cumple'] for r in ok), sum(r['macizado'] > 0 for r in ok)))
    if '--solo-referencia' not in sys.argv:
        with tempfile.TemporaryDirectory() as tmp:
            ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
            json.dump(cs, open(ent, 'w', encoding='utf-8'))
            p = subprocess.run(['node', os.path.join(AQUI, 'casos_losa.js'), ent, sal], capture_output=True, text=True)
            if p.returncode or not os.path.exists(sal):
                falla('casos_losa.js no terminó bien: %s' % (p.stderr or p.stdout)[-400:])
                out = []
            else:
                out = json.load(open(sal, encoding='utf-8'))
        por_id = {o.get('id'): o for o in out if isinstance(o, dict)}
        for c, r in zip(cs, refs):
            if c['id'] in por_id:
                comparar(c, por_id[c['id']], r)
            else:
                falla('%s: falta en la salida' % c['id'])
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
