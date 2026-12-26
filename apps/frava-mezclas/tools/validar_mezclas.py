#!/usr/bin/env python3
"""Validador independiente (Claude) de FRAVA Mezclas (tarea 133). Codex no lo modifica.

Fuentes: codex/fuentes/mezclas-tablas.md, mezclas-tablas.json y mezclas-aci211.md.

1. Motor: `node tools/casos_mezclas.js entrada.json salida.json`, lista {id, tipo:'mezcla', datos} →
   lista {id, ok, errores, resultado}. Los nombres de datos y resultados son los de la función `mezcla`.
2. Memorias: `node tools/memorias_mezclas.js` escribe en tools/salida/memorias_mezclas/ un <id>.html, un <id>.json
   ({tipo, entrada, resultado}) y un <id>-dosificacion.csv por cada caso de MEMORIAS.

Unidades: MPa, mm, kg/m³, %, m³. Pesos específicos en kg/m³ (secos). «dosificaciones» es null para la regla que no se
puede aplicar, y `motivo[regla]` dice por qué.
Uso: python3 tools/validar_mezclas.py   (desde apps/frava-mezclas) → termina con «N fallas».
"""
import csv
import html as htmlmod
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
T = json.load(open(os.path.join(APP, '..', '..', 'codex', 'fuentes', 'mezclas-tablas.json'), encoding='utf-8'))
REGLAS = ('aci', 'apnb', 'cbh')
fallas = []


def falla(m):
    fallas.append(m)
    print('FALLA:', m)


class Invalido(Exception):
    pass


def exige(c, m=''):
    if not c:
        raise Invalido(m)


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def interp(tabla, x):
    for (a, b), (c, e) in zip(tabla, tabla[1:]):
        if a <= x <= c:
            return b + (e - b) * (x - a) / (c - a)
    raise Invalido('fuera de tabla')


def fcm(regla, d):
    fc, ss, n = d['fc'], d.get('desviacion'), d.get('ensayos', 30)
    if regla == 'cbh':
        a, b = T['cbh'][d.get('ejecucion', 'buenas')]
        return a * fc + b
    if ss is not None and n >= 15:
        s = ss * (1.0 if n >= 30 else interp(T['factorEnsayos'], n))
        return max(fc + 1.34 * s, (fc + 2.33 * s - 3.5) if fc <= 35 else (0.9 * fc + 2.33 * s))
    if regla == 'apnb':
        return fc + 8.5 if fc <= 35 else None
    return fc + 7.0 if fc < 21 else fc + 8.3 if fc <= 35 else 1.1 * fc + 5.0


def mezcla(d):
    fc = d['fc']
    exige(num(fc) and 10 <= fc <= 60)
    tmn, asent = d['tmn'], d['asentamiento']            # '25-50' | '75-100' | '150-175' (mm)
    exige(tmn in T['tmn'] and asent in T['agua']['sinAire'])
    i = T['tmn'].index(tmn)
    nivel = d.get('aireIncorporado')                    # None | 'suave' | 'moderada' | 'extrema'
    exige(nivel in (None, 'suave', 'moderada', 'extrema'))
    con = 'conAire' if nivel else 'sinAire'
    mf = d['moduloFinura']
    exige(num(mf) and 2.4 <= mf <= 3.0)
    gr, ar = d['grava'], d['arena']                     # {pesoEspecifico, humedad=0, absorcion=0, pesoCompactado (grava), pesoSuelto?}
    pc = d.get('pesoEspecificoCemento', 3150)
    for v in (pc, gr['pesoEspecifico'], ar['pesoEspecifico'], gr['pesoCompactado']):
        exige(num(v) and v > 0)
    exige(2000 <= gr['pesoEspecifico'] <= 3500 and 2000 <= ar['pesoEspecifico'] <= 3500 and 2700 <= pc <= 3300)
    exige(gr['pesoCompactado'] < gr['pesoEspecifico'])
    for a in (gr, ar):
        exige(all(num(a.get(k, 0)) and 0 <= a.get(k, 0) <= 20 for k in ('humedad', 'absorcion')))
        exige(a.get('pesoSuelto') is None or (num(a['pesoSuelto']) and a['pesoSuelto'] > 0))
    exige(d.get('ejecucion', 'buenas') in T['cbh'])
    ss, n = d.get('desviacion'), d.get('ensayos', 30)
    exige(ss is None or (num(ss) and ss > 0))
    exige(num(n) and n == int(n) and n >= 1)
    red, aj = d.get('reduccionAgua', 0), d.get('ajusteGrava', 0)
    exige(num(red) and 0 <= red <= 30 and num(aj) and -10 <= aj <= 10)
    metodo = d.get('metodoArena', 'volumen')
    exige(metodo in ('volumen', 'peso') and d.get('formaGrava', 'triturada') in ('triturada', 'rodada'))
    regla = d.get('regla', 'aci')                       # la que decide `cumple`; las tres se calculan siempre
    exige(regla in REGLAS)
    cmin = d.get('cementoMinimo', 0)
    exige(num(cmin) and cmin >= 0)
    manual = d.get('ensayo', {})                        # {agua, aire, ac, volumenGrava}: valores de laboratorio
    for k, lo, hi in (('agua', 80, 300), ('aire', 0, 10), ('ac', 0.25, 1.0), ('volumenGrava', 0.3, 0.95)):
        exige(manual.get(k) is None or (num(manual[k]) and lo <= manual[k] <= hi))
    vol, desp = d.get('volumen', 1), d.get('desperdicio', 0)
    exige(num(vol) and vol > 0 and num(desp) and 0 <= desp <= 30)
    # exposición: una clase por categoría; por omisión, sin exigencia
    exp = {**{'F': 'F0', 'S': 'S0', 'P': 'P0', 'C': 'C0'}, **d.get('exposicion', {})}
    exige(set(exp) == set('FSPC') and all(v in T['exposicion'] and v[0] == k for k, v in exp.items()))
    lims = [T['exposicion'][v] for v in exp.values()]
    acs = [a for a, _ in lims if a]
    acMax = min(acs) if acs else None
    fcMin = max(f for _, f in lims)
    armado = d.get('uso', 'estructural') == 'estructural'   # 'estructural' | 'simple' (relleno, contrapiso)
    exige(d.get('uso', 'estructural') in ('estructural', 'simple'))
    if not armado and not acs:
        fcMin = 0
    # tamaño máximo
    topes = []
    for k, f in (('dimensionMinima', 1 / 5), ('separacionLibre', 3 / 4), ('espesorLosa', 1 / 3)):
        if d.get(k) is not None:
            exige(num(d[k]) and d[k] > 0)
            topes.append(d[k] * f)
    tmnMax = min(topes) if topes else None
    # agua, aire y grava
    agua = manual.get('agua')
    if agua is None:
        agua = T['agua'][con][asent][i]
        if d.get('formaGrava') == 'rodada':
            agua -= 15 if nivel else 18
        agua *= 1 - red / 100
    aire = manual.get('aire')
    if aire is None:
        aire = T['aire'][nivel or 'atrapado'][i]
    vg = manual.get('volumenGrava')
    if vg is None:
        vg = interp(list(zip(T['mf'], T['volumenGrueso'][i])), mf) * (1 + aj / 100)
    G = vg * gr['pesoCompactado']
    hg, ag, ha, aa = gr.get('humedad', 0), gr.get('absorcion', 0), ar.get('humedad', 0), ar.get('absorcion', 0)
    media, dos, motivo = {}, {}, {}
    for r in REGLAS:
        f = media[r] = fcm(r, d)
        dos[r], motivo[r] = None, None
        if f is None:
            motivo[r] = 'x'
            continue
        tabla = T['ac'][con]
        if manual.get('ac') is not None:
            acR = manual['ac']
        elif f > tabla[-1][0]:
            motivo[r] = 'x'
            continue
        else:
            acR = interp(tabla, max(f, tabla[0][0]))
        ac = min(acR, acMax) if acMax else acR
        C = max(agua / ac, cmin)
        ac = agua / C
        if metodo == 'volumen':
            va = 1 - (agua / 1000 + C / pc + G / gr['pesoEspecifico'] + aire / 100)
            A = va * ar['pesoEspecifico']
        else:
            A = T['densidadFresca'][con][i] - agua - C - G
        if A <= 0:
            motivo[r] = 'x'
            continue
        Ga, Aa = G * (1 + hg / 100), A * (1 + ha / 100)
        W = agua - G * (hg - ag) / 100 - A * (ha - aa) / 100
        k = 50 / C
        tot = vol * (1 + desp / 100)
        q = dict(acResistencia=acR, ac=ac, rige='durabilidad' if acMax and acMax < acR else 'resistencia',
                 cemento=C, bolsas=C / 50, gravaSeca=G, arenaSeca=A, volumenArena=A / ar['pesoEspecifico'],
                 aguaCorregida=W, gravaHumeda=Ga, arenaHumeda=Aa, densidad=W + C + Ga + Aa,
                 proporcion=dict(arena=Aa / C, grava=Ga / C, agua=W / C),
                 porBolsa=dict(arena=Aa * k, grava=Ga * k, agua=W * k,
                               arenaLitros=None if ar.get('pesoSuelto') is None else A * k / ar['pesoSuelto'] * 1000,
                               gravaLitros=None if gr.get('pesoSuelto') is None else G * k / gr['pesoSuelto'] * 1000),
                 total=dict(bolsas=math.ceil(C / 50 * tot - 1e-9), agua=W * tot, arena=Aa * tot, grava=Ga * tot))
        if cmin and C == cmin and agua / cmin < min(acR, acMax or 9):
            q['rige'] = 'cemento mínimo'
        dos[r] = q
    aireF = {'F0': 0, 'F1': 2, 'F2': 3, 'F3': 3}[exp['F']]
    orden = {None: 0, 'suave': 1, 'moderada': 2, 'extrema': 3}
    r = dict(resistenciaMedia=media, acMaximo=acMax, fcMinimo=fcMin, tmnMaximo=tmnMax, agua=agua, aire=aire,
             volumenGrava=vg, dosificaciones=dos,
             diferenciaCemento={k: None if not (dos[k] and dos['aci']) else dos[k]['cemento'] - dos['aci']['cemento']
                                for k in ('apnb', 'cbh')},
             cumpleResistencia=fc >= fcMin, cumpleTmn=tmnMax is None or tmn <= tmnMax + 1e-9,
             cumpleAire=orden[nivel] >= aireF)
    r['cumple'] = r['cumpleResistencia'] and r['cumpleTmn'] and r['cumpleAire'] and dos[regla] is not None
    return r, motivo


def referencia(d):
    try:
        return mezcla(d)
    except (Invalido, KeyError, TypeError):
        return None


ARIDOS = dict(grava=dict(pesoEspecifico=2680, pesoCompactado=1580, humedad=2, absorcion=0.8, pesoSuelto=1480),
              arena=dict(pesoEspecifico=2640, humedad=4, absorcion=1.2, pesoSuelto=1500))
BASE = dict(fc=21, tmn=19, asentamiento='75-100', moduloFinura=2.7, **ARIDOS)


def casos():
    c = []

    def add(i, **k):
        d = json.loads(json.dumps({**BASE, **k}))
        c.append(dict(id=i, tipo='mezcla', datos={q: v for q, v in d.items() if v is not None}))
    add('base')
    for f in (10, 15, 17, 20, 25, 28, 30, 35, 40):
        add('H-%d' % f, fc=f, uso='simple' if f < 17 else 'estructural')
    add('h10-estructural', fc=10)
    add('unam-1', fc=25, moduloFinura=2.6, metodoArena='peso', ensayo=dict(ac=0.617),
        grava=dict(pesoEspecifico=2680, pesoCompactado=1580), arena=dict(pesoEspecifico=2640))
    un2 = dict(fc=20, tmn=25, asentamiento='25-50', moduloFinura=2.8, aireIncorporado='moderada', ensayo=dict(ac=0.5, aire=5),
               grava=dict(pesoEspecifico=2680, pesoCompactado=1520, humedad=3, absorcion=0.5),
               arena=dict(pesoEspecifico=2640, humedad=4, absorcion=0.7))
    add('unam-2', **un2)
    add('unam-2-peso', metodoArena='peso', **un2)
    add('charcas', fc=21, tmn=12.5, moduloFinura=2.7, pesoEspecificoCemento=3040,
        ensayo=dict(agua=200, aire=2.5, ac=0.464285714285714, volumenGrava=0.57),
        grava=dict(pesoEspecifico=2547, pesoCompactado=1629, humedad=2.8, absorcion=2.6, pesoSuelto=1523),
        arena=dict(pesoEspecifico=2611, humedad=4.8, absorcion=1.0, pesoSuelto=1494))
    add('con-ss', desviacion=3.0, ensayos=20)
    add('con-ss-17', desviacion=3.5, ensayos=17)
    add('con-ss-pocos', desviacion=3.5, ensayos=10)
    add('con-ss-alto', fc=38, desviacion=2.5, ensayos=40)
    add('sulfatos', fc=31, exposicion=dict(S='S2'))
    add('sulfatos-bajo', fc=21, exposicion=dict(S='S2'))
    add('hielo', fc=31, exposicion=dict(F='F2'), aireIncorporado='extrema')
    add('hielo-poco-aire', fc=31, exposicion=dict(F='F2'), aireIncorporado='suave')
    add('cloruros', fc=35, exposicion=dict(C='C2', P='P1'))
    add('rodada', formaGrava='rodada')
    add('rodada-aire', formaGrava='rodada', aireIncorporado='suave', fc=17)
    add('plastificante', reduccionAgua=8, volumen=12.5, desperdicio=5)
    add('bombeable', asentamiento='150-175', ajusteGrava=-10)
    add('pavimento', asentamiento='25-50', ajusteGrava=10, tmn=37.5, fc=35, espesorLosa=200)
    add('tmn-grande', tmn=37.5, separacionLibre=40, dimensionMinima=200)
    add('tmn-justo', tmn=25, dimensionMinima=125)
    add('cemento-minimo', cementoMinimo=380)
    add('medias', ejecucion='medias')
    add('muy-buenas', ejecucion='muyBuenas')
    add('sin-sueltos', grava=dict(pesoEspecifico=2680, pesoCompactado=1580), arena=dict(pesoEspecifico=2640))
    add('fuera-de-tabla', fc=50)
    add('regla-apnb-h38', fc=38, regla='apnb')
    add('regla-cbh', regla='cbh')
    add('regla-cbh-h35', fc=35, regla='cbh')
    add('mal-regla', regla='x')
    add('fuera-con-aire', fc=30, aireIncorporado='moderada')
    for k, v in dict(fc=8, tmn=20, asentamiento='50', moduloFinura=3.4, aireIncorporado='mucho', reduccionAgua=45,
                     ajusteGrava=20, metodoArena='x', ejecucion='x', desviacion=-1, ensayos=12.5, volumen=0,
                     exposicion=dict(S='F1'), uso='x', cementoMinimo=-5, dimensionMinima=0, ensayo=dict(ac=1.5),
                     grava=dict(pesoEspecifico=2680, pesoCompactado=2700), arena=dict(pesoEspecifico=2.64),
                     pesoEspecificoCemento=3.15).items():
        add('mal-' + k, **{k: v})
    add('mal-sin-arena', arena=None)
    z = random.Random(133)
    for k in range(60):
        add('az-%02d' % k, fc=z.choice([10, 15, 17, 20, 21, 25, 28, 30, 35, 40]), tmn=z.choice(T['tmn']),
            asentamiento=z.choice(list(T['agua']['sinAire'])), moduloFinura=round(z.uniform(2.4, 3.0), 2),
            aireIncorporado=z.choice([None, None, 'suave', 'moderada', 'extrema']),
            ejecucion=z.choice(['medias', 'buenas', 'muyBuenas']), metodoArena=z.choice(['volumen', 'peso']),
            desviacion=z.choice([None, 2.5, 4.0]), ensayos=z.choice([15, 18, 22, 27, 30, 45]),
            uso=z.choice(['estructural', 'simple']), exposicion=z.choice([{}, {'S': 'S1'}, {'C': 'C1'}, {'P': 'P1'}]),
            volumen=z.choice([1, 7.5, 40]), desperdicio=z.choice([0, 5]))
    return c


def cmp(ruta, a, e):
    if isinstance(e, dict):
        if not isinstance(a, dict):
            return falla(f'{ruta}: {a!r}, se esperaba un objeto')
        for k, v in e.items():
            if k not in a:
                falla(f'{ruta}.{k}: falta')
            else:
                cmp(f'{ruta}.{k}', a[k], v)
    elif isinstance(e, bool) or e is None or isinstance(e, str):
        if a is not e and a != e or isinstance(e, bool) != isinstance(a, bool):
            falla(f'{ruta}: {a!r}, esperado {e!r}')
    elif not num(a) or abs(a - e) > max(0.001 * abs(e), 1e-6):
        falla(f'{ruta}: {a!r}, esperado {e:.6g}')


def autoprueba():
    def igual(n, v, e, t):
        if abs(v - e) > t:
            falla(f'autoprueba {n}: {v:.5g}, esperado {e}')
    m = {c['id']: referencia(c['datos']) for c in casos()}
    q = m['unam-1'][0]['dosificaciones']['aci']
    for n, k, e, t in (('cemento', 'cemento', 332.25, 0.01), ('grava', 'gravaSeca', 1011.2, 0.01), ('arena', 'arenaSeca', 796.55, 0.01)):
        igual('UNAM 1 ' + n, q[k], e, t)
    q = m['unam-2'][0]['dosificaciones']['aci']
    igual('UNAM 2 cemento', q['cemento'], 320, 0.01)
    igual('UNAM 2 arena por volumen', q['volumenArena'], 0.309, 0.001)
    q = m['unam-2-peso'][0]['dosificaciones']['aci']
    for k, e in (('arenaSeca', 792), ('aguaCorregida', 108), ('gravaHumeda', 1048), ('arenaHumeda', 824)):
        igual('UNAM 2 por peso ' + k, q[k], e, 1.2)
    q = m['charcas'][0]['dosificaciones']['cbh']
    for k, e in (('cemento', 430.769), ('gravaSeca', 928.53), ('volumenArena', 0.268741), ('arenaSeca', 701.6835),
                 ('aguaCorregida', 171.479), ('arenaHumeda', 735.364), ('gravaHumeda', 954.529)):
        igual('CHARCAS ' + k, q[k], e, 0.002 * e if e < 1 else 0.01)
    igual('CHARCAS fcm', m['charcas'][0]['resistenciaMedia']['cbh'], 304.17 / 10.2, 0.04)
    igual('f\'cr ACI', m['base'][0]['resistenciaMedia']['aci'], 29.3, 1e-9)
    igual('f\'cr APNB', m['base'][0]['resistenciaMedia']['apnb'], 29.5, 1e-9)
    for i, r in m.items():
        if i.startswith('mal-') != (r is None):
            falla(f'autoprueba {i}: validez inesperada')


MEMORIAS = {
    'mezcla-h21': lambda e, r: e['fc'] == 21 and r['cumple'],
    'mezcla-durabilidad': lambda e, r: r['acMaximo'] and r['cumple'] and r['dosificaciones']['aci']['rige'] == 'durabilidad',
    'mezcla-h35': lambda e, r: e['fc'] == 35,
    'mezcla-no-cumple': lambda e, r: not r['cumple'],
}
NOMBRE = {'aci': 'ACI 318-08', 'apnb': 'APNB 1225001', 'cbh': 'CBH-87'}
FILAS = [('Resistencia media requerida', lambda r, k: r['resistenciaMedia'][k], 1)] + [
    (t, (lambda c: lambda r, k: r['dosificaciones'][k] and r['dosificaciones'][k][c])(c), n) for t, c, n in (
        ('Relación a/c por resistencia', 'acResistencia', 2), ('Relación a/c adoptada', 'ac', 2), ('Cemento', 'cemento', 0),
        ('Grava seca', 'gravaSeca', 0), ('Arena seca', 'arenaSeca', 0), ('Agua por añadir', 'aguaCorregida', 0),
        ('Grava húmeda', 'gravaHumeda', 0), ('Arena húmeda', 'arenaHumeda', 0))] + [
    (t + ' por bolsa', (lambda c: lambda r, k: r['dosificaciones'][k] and r['dosificaciones'][k]['porBolsa'][c])(c), 1)
    for t, c in (('Arena', 'arena'), ('Grava', 'grava'), ('Agua', 'agua'))]
CITAS = ('ACI 211.1', 'NSR-10', 'C.5.3', 'C.4.3.1', 'R5.4.1', 'anteproyecto', 'CBH-87', 'mezcla de prueba', 'IBNORCA')
PROHIBIDO = ('preliminar', '318-19', 'cumple NB', 'cumple CBH')


def texto(h):
    return htmlmod.unescape(re.sub(r'<[^>]+>', '', h)).strip()


def memorias():
    p = subprocess.run(['node', 'tools/memorias_mezclas.js'], cwd=APP, capture_output=True, text=True)
    if p.returncode:
        return falla('memorias_mezclas.js: ' + (p.stderr or p.stdout)[-500:])
    sal = os.path.join(APP, 'tools', 'salida', 'memorias_mezclas')
    for i, cond in MEMORIAS.items():
        rutas = [os.path.join(sal, i + s) for s in ('.html', '.json', '-dosificacion.csv')]
        if not all(map(os.path.exists, rutas)):
            falla(f'{i}: falta el .html, el .json o el -dosificacion.csv')
            continue
        doc, dat = open(rutas[0], encoding='utf-8').read(), json.load(open(rutas[1], encoding='utf-8'))
        ref = referencia(dat['entrada'])
        if ref is None:
            falla(f'{i}: entrada no válida')
            continue
        r = ref[0]
        if not cond(dat['entrada'], r):
            falla(f'{i}: el caso no cumple lo que su nombre pide')
        titulos = [texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        for t in ('Datos de entrada', 'Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{i}: falta la sección «{t}»')
        trs = [[texto(x) for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', tr, re.S)] for tr in re.findall(r'<tr.*?</tr>', doc, re.S)]
        enc = next((t for t in trs if all(n in t for n in NOMBRE.values())), None)
        if not enc:
            falla(f'{i}: falta la tabla comparativa con las columnas {list(NOMBRE.values())}')
            continue
        for et, f, dec in FILAS:
            fila = next((t for t in trs if t and t[0] == et), None)
            if not fila or len(fila) < len(enc):
                falla(f'{i}: falta la fila comparativa «{et}»')
                continue
            for k in REGLAS:
                v, celda = f(r, k), fila[enc.index(NOMBRE[k])]
                if v is None:
                    ok = celda == '—'
                else:
                    try:
                        ok = abs(float(celda) - v) <= 0.5 * 10 ** -dec + 1e-6 + 0.0005 * abs(v)
                    except ValueError:
                        ok = False
                if not ok:
                    falla(f'{i}: «{et}» en {NOMBRE[k]} dice {celda!r}, esperado {v}')
        plano = texto(doc)
        for c in CITAS + ('FRAVA Mezclas v', 'FMZ-'):
            if c not in plano:
                falla(f'{i}: falta «{c}»')
        for w in PROHIBIDO:
            if re.search(re.escape(w), plano, re.I):
                falla(f'{i}: no debe decir «{w}»')
        blo = plano.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if ('No cumple' in blo) == r['cumple'] or 'umple' not in blo:
            falla(f'{i}: Verificaciones no refleja el veredicto (cumple = {r["cumple"]})')
        for a in [*dat['resultado'].get('avisos', []), *dat['resultado'].get('notas', [])]:
            a = re.sub(r'(?<=\d),(?=\d)', '.', a)  # el documento usa punto decimal
            if a not in plano:
                falla(f'{i}: el aviso o nota «{a[:50]}» no aparece')
        filas = list(csv.reader(open(rutas[2], encoding='utf-8-sig', newline='')))
        if not filas or filas[0] != ['Material', 'Unidad', *NOMBRE.values()]:
            falla(f'{i}: encabezado del CSV distinto de Material,Unidad,{",".join(NOMBRE.values())}')
            continue
        tab = {f[0]: f for f in filas[1:]}
        for m, u, c in (('Cemento', 'kg/m3', 'cemento'), ('Agua por añadir', 'kg/m3', 'aguaCorregida'),
                        ('Arena húmeda', 'kg/m3', 'arenaHumeda'), ('Grava húmeda', 'kg/m3', 'gravaHumeda')):
            f = tab.get(m)
            for j, k in enumerate(REGLAS):
                q = r['dosificaciones'][k]
                try:
                    ok = f[1] == u and (f[2 + j] == '' if q is None else abs(float(f[2 + j]) - q[c]) < 0.06)
                except (TypeError, ValueError, IndexError):
                    ok = False
                if not ok:
                    falla(f'{i}: CSV, {m} en {NOMBRE[k]}: {f}')
        print(f'{i}: revisada')


def main():
    autoprueba()
    cs = casos()
    refs = [referencia(c['datos']) for c in cs]
    print(f'{len(cs)} casos, {sum(r is not None for r in refs)} válidos, {sum(bool(r and r[0]["cumple"]) for r in refs)} cumplen')
    if '--solo-referencia' not in sys.argv:
        with tempfile.TemporaryDirectory() as tmp:
            e, s = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
            json.dump(cs, open(e, 'w', encoding='utf-8'))
            p = subprocess.run(['node', 'tools/casos_mezclas.js', e, s], cwd=APP, capture_output=True, text=True)
            out = json.load(open(s, encoding='utf-8')) if p.returncode == 0 and os.path.exists(s) else []
            if not out:
                falla('casos_mezclas.js no terminó bien: ' + (p.stderr or p.stdout)[-400:])
        por = {o.get('id'): o for o in out}
        for c, ref in zip(cs, refs):
            o = por.get(c['id'])
            if o is None:
                falla(f"{c['id']}: falta en la salida")
            elif ref is None:
                if o.get('ok') is not False or not o.get('errores'):
                    falla(f"{c['id']}: debía rechazarse con un mensaje")
            elif o.get('ok') is not True:
                falla(f"{c['id']}: rechazado: {o.get('errores')}")
            else:
                cmp(c['id'], o['resultado'], ref[0])
                for k, m in ref[1].items():
                    v = (o['resultado'].get('motivo') or {}).get(k)
                    if (m is None) != (not v):
                        falla(f"{c['id']}: motivo.{k} = {v!r}")
        memorias()
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
