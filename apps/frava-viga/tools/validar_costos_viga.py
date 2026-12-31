#!/usr/bin/env python3
"""Validador independiente (Claude) de la comparación económica de FRAVA Viga (tarea 199). Codex no lo modifica.

El método (FHWA-SA-98-079) se comprueba con la referencia de Pavimento. Aquí se añaden las cantidades por viga,
el cumplimiento que se transfiere y la comparación de las condiciones de diseño.
Uso: python3 tools/validar_costos_viga.py   → termina con «N fallas».
"""
import importlib.util
import json
import math
import os
import subprocess
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ruta = os.path.join(RAIZ, '..', 'frava-pavimento', 'tools', 'validar_costos.py')
spec = importlib.util.spec_from_file_location('costos_pavimento', ruta)
ref = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ref)
falla, fallas = ref.falla, ref.fallas


def correr(casos):
    with tempfile.TemporaryDirectory() as t:
        e, s = os.path.join(t, 'e.json'), os.path.join(t, 's.json')
        json.dump(casos, open(e, 'w'))
        subprocess.run(['node', 'tools/casos_viga.js', e, s], cwd=RAIZ, check=True)
        return json.load(open(s))


def nodo(js):
    return json.loads(subprocess.run(['node', '-e', js], cwd=RAIZ, check=True, capture_output=True, text=True).stdout)


ALT = dict(L=12, apoyo='simple', wD=18, wL=12, pesoUnitario=24, fy=420, recubrimiento=40, estribo=10, separacionCapas=25, diametros=[20, 25, 32],
           pasoAltura=50, alturaMaxima=1500, fraccionSostenida=.3, xi=2, limiteViva=360, limiteTotal=240, hormigones=[15, 21, 35], anchos=[300, 400],
           conLosa=False, hf=120, alaLibre=3000)
RECT = dict(L=6, b=300, h=500, fc=25, fy=420, recubrimiento=40, estribo=10, diametro=16, Mu=150, barras='', Vu=180, fyt=420, ramas=2)
TE = dict(forma='T', bw=300, b=300, bf=600, h=600, hf=100, L=8, alaLibre=2700, fc=21, fy=420, recubrimiento=40, estribo=10, separacionCapas=25,
          diametro=25, Mu=400, n1='', n2='', Vu=180, fyt=420, ramas=2)
CASOS = [  # (caso, desde, datos, fila, cumple)
    ('fila 300 H-21', 'alternativas', ALT, 2, True), ('fila 400 H-35', 'alternativas', ALT, 5, True),
    ('fila corta', 'alternativas', {**ALT, 'L': 6, 'wD': 25}, 4, True), ('fila con piel', 'alternativas', {**ALT, 'L': 15, 'wD': 30, 'wL': 20}, 3, True),
    ('fila en voladizo', 'alternativas', {**ALT, 'L': 3, 'apoyo': 'voladizo'}, 3, True), ('fila T', 'alternativas', {**ALT, 'conLosa': True}, 6, True),
    ('plano inicial', 'plano', RECT, None, True), ('plano con barras', 'plano', {**RECT, 'barras': 5, 'h': 600}, None, True),
    ('plano sin resistencia', 'plano', {**RECT, 'barras': 2, 'Mu': 250}, None, False), ('plano con cortante excesivo', 'plano', {**RECT, 'Vu': 700}, None, False),
    ('plano T', 'plano', TE, None, True), ('plano L', 'plano', {**TE, 'forma': 'L'}, None, True),
    ('plano T aislada', 'plano', {**TE, 'forma': 'aislada', 'hf': 150}, None, True), ('plano de dos capas', 'plano', {**TE, 'forma': 'rectangular', 'h': 700, 'n1': 4, 'n2': 2}, None, True),
]


def planillas():
    """Repite los pasos del plano con los motores de la app y devuelve la planilla que recibe el usuario."""
    js = f"""const {{calcular,calcularSeccion,compararSecciones}}=require('./src/ui/datos'),A=require('./src/draw/acerosViga');
      const plano=(d,sec)=>{{
        const f=sec??(d.forma?calcularSeccion('flexionT',d):calcular('flexion',(({{L,Vu,fyt,ramas,...x}})=>x)(d)));
        const {{b,h,fc,fy,recubrimiento,estribo,diametro,Vu,fyt,ramas}}=d;
        let c=null,csv=null;
        try {{ c=calcular('cortante',d.forma||sec?A.cortanteAlma(f,d):{{b,h,fc,fy,recubrimiento,estribo,diametro,Vu,fyt,ramas}}); csv=A.acerosVigaCsv(A.armadoViga(d.L,f,c)); }} catch {{}}
        return {{cumple:!!(f.resultado?.cumple&&c?.resultado?.cumple),bf:f.resultado?.bf??null,csv}}; }};
      console.log(JSON.stringify({json.dumps([(t, d, i) for _, t, d, i, _ in CASOS])}.map(([desde,d,i])=>{{
        if (desde==='plano') return plano(d);
        const {{entrada,resultado}}=compararSecciones(d),z=resultado.filas[i],s=entrada.secciones[z.seccion];
        const f=calcular('flexionT',{{...s,h:z.h,L:entrada.L,fc:z.fc,fy:entrada.fy,recubrimiento:entrada.recubrimiento,estribo:entrada.estribo,separacionCapas:entrada.separacionCapas,diametro:z.diametro,Mu:z.Mu,barras:z.barras}});
        return {{...plano({{L:entrada.L,Vu:z.Vu,fyt:entrada.fy,ramas:2}},f),fila:z,sec:s}}; }})))"""
    return nodo(js)


def suma_barras(csv):
    filas = [f.split(',') for f in csv.strip().split('\n')[1:-1]]
    return sum(int(n) * float(lg) * math.pi * (float(db) / 1000) ** 2 / 4 * 7850 for _, db, n, lg, _ in filas)


def medidas(desde, d, m):
    if desde == 'alternativas':
        return m['sec']['forma'], m['fila']['bw'], m['fila']['h'], m['sec'].get('hf', 0), 0, m['fila']['fc']
    forma = d.get('forma', 'rectangular')
    return forma, d['b'] if forma == 'rectangular' else d['bw'], d['h'], d.get('hf', 0), d.get('bf', 0), d['fc']


def esperado(desde, d, m):
    forma, bw, h, hf, bf, _ = (x / 1000 if isinstance(x, (int, float)) else x for x in medidas(desde, d, m))
    area = bw * h + ((bf - bw) * hf if forma == 'aislada' else 0)
    lado = {'rectangular': bw + 2 * h, 'T': bw + 2 * (h - hf), 'L': bw + 2 * h - hf, 'aislada': bf + 2 * h}[forma]
    kg = float(m['csv'].strip().split(',')[-1]) if m['csv'] else None
    return [(area * d['L'], 'm³'), (kg, 'kg'), (lado * d['L'], 'm²')]


def transferencia():
    llevados = correr([{'id': c, 'tipo': 'costos-diseno', 'datos': {'desde': t, 'datos': d, 'fila': i}} for c, t, d, i, _ in CASOS])
    vistos = {}
    for (cid, desde, d, i, cumple), m, s in zip(CASOS, planillas(), llevados):
        r = s.get('resultado')
        if (cumple is not None and m['cumple'] is not cumple) or (desde == 'alternativas' and m['fila']['estado'] != 'cumple'):
            falla(f'{cid}: el caso de prueba ya no sirve')
            continue
        if not s['ok'] or not r:
            falla(f'{cid}: no se pudo transferir: {s["errores"]}')
            continue
        forma, bw, h, _, _, fc = medidas(desde, d, m)
        letra = {'rectangular': '', 'T': 'T ', 'L': 'L ', 'aislada': 'T aislada '}[forma]
        nombre = f'f′c {fc:g} MPa · {letra}{bw:g} × {h:g}'
        if r.get('cumple') is not m['cumple'] or not str(r.get('origen')).startswith(desde + '-') or r.get('nombre') != nombre:
            falla(f'{cid}: «{r.get("nombre")}», {r.get("origen")}, cumple = {r.get("cumple")}; se esperaba «{nombre}», {desde}-…, {m["cumple"]}')
        if vistos.setdefault(r.get('origen'), (forma, bw, h, fc)) != (forma, bw, h, fc):
            falla(f'{cid}: el origen {r.get("origen")} ya es de otra sección')
        quiere, ps = esperado(desde, d, m), r.get('partidas') or []
        if [p.get('unidad') for p in ps] != [u for _, u in quiere]:
            falla(f'{cid}: partidas en {[p.get("unidad") for p in ps]}, se esperaban {[u for _, u in quiere]}')
            continue
        for p, (v, u) in zip(ps, quiere):
            c = p.get('cantidad')
            if v is None:
                if c not in (None, ''):
                    falla(f'{cid}: {p.get("concepto")} no se puede calcular y trae {c}')
            elif not ref.cerca(c, v, ab=0.051 if u == 'kg' else 1e-6):
                falla(f'{cid}: {p.get("concepto")} = {c} {u}, se esperaba {v}')
            if p.get('precio') not in (None, ''):
                falla(f'{cid}: {p.get("concepto")} trae un precio que nadie escribió: {p.get("precio")}')
        if m['csv'] and abs(quiere[1][0] - suma_barras(m['csv'])) > 0.006 * quiere[1][0]:
            falla(f'{cid}: la planilla dice {quiere[1][0]} kg y sus barras suman {suma_barras(m["csv"]):.1f}')
        k = r.get('condiciones') or {}
        cond = {'L': d['L'], **({'apoyos': 2 if d['apoyo'] == 'simple' else 1, 'wD': d['wD'], 'wL': d['wL']} if desde == 'alternativas'
                                else {'Mu': d['Mu'], 'Vu': d['Vu']})}
        for a, v in cond.items():
            if not ref.cerca(k.get(a), v, ab=1e-9):
                falla(f'{cid}: condiciones.{a} = {k.get(a)}, se esperaba {v}')
        if set(k) - set(cond):
            falla(f'{cid}: condiciones de más: {set(k) - set(cond)}')
    if correr([{'id': 'x', 'tipo': 'costos-diseno', 'datos': {'desde': 'alternativas', 'datos': ALT, 'fila': 0}}])[0]['ok']:
        falla('una fila de H-15, que no es admisible, no se debe transferir')


def motor():
    base = {'L': 12, 'apoyos': 2, 'wD': 18, 'wL': 12}
    alt = lambda n, inv, **c: {'nombre': n, 'cumple': True, 'inversion': inv, 'condiciones': {**base, **c}}  # noqa: E731
    caso = lambda *a: {**ref.BASE, 'periodo': 20, 'alternativas': list(a)}  # noqa: E731
    pruebas = {'cargas distintas': (caso(alt('A', 900), alt('B', 700, wL=20), alt('C', 800, L=10)), ('Luz L', 'Carga viva wL', '«C»')),
               'apoyos distintos': (caso(alt('A', 900), alt('B', 700, apoyos=1)), ('Apoyos',)),
               'iguales': (caso(alt('A', 900), alt('B', 700)), ()), 'fhwa': (ref.FHWA, ())}
    for (n, (d, textos)), s in zip(pruebas.items(), correr([{'id': n, 'tipo': 'costos', 'datos': d} for n, (d, _) in pruebas.items()])):
        if not s['ok']:
            falla(f'{n}: rechazado: {s["errores"]}')
            continue
        ref.comparar(n, d, s['resultado'])
        avisos = [x for x in s['resultado']['avisos'] if 'condiciones de diseño' in x.lower()]
        if bool(avisos) != bool(textos) or any(t not in ' '.join(avisos) for t in textos):
            falla(f'{n}: avisos de condiciones: {avisos}')
        if any('35 años' in x or 'rehabilitación' in x for x in s['resultado']['avisos']):
            falla(f'{n}: los avisos de pavimentos no valen aquí')


def memorias():
    subprocess.run(['node', 'tools/memorias_viga.js'], cwd=RAIZ, check=True)
    for cid in ('costos-fhwa', 'costos-disenos'):
        h, j = (os.path.join(RAIZ, 'tools', 'salida', 'memorias_viga', cid + x) for x in ('.html', '.json'))
        if not os.path.exists(h) or not os.path.exists(j):
            falla(f'{cid}: falta la memoria o su .json')
            continue
        doc, datos = open(h, encoding='utf-8').read(), json.load(open(j, encoding='utf-8'))
        d, r = datos['entrada'], datos['resultado']
        ref.comparar(cid, d, r)
        plano = ref.texto(doc)
        if cid == 'costos-disenos' and sorted({str(a.get('origen')).split('-')[0] for a in d['alternativas']}) != ['alternativas', 'plano']:
            falla(f'{cid}: debe comparar filas de Alternativas y un plano')
        for t in ('FHWA-SA-98-079', 'menor costo total en valor presente', f'Se elige «{d["alternativas"][r["elegida"]]["nombre"]}»', 'FRAVA Viga'):
            if t not in plano:
                falla(f'{cid}: falta «{t}»')
        for t in ('Pavimento', 'pavimento', 'Espesor (cm)', 'compactación', 'metro de muro', 'FRAVA Muro', 'pilotes'):
            if t in plano.replace('Life-Cycle Cost Analysis in Pavement Design', ''):
                falla(f'{cid}: «{t}» es de otra app')
        for t in ('estribos de dos ramas', 'no verifica la flecha', 'ni apuntalamiento') if cid == 'costos-disenos' else ():
            if t not in plano:
                falla(f'{cid}: falta el aviso «{t}»')
        if cid == 'costos-disenos' and 'por viga' not in plano:
            falla(f'{cid}: debe decir que las cantidades son por viga')


if __name__ == '__main__':
    transferencia()
    motor()
    memorias()
    print(f'{len(fallas)} fallas')
    raise SystemExit(1 if fallas else 0)
