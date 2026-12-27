"""Validador independiente del diseño Marshall (tarea 171). Lo mantiene Claude; Codex no lo modifica.
Fuente: codex/fuentes/mezclas-asfalticas-marshall.md. Se corre desde apps/frava-mezclas."""
from pathlib import Path
import json, math, random, subprocess, sys

FACTORES = [(406, 1.47), (421, 1.39), (432, 1.32), (444, 1.25), (457, 1.19), (471, 1.14), (483, 1.09), (496, 1.04), (509, 1.00),
            (523, .96), (536, .93), (547, .89), (560, .86), (574, .83), (586, .81), (599, .78), (611, .76)]
VMA = {1.18: 22.5, 2.36: 20, 4.75: 17, 9.5: 15, 12.5: 14, 19: 13, 25: 12, 37.5: 11, 50: 10.5, 63: 10}
MS2 = {'liviano': (35, 3336, 8, 18, 70, 80), 'medio': (50, 5338, 8, 16, 65, 78), 'pesado': (75, 8006, 8, 14, 65, 75)}
GRAD = {19: 100, 12.5: 87.5, 9.5: 79, 4.75: 57, 2.36: 41, 2.0: 37, 0.425: 19.5, 0.18: 12.5, 0.075: 6}
CRUDO = {3.5: [(1240.6, 726.4, 1246.3, 2440, 8), (1238.7, 723.3, 1242.6, 2420, 7), (1240.1, 724.1, 1245.9, 2510, 7)],
         4.0: [(1244.3, 727.2, 1246.6, 2180, 9), (1244.6, 727.0, 1247.6, 2260, 9), (1242.6, 727.9, 1244.0, 2310, 8)],
         4.5: [(1249.3, 735.8, 1250.2, 2420, 9), (1250.8, 728.1, 1251.6, 2410, 9), (1251.6, 735.3, 1253.1, 2340, 9)],
         5.0: [(1256.7, 739.8, 1257.6, 2290, 9), (1258.7, 742.7, 1259.3, 2190, 8), (1258.4, 737.5, 1259.1, 2240, 9)],
         5.5: [(1263.8, 742.6, 1264.3, 2210, 9), (1258.8, 741.4, 1259.4, 2300, 10), (1259.0, 742.5, 1259.5, 2210, 9)]}


if not (Path(__file__).resolve().parents[1] / 'src/calc/asfalto.js').exists():
    print('sin comprobar: el módulo asfalto todavía no está integrado')
    sys.exit(0)

def ejemplo(escala=1.0, transito='pesado', gb=1.03, gse=2.717, gsb=2.674, des=0.0):
    return {'criterio': 'ms2', 'transito': transito, 'gb': gb, 'gse': gse,
            'aridos': [{'nombre': 'Combinado', 'proporcion': 100, 'gsb': gsb, 'pasa': GRAD}],
            'briquetas': [{'pb': p + des, 'aire': a, 'agua': w, 'sss': s, 'estabilidad': e * 4.4482216 / 1000 * escala, 'flujo': f * .254}
                          for p, bs in CRUDO.items() for a, w, s, e, f in bs]}


def interp(x, xs, ys):
    for (a, b), (c, d) in zip(zip(xs, xs[1:]), zip(ys, ys[1:])):
        if a <= x <= b:
            return c + (d - c) * (x - a) / (b - a)


def calcular(d):
    gsb = sum(a['proporcion'] for a in d['aridos']) / sum(a['proporcion'] / a['gsb'] for a in d['aridos'])
    gb = d['gb']
    if 'rice' in d:
        gse = (100 - d['rice']['pb']) / (100 / d['rice']['gmm'] - d['rice']['pb'] / gb)
    else:
        gse = d['gse']
    pba = 100 * (gse - gsb) / (gsb * gse) * gb
    grupos = {}
    for b in d['briquetas']:
        v = b['sss'] - b['agua']
        grupos.setdefault(b['pb'], []).append((b['aire'] / v, b['estabilidad'] * [k for a, k in FACTORES if a <= round(v)][-1], b['flujo']))
    filas = []
    for pb, bs in sorted(grupos.items()):
        g, e, f = (sum(x[i] for x in bs) / len(bs) for i in range(3))
        gmm = 100 / ((100 - pb) / gse + pb / gb)
        va, vma = 100 * (gmm - g) / gmm, 100 - g * (100 - pb) / gsb
        filas.append(dict(pb=pb, gmb=g, gmm=gmm, va=va, vma=vma, vfa=100 * (vma - va) / vma, vbe=vma - va,
                          pbe=pb - pba * (100 - pb) / 100, estabilidad=e, flujo=f))
    r = dict(gsb=gsb, gse=gse, pba=pba, filas=filas)
    for a, b in zip(filas, filas[1:]):
        if (a['va'] - 4) * (b['va'] - 4) <= 0:
            pb = a['pb'] + (b['pb'] - a['pb']) * (a['va'] - 4) / (a['va'] - b['va'])
            r['pb4'] = pb
            r['en4'] = {k: a[k] + (b[k] - a[k]) * (pb - a['pb']) / (b['pb'] - a['pb']) for k in ('gmb', 'vma', 'vfa', 'estabilidad', 'flujo')}
            break
    return r


def correr(casos):
    js = "const {calcularAsfalto:c}=require('./src/calc/asfalto');let t='';process.stdin.on('data',d=>t+=d).on('end',()=>process.stdout.write(JSON.stringify(JSON.parse(t).map(c))))"
    s = subprocess.run(['node', '-e', js], input=json.dumps(casos), capture_output=True, text=True)
    if s.returncode:
        sys.exit('FALLA al calcular\n' + s.stderr[-2000:])
    return json.loads(s.stdout)


fallas = []


def comparar(nombre, a, b, tol=1e-6):
    if not isinstance(a, (int, float)) or abs(a - b) > tol * max(1, abs(b)):
        fallas.append(f'{nombre}: app {a}, validador {b}')


random.seed(171)
casos = [ejemplo(), ejemplo(transito='medio'), ejemplo(transito='liviano'), ejemplo(escala=.7)]
rice = ejemplo(); del rice['gse']; rice['rice'] = {'pb': 5.0, 'gmm': 2.511}; casos.append(rice)
dos = ejemplo(); dos['aridos'] = [{'nombre': 'Grava', 'proporcion': 50, 'gsb': 2.690, 'pasa': GRAD}, {'nombre': 'Arena', 'proporcion': 50, 'gsb': 2.660, 'pasa': GRAD}]; casos.append(dos)
for _ in range(30):
    casos.append(ejemplo(random.uniform(.8, 1.4), random.choice(list(MS2)), random.uniform(1.01, 1.04), random.uniform(2.70, 2.73), random.uniform(2.64, 2.69), random.uniform(-.2, .2)))
con_diseno = 0
for i, (d, s) in enumerate(zip(casos, correr(casos))):
    if not s['ok']:
        fallas.append(f'caso {i}: {s["errores"]}'); continue
    r, e = s['resultado'], calcular(d)
    for k in ('gsb', 'gse', 'pba'):
        comparar(f'caso {i} {k}', r[k], e[k])
    for fa, fe in zip(r['contenidos'], e['filas']):
        for k in fe:
            comparar(f'caso {i} Pb {fe["pb"]} {k}', fa[k], fe[k])
    if len(r['contenidos']) != len(e['filas']):
        fallas.append(f'caso {i}: contenidos')
    if 'pb4' not in e:
        if r.get('pb4') is not None:
            fallas.append(f'caso {i}: hay Pb para Va = 4 % sin ensayos que lo encierren')
        continue
    comparar(f'caso {i} pb4', r['pb4'], e['pb4'])
    golpes, est, f1, f2, v1, v2 = MS2[d['transito']]
    p = e['en4']
    cumple4 = p['estabilidad'] * 1000 >= est and f1 * .254 <= p['flujo'] <= f2 * .254 and v1 <= p['vfa'] <= v2 and p['vma'] >= VMA[19]
    if cumple4:
        con_diseno += 1
        comparar(f'caso {i} contenido de diseño', r['diseno']['pb'], e['pb4'])
        for k in p:
            comparar(f'caso {i} diseño {k}', r['diseno'][k], p[k])
        if not r['cumple']:
            fallas.append(f'caso {i}: cumple todo y la app dice que no')
    elif r['cumple'] and abs(r['diseno']['pb'] - e['pb4']) < 1e-9:
        fallas.append(f'caso {i}: en Va = 4 % no cumple y la app lo da por bueno')
    if r['cumple']:  # el contenido elegido, sea cual sea, cumple los límites
        q, xs = r['diseno'], [f['pb'] for f in e['filas']]
        for k in ('va', 'vma', 'vfa', 'estabilidad', 'flujo'):
            comparar(f'caso {i} {k} en el diseño', q[k], interp(q['pb'], xs, [f[k] for f in e['filas']]))
        if not (3 - 1e-9 <= q['va'] <= 5 + 1e-9 and q['estabilidad'] * 1000 >= est - 1e-6 and f1 * .254 - 1e-9 <= q['flujo'] <= f2 * .254 + 1e-9
                and v1 - 1e-9 <= q['vfa'] <= v2 + 1e-9):
            fallas.append(f'caso {i}: el contenido elegido no cumple')
    if r['golpes'] != golpes:
        fallas.append(f'caso {i}: golpes')
if con_diseno < 5:
    fallas.append('muy pocos casos con diseño en Va = 4 %')

base = correr([ejemplo()])[0]['resultado']
for k, v in dict(pb4=4.77, pba=.61, tmn=19).items():
    comparar('ejemplo ' + k, base[k], v, .005)
comparar('contenido inicial', base['inicial']['pb'], 5.42, .002)

# TMN: el tamiz superior al primero con retenido ACUMULADO mayor que 10 % (AASHTO M 323: la banda de 12.5 mm
# exige 90-100 % que pasa en 12.5 mm y menos de 90 % en 9.5 mm).
d = ejemplo()
for a in d['aridos']:
    a['pasa'] = {t: {19: 100, 12.5: 94, 9.5: 87}.get(float(t), v) for t, v in a['pasa'].items()}
comparar('TMN con retenido acumulado', correr([d])[0]['resultado']['tmn'], 12.5, 1e-9)

malos = []
for cambio in ('gse', 'negativo', 'pocos', 'volumen', 'proporcion', 'pasa'):
    d = ejemplo(); malos.append(d)
    if cambio == 'gse': d['gse'] = 2.60
    if cambio == 'negativo': d['briquetas'][0]['agua'] = 1300
    if cambio == 'pocos': d['briquetas'] = d['briquetas'][:6]
    if cambio == 'volumen': d['briquetas'][0]['agua'] = 500
    if cambio == 'proporcion': d['aridos'][0]['proporcion'] = 90
    if cambio == 'pasa': d['aridos'][0]['pasa'] = {**GRAD, 4.75: 95}
for n, s in zip(('Gse < Gsb', 'peso sumergido mayor', 'dos contenidos', 'volumen fuera de tabla', 'proporciones que no suman 100', 'granulometría que no baja'), correr(malos)):
    if s['ok'] or not s['errores']:
        fallas.append(n + ': debe rechazarse con un mensaje')
print(*fallas[:40], sep='\n')
print(f'{len(casos)} casos, {con_diseno} con diseño en Va = 4 %')
print(len(fallas), 'fallas')
sys.exit(bool(fallas))
