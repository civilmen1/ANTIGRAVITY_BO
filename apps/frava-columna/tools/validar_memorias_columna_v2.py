#!/usr/bin/env python3
"""Validador independiente (Claude) de las memorias de FRAVA Columna versión 2 (tarea 118).

`node tools/memorias_columna.js` debe escribir además, en tools/salida/memorias_columna/, un <id>.html y un <id>.json
({tipo, entrada, resultado}) por cada caso de CASOS. Cada caso se recalcula con validar_columna_v2.py.
Uso: python3 tools/validar_memorias_columna_v2.py   → termina con «N fallas».
"""
import html as htmlmod
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'tools', 'salida', 'memorias_columna')
sys.path.insert(0, AQUI)
import validar_columna_v2 as v2  # noqa: E402
import validar_memorias_columna as m1  # noqa: E402


def circ(e):
    return e.get('seccion') == 'circular'


CASOS = {   # id → (tipo, condición sobre la entrada y la referencia)
    'circular-espiral': ('diagrama', lambda e, r: circ(e) and e['refuerzoTransversal'] == 'espiral' and r['cumpleCuantia']),
    'circular-estribos': ('diagrama', lambda e, r: circ(e) and e.get('refuerzoTransversal', 'estribos') == 'estribos'),
    'circular-dos-momentos': ('verificar', lambda e, r: circ(e) and e.get('Mux', 0) > 0 and e.get('Muy', 0) > 0
                              and not r['biaxial'] and r['cumple']),
    'circular-no-cumple': ('verificar', lambda e, r: circ(e) and not r['cumple']),
    'circular-esbelta': ('esbeltez', lambda e, r: circ(e) and r['esbelta']),
    'transversal-estribos': ('transversal', lambda e, r: e['refuerzoTransversal'] == 'estribos' and r['cumple']),
    'transversal-estribo-delgado': ('transversal', lambda e, r: e['refuerzoTransversal'] == 'estribos'
                                    and not r['cumpleDiametro'] and not r['cumple']),
    'transversal-espiral': ('transversal', lambda e, r: e['refuerzoTransversal'] == 'espiral' and r['cumple']),
    'transversal-espiral-abierta': ('transversal', lambda e, r: e['refuerzoTransversal'] == 'espiral'
                                    and not r['cumplePaso'] and not r['cumpleCuantia']),
}

FILAS = {
    'diagrama': m1.FILAS['diagrama'],
    'verificar': m1.SECCION + [
        ('Momento compuesto Mu', lambda r: r['Mu'], 1),
        ('Resistencia axial de diseño φPn', lambda r: r['phiPn'], 0),
        ('Momento resistente de diseño φMn', lambda r: r['phiMn'], 1),
        ('Relación Pu/φPn', lambda r: r['relacion'], 3),
    ],
    'esbeltez': m1.FILAS['esbeltez'],
    'estribos': [
        ('Diámetro mínimo del estribo', lambda r: r['diametroMinimo'], 0),
        ('Separación máxima de los estribos', lambda r: r['separacionMaxima'], 'cm'),
    ],
    'espiral': [
        ('Diámetro mínimo de la espiral', lambda r: r['diametroMinimo'], 0),
        ('Diámetro del núcleo', lambda r: r['nucleo'], 0),
        ('Cuantía volumétrica mínima', lambda r: 100 * r['cuantiaMinima'], 3),
        ('Cuantía volumétrica provista', lambda r: 100 * r['cuantia'], 3),
        ('Paso máximo por cuantía', lambda r: r['pasoMaximoPorCuantia'], 'cm'),
        ('Paso libre', lambda r: r['pasoLibre'], 'cm'),
    ],
}
CITAS = {
    'diagrama': ('ACI 318-08', 'NSR-10', 'C.10.2', 'C.10.3.6', 'C.10.9.2', 'segmento circular'),
    'verificar': ('ACI 318-08', 'NSR-10', 'C.10.3.6', 'C.10.9.2'),
    'esbeltez': ('ACI 318-08', 'NSR-10', 'C.10.10', 'C.10.10.1.2'),
    'estribos': ('ACI 318-08', 'NSR-10', 'C.7.10.5'),
    'espiral': ('ACI 318-08', 'NSR-10', 'C.7.10.4', 'C.10.9.3'),
}
falla = m1.falla


def main():
    subprocess.run(['node', 'tools/memorias_columna.js'], cwd=RAIZ, check=True)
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
        clave = entrada['refuerzoTransversal'] if tipo == 'transversal' else tipo
        filas = m1.filas_tabla(doc)
        for etiqueta, campo, dec in FILAS[clave] + (m1.ESBELTA if ref.get('esbelta') else []):
            m1.revisar_valor(cid, filas, etiqueta, campo(ref), dec)
        if tipo == 'diagrama':
            if '<svg' not in doc:
                falla(f'{cid}: falta el diagrama de interacción dibujado (<svg>)')
            puntos = [f for f in filas if re.fullmatch(r'Punto \d+', f)]
            if len(puntos) != len(ref['curva']):
                falla(f'{cid}: la tabla de la curva debe tener {len(ref["curva"])} filas «Punto n», tiene {len(puntos)}')
        if tipo == 'verificar' and 'Bresler' in doc:
            falla(f'{cid}: la sección circular compone los momentos; la memoria no debe citar a Bresler')
        if tipo != 'transversal' and 'circular' not in doc.lower():
            falla(f'{cid}: la memoria debe decir que la sección es circular')
        titulos = [m1.texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                falla(f'{cid}: falta la sección «{t}»')
        for palabra in m1.PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                falla(f'{cid}: la memoria no debe decir «{palabra}»')
        if 'FRAVA Columna v' not in doc or 'FC-' not in doc:
            falla(f'{cid}: falta el cuadro de firmas «FRAVA Columna v…» o el código FC-…')
        for cita in CITAS[clave]:
            if cita not in doc:
                falla(f'{cid}: falta la cita «{cita}»')
        veredicto = 'Cumple' if ref.get('cumple', ref.get('cumpleCuantia')) else 'No cumple'
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        if veredicto not in bloque or (veredicto == 'Cumple' and 'No cumple' in bloque):
            falla(f'{cid}: la sección Verificaciones debe decir «{veredicto}»')
        if tipo == 'transversal' and not res.get('notas'):
            falla(f'{cid}: el resultado debe traer notas')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            aviso = re.sub(r'(?<=\d),(?=\d)', '.', aviso)  # el documento usa punto decimal
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')

    print(f'{len(CASOS)} memorias revisadas')
    print(f'{len(m1.fallas)} fallas')
    sys.exit(1 if m1.fallas else 0)


if __name__ == '__main__':
    main()
