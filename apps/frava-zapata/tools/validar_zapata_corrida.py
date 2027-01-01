#!/usr/bin/env python3
"""Validador independiente de la zapata corrida bajo muro (tarea 208).
Lo escribe Claude; Codex no lo modifica. Fuente: `codex/fuentes/zapata-corrida.md`.

Revisa el cálculo (`tools/casos_zapata.js`, tipo 'corrida'), las cantidades del costo (tipo 'costos-diseno',
origen 'corrida'), la planilla y la lámina (`tools/planos_zapata.js`) y las memorias (`tools/memorias_zapata.js`).
Mientras `src/calc/corrida.js` no exista, solo corre la autoprueba.
Unidades: cargas en kN/m y kN·m/m; m, kPa; f'c y fy en MPa; barras y recubrimientos en mm.
Uso: python3 tools/validar_zapata_corrida.py → termina con «N fallas».
"""
import csv
import json
import os
import random
import re
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_zapata as v1  # noqa: E402
import validar_zapata_v2 as v2  # noqa: E402
import validar_zapata_medianera as vm  # noqa: E402

exige, falla, fallas = v1.exige, v1.falla, v1.fallas


def corrida(d):
    B, h, t, L, qadm, PD, PL = d['B'], d['h'], d['t'], d['L'], d['qadm'], d['PD'], d.get('PL', 0)
    MD, ML = d.get('MD', 0), d.get('ML', 0)
    Df, gs, gc = d.get('Df', h), d.get('gammaSuelo', 18), d.get('gammaHormigon', 24)
    muro, tipo = d.get('muro', 'hormigon'), d.get('tipo', 'armada')
    exige(muro in ('hormigon', 'albanileria') and tipo in ('armada', 'simple'), 'opción desconocida')
    for v in (B, h, t, L, qadm, PD, gs, gc):
        exige(v > 0, 'datos positivos')
    fc, fy, rec, db = v2.materiales(d, h)
    fcc = d.get('fcColumna', fc)
    exige(PL >= 0 and Df >= h and t < B and L >= B and fcc > 0, 'geometría o cargas')
    W = gc * B * h + gs * (B - t) * (Df - h)
    P = PD + PL + W
    qmax, qmin, total = v1.presion(P, MD + ML, 0, B, 1)
    r = dict(W=W, Ptotal=P, e=abs(MD + ML) / P, qmax=qmax, qmin=qmin, contactoTotal=total, cumplePresion=qmax <= qadm)
    qu = Pu = 0
    for _, fd, fl in v2.COMBOS:
        p = fd * PD + fl * PL
        qu, Pu = max(qu, v1.presion(p, fd * MD + fl * ML, 0, B, 1)[0]), max(Pu, p)
    a = (B - t) / 2                                                # cortante: desde la cara (C.15.5.2)
    v = a + (t / 4 if muro == 'albanileria' else 0)               # momento: cara, o a media distancia entre eje y borde (C.15.4.2)
    mu = qu * v ** 2 / 2
    r.update(qu=qu, Pu=Pu, vuelo=a, brazo=v, momento=mu)
    if tipo == 'armada':
        dx, dy = h * 1000 - rec - db / 2, h * 1000 - rec - 1.5 * db
        exige(dy > 0, 'la altura no alcanza')
        Vu, fv = qu * max(0.0, a - dx / 1000), 0.75 * v1.vc_una_direccion(fc, 1000, dx)
        f = v2.armado(mu * L, L, dx, h, fc, fy, rec, db)
        s = v2.armado(0, B, dy, h, fc, fy, rec, db)
        util, barra = L * 1000 - 2 * rec, d.get('largoBarra', 12) * 1000
        emp = max(300.0, 1.3 * fy * db / ((2.1 if db <= 20 else 1.7) * v1.raiz(fc)))       # clase B, C.12.15.1
        exige(barra > emp, 'barra comercial corta')
        n = 0 if util <= barra + 1e-9 else v1.techo((util - barra) / (barra - emp))
        r.update(d=dx, cortante=dict(Vu=Vu, phiVc=fv, cumple=Vu <= fv), flexion=f,
                 secundario={k: s[k] for k in ('AsMin', 'As', 'barras', 'separacion')},
                 anclaje=v1.anclaje(f['AsReq'], f['barras'], v * 1000 - rec, db, h, rec, fc, fy),
                 empalme=dict(longitud=emp, cantidad=n, largo=(util + n * emp) / 1000), cumpleAltura=dy >= 150)
    else:
        he = h - 0.05                                              # vaciada contra el suelo, C.22.4.7
        exige(he > 0, 'altura')
        Vu, fv = qu * max(0.0, a - he), 0.60 * 0.11 * v1.raiz(fc) * he * 1000               # C.22-9, a h de la cara (C.22.7.6.2)
        fm = 0.60 * 0.42 * v1.raiz(fc) * he ** 2 / 6 * 1000                                  # C.22-2
        r.update(d=he * 1000, cortante=dict(Vu=Vu, phiVc=fv, cumple=Vu <= fv),
                 flexion=dict(Mu=mu, phiMn=fm, cumple=mu <= fm), cumpleAltura=h >= 0.2 - 1e-9)      # C.22.7.4
    ap = v1.aplastamiento(Pu, t, 1, h, fc, fcc if muro == 'hormigon' else fc, 1)             # A2 = A1: el apoyo no crece a lo largo
    if tipo == 'simple':
        ap['phiPnbZapata'] *= 0.60 / 0.65                          # C.9.3.5
        ap['cumple'] = Pu <= min(ap['phiPnbColumna'] if muro == 'hormigon' else 1e99, ap['phiPnbZapata'])
    if muro == 'albanileria':
        ap['phiPnbColumna'] = None
    ap.pop('AsPasadores')
    r['aplastamiento'] = ap
    r['pasadores'] = None
    if muro == 'hormigon':
        dp = d.get('diametroPasador', 16)
        exige(10 <= dp <= 32, 'pasador')
        rho = 0.0012 if dp <= 16 and fy >= 420 else 0.0015         # C.15.8.2.2 y C.14.3.2
        capas, As = (2 if t > 0.25 + 1e-9 else 1), rho * t * L * 1e6
        util = L * 1000 - 2 * rec - dp
        n = max(v1.techo(As / capas / v1.area(dp)), v1.techo(util / min(3000 * t, 450)) + 1, 2)     # C.14.3.5
        p = v1.pasadores(d, capas * n * v1.area(dp), h * 1000 - rec, db if tipo == 'armada' else 0, fc, fcc, fy)
        r['pasadores'] = dict(p, AsMin=As, capas=capas, separacion=util / (n - 1))
    r['traccionUnion'] = any(abs(fd * MD + fl * ML) > (fd * PD + fl * PL) * t / 6 * (1 + 1e-9) for _, fd, fl in v2.COMBOS)
    r['cumple'] = all([r['cumplePresion'], total, r['cumpleAltura'], r['cortante']['cumple'], r['flexion']['cumple'], ap['cumple'],
                       r['pasadores'] is None or r['pasadores']['cumple'], tipo == 'simple' or r['anclaje']['cumple']])
    return r


def referencia(d):
    try:
        return corrida(d)
    except (v1.Invalido, KeyError, TypeError, ZeroDivisionError):
        return None


BASE = dict(B=1.2, h=0.45, t=0.2, L=15.0, muro='hormigon', tipo='armada', PD=120, PL=40, MD=2, ML=1, qadm=180, Df=1.2, fc=21, fy=420,
            recubrimiento=75, diametro=12, diametroPasador=12, largoBarra=12)


def casos():
    c = []

    def add(i, **k):
        d = dict(BASE, **k)
        c.append(dict(id='cor-' + i, tipo='corrida', datos={q: v for q, v in d.items() if v is not None}))
    add('base')
    add('minimos', Df=None, recubrimiento=None, diametro=None, diametroPasador=None, largoBarra=None, muro=None, tipo=None, MD=None, ML=None)
    for i, k in (('albanileria', dict(muro='albanileria')), ('simple', dict(tipo='simple', h=0.5)),
                 ('simple-alb', dict(tipo='simple', muro='albanileria', h=0.5)), ('simple-baja', dict(tipo='simple', h=0.19)),
                 ('simple-flexion', dict(tipo='simple', h=0.25)), ('presion', dict(qadm=120)), ('despegue', dict(MD=35, ML=10)),
                 ('doscapas', dict(t=0.3)), ('barra16', dict(diametroPasador=16, diametro=16)), ('pasador20', dict(diametroPasador=20)),
                 ('fy280', dict(fy=280)), ('fy500', dict(fy=500)), ('corta', dict(L=6.0)), ('larga', dict(L=40.0)), ('exacta', dict(L=12.15)),
                 ('delgada', dict(h=0.2)), ('cortante', dict(PD=450, PL=250, B=3.0, h=0.35, qadm=350)), ('ancha', dict(B=2.4, PD=250, PL=100)),
                 ('aplasta', dict(PD=900, PL=800, t=0.15, B=4, h=1.2, qadm=600)), ('debil', dict(fcColumna=17)), ('fuerte', dict(fcColumna=35)),
                 ('traccion', dict(MD=9, ML=5)), ('momento-negativo', dict(MD=-2, ML=-1)), ('sinViva', dict(PL=0, ML=0)), ('sinMomento', dict(MD=0, ML=0)),
                 ('mal-muro', dict(t=1.2)), ('mal-largo', dict(L=1.0)), ('mal-df', dict(Df=0.3)), ('mal-tipo', dict(tipo='x')),
                 ('mal-apoyo', dict(muro='x')), ('mal-viva', dict(PL=-1)), ('mal-vuelco', dict(MD=150)), ('mal-fc', dict(fc=14)),
                 ('mal-altura', dict(h=0.08)), ('mal-barra', dict(largoBarra=0.3)), ('mal-carga', dict(PD=0))):
        add(i, **k)
    rnd = random.Random(208)
    for i in range(70):
        PD, q = rnd.choice([60, 120, 200, 320]), rnd.choice([100, 150, 200, 300])
        PL = PD * rnd.choice([0, 0.3, 0.5])
        add('az-%02d' % i, PD=PD, PL=PL, qadm=q, B=max(0.5, round((PD + PL) / q * rnd.choice([1.2, 1.35, 1.6]), 2)),
            h=rnd.choice([0.3, 0.4, 0.5, 0.6]), t=rnd.choice([0.15, 0.2, 0.25, 0.3]), L=rnd.choice([5.0, 9.5, 18.0, 30.0]),
            MD=rnd.choice([0, 0, PD * 0.03]), ML=rnd.choice([0, PL * 0.05]), muro=rnd.choice(['hormigon', 'albanileria']),
            tipo=rnd.choice(['armada', 'armada', 'simple']), diametro=rnd.choice([10, 12, 16]), fc=rnd.choice([17, 21, 25]),
            Df=rnd.choice([0.8, 1.2, 1.6]), diametroPasador=rnd.choice([10, 12, 16]))
    return c


def autoprueba():
    def igual(n, a, b):
        if abs(a - b) > 1e-6 * max(1, abs(b)):
            falla('autoprueba %s: %.6g, esperado %.6g' % (n, a, b))
    r = corrida(BASE)
    # a mano: W = 24·1.2·0.45 + 18·1.0·0.75 = 26.46; P = 186.46; q = 186.46/1.2 ± 6·3/1.44 = 155.38 ± 12.5
    igual('W', r['W'], 26.46)
    igual('qmax', r['qmax'], 186.46 / 1.2 + 12.5)
    igual('qmin', r['qmin'], 186.46 / 1.2 - 12.5)
    # mayoradas: Pu = 1.2·120 + 1.6·40 = 208; Mu = 4; qu = 173.33 + 16.67 = 190; momento = 190·0.5²/2 = 23.75
    igual('qu', r['qu'], 190)
    igual('momento', r['momento'], r['qu'] * 0.125)
    igual('brazo', corrida(dict(BASE, muro='albanileria'))['brazo'], 0.55)


def documentos(tmp, refs, cs):
    import ezdxf
    import validar_planos_zapata as p1
    lista = [dict(c, proyecto='Edificio de prueba') for c in cs if c['id'] in ('cor-base', 'cor-albanileria', 'cor-simple', 'cor-presion')]
    ent, carpeta = os.path.join(tmp, 'planos.json'), os.path.join(tmp, 'planos')
    json.dump(lista, open(ent, 'w'))
    p = vm.node('planos_zapata.js', ent, carpeta)
    if p.returncode:
        return falla('planos_zapata.js: ' + (p.stderr or p.stdout)[-300:])
    for c in lista:
        d, ref, i = c['datos'], refs[c['id']], c['id']
        ruta = os.path.join(carpeta, i + '-aceros.csv')
        por = {f[0]: f for f in list(csv.reader(open(ruta, encoding='utf-8-sig')))[1:] if f} if os.path.exists(ruta) else {}
        esperadas = []
        if d['tipo'] == 'armada':
            esperadas += [('Transversal', d['diametro'], ref['flexion']['barras'],
                           p1.largo_barra(d['B'], d['recubrimiento'], d['diametro'], ref['anclaje']['tipo'], ref['anclaje']['tipo'])),
                          ('Longitudinal', d['diametro'], ref['secundario']['barras'], ref['empalme']['largo'])]
        if ref['pasadores']:
            esperadas.append(p1.fila_pasadores('Pasadores', ref['pasadores']))
        for pos in ('Transversal', 'Longitudinal', 'Pasadores'):
            if pos in por and pos not in [e[0] for e in esperadas]:
                falla('%s: sobra en la planilla «%s»' % (i, pos))
        for pos, db, n, lg in esperadas:
            v = [float(x) for x in por.get(pos, [''])[1:] if re.fullmatch(r'-?\d+(\.\d+)?', x)]
            if not any(abs(x - db) < 1e-6 for x in v) or not any(abs(x - n) < 1e-6 for x in v) or not any(abs(x - lg) < 0.011 for x in v):
                falla('%s: «%s» debe ser %d Ø%g de %.2f m; dice %s' % (i, pos, n, db, lg, por.get(pos)))
        doc = ezdxf.readfile(os.path.join(carpeta, i + '-zapata.dxf'))
        if doc.audit().errors:
            falla(i + ': el DXF tiene errores de auditoría')
        tx = ' | '.join(e.dxf.text if e.dxftype() == 'TEXT' else e.text for e in doc.modelspace() if e.dxftype() in ('TEXT', 'MTEXT')).lower()
        for t in ('PLANTA', 'CORTE A-A', 'VISTA ISOMÉTRICA', 'Cumple' if ref['cumple'] else 'No cumple', '%.2f' % d['B'], '%.2f' % d['h'],
                  '%.2f' % d['L'], 'hormigón simple' if d['tipo'] == 'simple' else 'Ø%d' % d['diametro'],
                  'albañilería' if d['muro'] == 'albanileria' else 'muro'):
            if t.lower() not in tx:
                falla('%s: falta en la lámina «%s»' % (i, t))
    p = vm.node('memorias_zapata.js')
    if p.returncode:
        return falla('memorias_zapata.js: ' + (p.stderr or p.stdout)[-300:])
    ruta = os.path.join(AQUI, 'salida', 'memorias_zapata')
    hay = sorted(x[:-5] for x in os.listdir(ruta) if x.startswith('corrida') and x.endswith('.html'))
    if len(hay) < 4:
        falla('se esperan al menos cuatro memorias corrida-*')
    for i in hay:
        html = open(os.path.join(ruta, i + '.html'), encoding='utf-8').read()
        caso = json.load(open(os.path.join(ruta, i + '.json'), encoding='utf-8'))
        d, ref = caso['entrada'], referencia(caso['entrada'])
        if ref is None:
            falla(i + ': la referencia rechaza los datos')
            continue
        vm.comparar(i, caso['resultado'], ref, vm.al_limite(ref))
        textos = ['C.15.4.2', 'C.9.2.1', 'FRAVA Zapata v'] + (['C.22.7.4', 'C.22-9', 'C.22.10'] if d.get('tipo') == 'simple' else ['C.15.5.2', 'C.12.15.1', 'C.7.12.2'])
        for t in textos + (['C.15.8.2.2', 'C.14.3.2'] if ref['pasadores'] else ['albañilería']):
            if t.lower() not in html.lower():
                falla('%s: falta en la memoria «%s»' % (i, t))
        for v in (ref['qmax'], ref['qu'], ref['momento'], ref['cortante']['phiVc']):
            if not any('%.*f' % (k, v) in html for k in (0, 1, 2)):
                falla('%s: falta en la memoria el valor %.2f' % (i, v))
        for t in (caso['resultado'].get('notas') or ['—sin notas—']) + (caso['resultado'].get('avisos') or []):
            if t not in html:
                falla('%s: falta en la memoria «%s»' % (i, t[:60]))


def main():
    autoprueba()
    cs = casos()
    refs = {c['id']: referencia(c['datos']) for c in cs}
    buenos = [c for c in cs if refs[c['id']]]
    print('%d casos (%d válidos); cumplen %d' % (len(cs), len(buenos), sum(refs[c['id']]['cumple'] for c in buenos)))
    for c in cs:
        if 'cor-az' not in c['id'] and ('mal-' in c['id']) == bool(refs[c['id']]):
            falla(c['id'] + ': la referencia no da lo previsto')
    if os.path.exists(os.path.join(APP, 'src', 'calc', 'corrida.js')):
        costos = [dict(id='costo-' + c['id'], tipo='costos-diseno', datos=dict(origen='corrida', datos=c['datos'])) for c in buenos[:12]]
        with tempfile.TemporaryDirectory() as tmp:
            ent, sal = os.path.join(tmp, 'e.json'), os.path.join(tmp, 's.json')
            json.dump(cs + costos, open(ent, 'w'))
            p = vm.node('casos_zapata.js', ent, sal)
            if p.returncode or not os.path.exists(sal):
                falla('casos_zapata.js: ' + (p.stderr or p.stdout)[-300:])
            else:
                salida = {x['id']: x for x in json.load(open(sal))}
                for c in cs:
                    x, ref = salida.get(c['id'], {}), refs[c['id']]
                    if ref is None:
                        if x.get('ok') or not x.get('errores'):
                            falla(c['id'] + ': la app debe rechazar el caso con un mensaje')
                    elif not x.get('ok'):
                        falla('%s: la app lo rechaza: %s' % (c['id'], x.get('errores')))
                    else:
                        vm.comparar(c['id'], x['resultado'], ref, vm.al_limite(ref))
                for c in costos:
                    x, d = salida.get(c['id'], {}), c['datos']['datos']
                    if not x.get('ok'):
                        falla('%s: %s' % (c['id'], x.get('errores')))
                        continue
                    partidas = {q['clave']: q['cantidad'] for q in x['resultado']['partidas']}
                    for k, v in dict(hormigon=d['B'] * d['L'] * d['h'], encofrado=2 * (d['B'] + d['L']) * d['h'],
                                     excavacion=d['B'] * d['L'] * d.get('Df', d['h'])).items():
                        if not v1.cerca(partidas.get(k), v, 0.001, 0.001):
                            falla('%s.%s = %s, esperado %.4f' % (c['id'], k, partidas.get(k), v))
                documentos(tmp, refs, cs)
    print('%d fallas' % len(fallas))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(main())
