#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Viga versión 2 (tarea 112).

`node tools/memorias_viga.js` debe escribir además, en tools/salida/memorias_viga/, un <id>.html y un <id>.json
({tipo, entrada, resultado}) por cada caso de CASOS. Cada caso se recalcula con validar_viga_v2.py.
Uso: python3 tools/validar_memorias_viga_v2.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_viga')
sys.path.insert(0, AQUI)
import validar_viga_v2 as v2  # noqa: E402
import validar_memorias_viga as m1  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'viga-t': ('flexionT', lambda e, r: e['forma'] == 'T' and 'barras' not in e and r['cumple'] and r['enAla']),
    'viga-dos-capas': ('flexionT', lambda e, r: r['barras'] and r['barras'][1] > 0 and r['cumple']),
    'viga-t-flecha': ('flechaT', lambda e, r: e['forma'] == 'T' and r['cumple']),
    'viga-voladizo-flecha': ('flechaT', lambda e, r: e.get('apoyo') == 'voladizo'),
    'viga-alternativas': ('alternativas', lambda e, r: e['L'] >= 12 and len(r['filas']) >= 12 and
                          {'cumple', 'no admisible'} <= {f['estado'] for f in r['filas']}),
}

FILAS = {
    'flexionT': [
        ('Ancho efectivo bf', lambda r: r['bf'], 0),
        ('Canto útil d', lambda r: r['d'], 1),
        ('Máximo de barras por capa', lambda r: r['nMaxCapa'], 0),
        ('Acero mínimo As,mín', lambda r: r['AsMin'], 0),
        ('Acero requerido As', lambda r: r['AsReq'], 0),
        ('Barras en la capa inferior', lambda r: r['barras'][0], 0),
        ('Barras en la segunda capa', lambda r: r['barras'][1], 0),
        ('Acero provisto', lambda r: r['AsProvisto'], 0),
        ('Profundidad del bloque a', lambda r: r['a'], 1),
        ('Deformación del acero εt', lambda r: r['et'], 4),
        ('Factor de reducción φ', lambda r: r['phi'], 3),
        ('Momento resistente de diseño φMn', lambda r: r['phiMn'], 1),
        ('Separación entre barras', lambda r: r['separacion'], 'cm'),
        ('Separación máxima por fisuración', lambda r: r['sMaxFisuracion'], 'cm'),
    ],
    'flechaT': [
        ('Canto útil d', lambda r: r['d'], 1),
        ('Módulo de elasticidad Ec', lambda r: r['Ec'], 0),
        ('Distancia a la fibra traccionada yt', lambda r: r['yt'], 1),
        ('Momento de fisuración Mcr', lambda r: r['Mcr'], 2),
        ('Inercia bruta Ig', lambda r: r['Ig'] / 1e6, 1),
        ('Inercia agrietada Icr', lambda r: r['Icr'] / 1e6, 1),
        ('Inercia efectiva con D + L', lambda r: r['IeDL'] / 1e6, 1),
        ('Flecha inmediata por carga viva', lambda r: r['flechaViva'], 2),
        ('Factor de flecha diferida λΔ', lambda r: r['lambda_'], 3),
        ('Flecha diferida', lambda r: r['flechaDiferida'], 2),
        ('Flecha diferida más la de carga viva', lambda r: r['flechaTotal'], 2),
        ('Límite para la flecha por carga viva', lambda r: r['limiteViva'], 2),
        ('Límite para la flecha total', lambda r: r['limiteTotal'], 2),
        ('Altura mínima sin calcular flechas', lambda r: r['hMinimo'], 0),
    ],
}
CITAS = {'flexionT': ('ACI 318-08', 'NSR-10', 'C.8.12', 'C.10.2', 'C.10.5', 'C.10.6', 'C.7.6'),
         'flechaT': ('ACI 318-08', 'NSR-10', 'C.9.5', 'Branson'),
         'alternativas': ('ACI 318-08', 'NSR-10', 'C.1.1.1', 'C.9.5', 'C.9.2', 'C.11')}
ESTADO = {'cumple': 'Cumple', 'no admisible': 'No admisible', 'sin solución': 'Sin solución'}
# Columnas de la tabla de alternativas, en este orden.
COLUMNAS = ('Hormigón', 'Sección', 'bw', 'h', 'Armadura', 'Mu', 'φMn', 'Flecha total', 'Hormigón por metro',
            'Acero por metro', 'Estado')
falla = m1.falla


def armadura(f):
    n1, n2 = f['barras']
    return ('%d ϕ %d' % (n1, f['diametro'])) if n2 == 0 else ('%d + %d ϕ %d' % (n1, n2, f['diametro']))


def num(cid, etq, v, esperado, dec):
    m1.revisar_valor(cid, {etq: v}, etq, esperado, dec)


def revisar_alternativas(cid, doc, ref):
    filas = []
    for fila in re.findall(r'<tr[^>]*>(.*?)</tr>', doc, re.S):
        celdas = [m1.texto(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', fila, re.S)]
        if len(celdas) == len(COLUMNAS) and any(celdas[-1].startswith(e) for e in ESTADO.values()):
            filas.append(celdas)
    encabezados = [m1.texto(c) for c in re.findall(r'<th[^>]*>(.*?)</th>', doc, re.S)]
    pos = 0
    for col in COLUMNAS:
        sig = next((k for k in range(pos, len(encabezados)) if encabezados[k].startswith(col)), None)
        if sig is None:
            falla(f'{cid}: falta la columna «{col}» (o está fuera de orden) en la tabla de alternativas')
            break
        pos = sig + 1
    if len(filas) != len(ref['filas']):
        falla(f'{cid}: la tabla de alternativas tiene {len(filas)} filas y se esperaban {len(ref["filas"])}')
        return
    for k, (c, r) in enumerate(zip(filas, ref['filas'])):
        e = f'{cid} fila {k + 1}'
        if c[0] != r['hormigon']:
            falla(f'{e}: hormigón «{c[0]}», se esperaba «{r["hormigon"]}»')
        if not c[1].startswith(str(r['seccion'] + 1)):
            falla(f'{e}: la celda Sección debe empezar con el número de sección {r["seccion"] + 1}')
        if not c[-1].startswith(ESTADO[r['estado']]):
            falla(f'{e}: estado «{c[-1]}», se esperaba «{ESTADO[r["estado"]]}»')
        if r['estado'] != 'cumple':
            if any(x not in ('—', '-') for x in c[3:10]):
                falla(f'{e}: sin solución, las celdas de h a acero deben ser «—»')
            continue
        num(e, 'bw', c[2], r['bw'], 0)
        num(e, 'h', c[3], r['h'], 0)
        if c[4] != armadura(r):
            falla(f'{e}: armadura «{c[4]}», se esperaba «{armadura(r)}»')
        num(e, 'Mu', c[5], r['Mu'], 1)
        num(e, 'φMn', c[6], r['phiMn'], 1)
        num(e, 'Flecha total', c[7], r['flechaTotal'], 2)
        num(e, 'Hormigón por metro', c[8], r['volumen'], 3)
        num(e, 'Acero por metro', c[9], r['acero'], 1)


def main():
    subprocess.run(['node', 'tools/memorias_viga.js'], cwd=RAIZ, check=True)
    for cid, (tipo_esperado, condicion) in CASOS.items():
        ruta_h, ruta_j = os.path.join(SALIDA, cid + '.html'), os.path.join(SALIDA, cid + '.json')
        if not (os.path.exists(ruta_h) and os.path.exists(ruta_j)):
            falla(f'{cid}: falta {cid}.html o {cid}.json')
            continue
        doc = open(ruta_h, encoding='utf-8').read()
        datos = json.load(open(ruta_j, encoding='utf-8'))
        tipo, entrada, res = datos['tipo'], datos['entrada'], datos['resultado']
        if tipo != tipo_esperado:
            falla(f'{cid}: tipo {tipo}, se esperaba {tipo_esperado}')
            continue
        ref = v2.referencia({'tipo': tipo, 'datos': entrada})
        if ref is None:
            falla(f'{cid}: la entrada del caso no es válida')
            continue
        if not condicion(entrada, ref):
            falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
        if tipo == 'alternativas':
            revisar_alternativas(cid, doc, ref)
            if 'no admisible como hormigón estructural' not in doc:
                falla(f'{cid}: debe decir que f\'c < 17 MPa es «no admisible como hormigón estructural»')
        else:
            filas = m1.filas_tabla(doc)
            for etiqueta, campo, dec in FILAS[tipo]:
                m1.revisar_valor(cid, filas, etiqueta, campo(ref), dec)
            if tipo == 'flexionT':
                bloque = filas.get('Bloque de compresión', '')
                esperado = 'En el ala' if ref['enAla'] else 'Entra en el alma'
                if not bloque.startswith(esperado):
                    falla(f'{cid}: «Bloque de compresión» = «{bloque}», se esperaba «{esperado}»')
            veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
            bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
            if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque):
                falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')

        titulos = [m1.texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in m1.PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Viga v' not in doc or 'FV-' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «FRAVA Viga v…» o el código FV-…')
        for cita in CITAS[tipo]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')
        if not res.get('notas'):
            falla(f'{cid}: el resultado debe traer notas')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(m1.fallas)} fallas')
    sys.exit(1 if m1.fallas else 0)


if __name__ == '__main__':
    main()
