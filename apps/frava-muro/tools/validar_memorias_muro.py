#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Muro (tarea 097).

Corre `node tools/memorias_muro.js`, que escribe en tools/salida/memorias_muro/ un <id>.html y un <id>.json
({tipo, entrada, resultado}) por caso. Recalcula cada caso con validar_muro.py y compara los números impresos.
Uso: python3 tools/validar_memorias_muro.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_muro')
sys.path.insert(0, AQUI)
import validar_muro as vm  # noqa: E402

CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'voladizo-sismo': ('voladizo', lambda e, r: e.get('kh', 0) > 0 and e.get('q', 0) > 0 and r['cumple'] is True),
    'gravedad-ciclopeo': ('gravedad', lambda e, r: e.get('kh', 0) == 0),
    'gavion-man4': ('gavion', lambda e, r: len(e['hiladas']) == 4 and e.get('alfa', 6) == 6 and r['cumple'] is True),
    'gavion-sismo': ('gavion', lambda e, r: e.get('kh', 0) > 0 and len(e['hiladas']) >= 3),
    'talud-estatico': ('talud', lambda e, r: e.get('kh', 0) == 0),
    'talud-sismo': ('talud', lambda e, r: e.get('kh', 0) > 0 and e.get('ru', 0) > 0),
}

MURO = [  # (etiqueta exacta, función sobre la referencia, decimales)
    ('Coeficiente de empuje activo Ka', lambda r: r['Ka'], 3),
    ('Empuje activo Ea', lambda r: r['Ea'], 2),
    ('Factor de seguridad al vuelco', lambda r: r['estatico']['FSv'], 2),
    ('Factor de seguridad al deslizamiento', lambda r: r['estatico']['FSd'], 2),
    ('Excentricidad e', lambda r: r['estatico']['e'], 3),
    ('Presión máxima en la base', lambda r: r['estatico']['sigmaMax'], 1),
    ('Presión mínima en la base', lambda r: r['estatico']['sigmaMin'], 1),
]
SISMO = [
    ('Coeficiente de empuje sísmico KAE', lambda r: r['KAE'], 3),
    ('Incremento sísmico del empuje', lambda r: r['dEae'], 2),
    ('Factor de seguridad al vuelco con sismo', lambda r: r['sismo']['FSv'], 2),
    ('Factor de seguridad al deslizamiento con sismo', lambda r: r['sismo']['FSd'], 2),
    ('Excentricidad con sismo', lambda r: r['sismo']['e'], 3),
    ('Presión máxima en la base con sismo', lambda r: r['sismo']['sigmaMax'], 1),
]
CITAS = {'voladizo': ('MI-DER', 'COR-024'), 'gravedad': ('MAN-4',), 'gavion': ('MAN-4',), 'talud': ('GEO5-Y', 'Bishop')}
FRASES = {
    'voladizo': ('estudio geotécnico', 'empuje pasivo', 'criterio de proyecto'),
    'gravedad': ('estudio geotécnico', 'empuje pasivo', 'criterio de proyecto'),
    'gavion': ('estudio geotécnico', 'empuje pasivo', 'criterio de proyecto'),
    'talud': ('criterio de proyecto', 'talud homogéneo'),
}

fallas = []


def falla(msg):
    fallas.append(msg)
    print('FALLA:', msg)


def texto(fragmento):
    return htmlmod.unescape(re.sub(r'<[^>]+>', '', fragmento)).strip()


def filas_tabla(doc):
    out = {}
    for fila in re.findall(r'<tr[^>]*>(.*?)</tr>', doc, re.S):
        celdas = [texto(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', fila, re.S)]
        if len(celdas) >= 2:
            out.setdefault(celdas[0], celdas[1])
    return out


def numero(valor):
    try:
        return float(valor.replace('\u2212', '-'))
    except (AttributeError, ValueError):
        return None


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from cifras import decimales as cifras_de  # noqa: E402


def revisar_valor(cid, filas, etiqueta, esperado, dec):
    dec = cifras_de(esperado, dec)
    if etiqueta not in filas:
        falla(f'{cid}: falta la fila «{etiqueta}»')
        return
    v = filas[etiqueta]
    n = numero(v)
    patron = r'-?\d+' if dec == 0 else rf'-?\d+\.\d{{{dec}}}'
    if n is None or abs(n - esperado) > 0.6 * 10 ** -dec + 0.002 * abs(esperado):
        falla(f'{cid}: «{etiqueta}» = {v}, se esperaba {esperado:.{dec}f}')
    elif not re.fullmatch(patron, v):
        falla(f'{cid}: «{etiqueta}» = {v} debe ir con {dec} decimales, punto decimal y sin separador de miles')


def main():
    subprocess.run(['node', 'tools/memorias_muro.js'], cwd=RAIZ, check=True)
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
        filas = filas_tabla(doc)
        if tipo == 'talud':
            try:
                vm.datos_talud(entrada)
                r = vm.circulo_fs(entrada, res['xc'], res['yc'], res['R'])
            except (vm.Invalido, KeyError, TypeError):
                r = None
            if r is None:
                falla(f'{cid}: el círculo crítico del JSON no es válido')
                continue
            if not condicion(entrada, None):
                falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
            cumple = r[0] >= vm.fs_min_talud(entrada)
            revisar_valor(cid, filas, 'Factor de seguridad (Bishop simplificado)', r[0], 3)
            if r[1] is not None:
                revisar_valor(cid, filas, 'Factor de seguridad (Fellenius)', r[1], 3)
            revisar_valor(cid, filas, 'Factor de seguridad mínimo', vm.fs_min_talud(entrada), 2)
            for etiqueta, k in (('Centro del círculo xc', 'xc'), ('Centro del círculo yc', 'yc'), ('Radio del círculo R', 'R')):
                revisar_valor(cid, filas, etiqueta, res[k], 2)
            if entrada.get('kh', 0) > 0 and 'COR-024' not in doc:
                falla(f'{cid}: falta la cita «COR-024» del término sísmico')
        else:
            ref = vm.referencia({'tipo': tipo, 'datos': entrada})
            if ref is None:
                falla(f'{cid}: la entrada del caso no es válida')
                continue
            if not condicion(entrada, ref):
                falla(f'{cid}: el caso no cumple lo que su nombre pide (revisa la entrada del caso)')
            cumple = ref['cumple']
            for etiqueta, campo, dec in MURO + (SISMO if 'sismo' in ref else []):
                revisar_valor(cid, filas, etiqueta, campo(ref), dec)
            if tipo == 'gavion':
                revisar_valor(cid, filas, 'Peso unitario del gavión', ref['gammaGavion'], 2)
                for j in ref['juntas']:
                    revisar_valor(cid, filas, f"Junta bajo la hilada {j['hilada']}: esfuerzo normal máximo", j['sigmaMax'], 1)
                    revisar_valor(cid, filas, f"Junta bajo la hilada {j['hilada']}: esfuerzo cortante máximo", j['tauMax'], 1)

        titulos = [texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        if re.search(r'preliminar', doc, re.I):
            falla(f'{cid}: la memoria no debe decir «preliminar»')
        largo = re.search(r'\d\.\d{7,}', re.sub(r'<svg.*?</svg>', '', doc, flags=re.S))
        if largo:
            falla(f'{cid}: hay un número sin redondear en la memoria («{largo.group(0)}…»); la tabla de datos de '
                  'entrada muestra a lo sumo 4 decimales')
        if 'FRAVA Muro v' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «Cálculo: FRAVA Muro v…»')
        if 'FM-' not in doc:
            falla(f'{cid}: falta el código de documento FM-…')
        for cita in CITAS[tipo]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        for frase in FRASES[tipo]:
            if frase not in doc:
                falla(f'{cid}: falta la nota con «{frase}»')
        veredicto = 'Cumple' if cumple else 'No cumple'
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque and tipo == 'talud'):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
