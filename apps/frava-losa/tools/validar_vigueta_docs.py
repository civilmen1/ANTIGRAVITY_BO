#!/usr/bin/env python3
"""Validador independiente (Claude) de la memoria, la lámina y la planilla de materiales de la losa con vigueta
pretensada (tarea 132). Codex no lo modifica. Los números se recalculan con validar_losa_vigueta.py.

Memoria: `node tools/memorias_losa.js` escribe en tools/salida/memorias_losa/ un <id>.html y un <id>.json
({tipo, entrada, resultado}) por cada caso de MEMORIAS.

Lámina: `node tools/planos_losa.js entrada.json carpeta` acepta {id, proyecto, tipo:'vigueta', ancho, datos}, con
`ancho` = dimensión de la losa perpendicular a las viguetas (m), y escribe <id>-losa.dxf y <id>-materiales.csv.
Sección transversal de tres módulos, en S-CONC y con el origen abajo a la izquierda:
  · contorno de hormigón cerrado de ancho 3·paso y alto h: carpeta de 50 mm y un nervio de bw centrado por módulo;
  · la T invertida de cada vigueta, cerrada, de 110 × 114 mm, apoyada en el fondo, centrada y con su alma dentro del nervio: una por módulo
    si la vigueta es simple y dos si es doble;
  · en S-CONC-RBAR, la malla de la carpeta como línea horizontal de 3·paso dentro de los 50 mm superiores.

Planilla `Posicion,Cantidad,Unidad,Longitud_m,Peso_kg` (celda vacía donde no corresponde):
  Vigueta <serie>                 (viguetas por módulo) · ⌈ancho/paso⌉ ud, largoVigueta, 17 kg/m
  Complementos                    ⌈complementos por m² · ancho · ln⌉ ud
  Hormigón de carpeta y nervios   rendimiento de la ficha · ancho · ln, m3
  Hormigón de macizado            2 · macizado · ancho · alto · ancho del complemento / paso, m3

Uso: python3 tools/validar_vigueta_docs.py   (desde apps/frava-losa) → termina con «N fallas».
"""
import csv
import html as htmlmod
import json
import math
import os
import re
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import validar_losa_vigueta as vg  # noqa: E402
import validar_memorias_losa as m1  # noqa: E402
import validar_planos_losa as p1  # noqa: E402
import validar_planos_losa_v2 as p2  # noqa: E402

lam = p1.lam
TOL = 0.001
SALIDA = os.path.join(APP, 'tools', 'salida', 'memorias_losa')
MEMORIAS = {
    'losa-vigueta': lambda e, r: r['cumple'] and r['tipoVigueta'] == 'simple' and e.get('serie') is None,
    'losa-vigueta-doble': lambda e, r: r['cumple'] and r['tipoVigueta'] == 'doble',
    'losa-vigueta-corta': lambda e, r: e.get('serie') and not r['cumpleFlexion'] and r['serieMinima'],
    'losa-vigueta-sin-serie': lambda e, r: r['serieMinima'] is None and r['serie'] is None,
}
NUMEROS = [
    ('Peso propio', lambda r: r['pesoPropio'], 2), ('Carga total mayorada qu', lambda r: r['qu'], 2),
    ('Momento mayorado Mu', lambda r: r['Mu'], 2), ('Momento de la serie elegida', lambda r: r['momentoSerie'], 2),
    ('Carga por nervio wu', lambda r: r['wu'], 2), ('Cortante Vu', lambda r: r['Vu'], 1),
    ('Resistencia a cortante del nervio φVc', lambda r: r['phiVc'], 1),
    ('Resistencia a cortante de la sección maciza φVc', lambda r: r['phiVcMacizo'], 1),
    ('Macizado desde cada apoyo', lambda r: r['macizado'], 2), ('Largo de vigueta', lambda r: r['largoVigueta'], 2),
    ('Acero de la loseta', lambda r: r['loseta']['As'], 0),
    ('Separación máxima del acero de la loseta', lambda r: r['loseta']['sMax'], 'cm'),
    ('Hormigón de carpeta y nervios', lambda r: r['cantidades']['hormigon'], 3),
]
CITAS = ('SOBOCE', 'diciembre de 2025', 'C.11.2.1.1', 'C.7.12', 'momento mayorado')


def memorias():
    subprocess.run(['node', 'tools/memorias_losa.js'], cwd=APP, check=True)
    for cid, condicion in MEMORIAS.items():
        rh, rj = os.path.join(SALIDA, cid + '.html'), os.path.join(SALIDA, cid + '.json')
        if not (os.path.exists(rh) and os.path.exists(rj)):
            lam.falla(f'{cid}: falta {cid}.html o {cid}.json')
            continue
        doc, datos = open(rh, encoding='utf-8').read(), json.load(open(rj, encoding='utf-8'))
        entrada, res = datos['entrada'], datos['resultado']
        ref = vg.referencia({'datos': entrada})
        if datos['tipo'] != 'vigueta' or ref is None:
            lam.falla(f'{cid}: el tipo debe ser vigueta y la entrada debe ser válida')
            continue
        if not condicion(entrada, ref):
            lam.falla(f'{cid}: el caso no cumple lo que su nombre pide')
        filas = m1.filas_tabla(doc)
        for etiqueta, campo, dec in NUMEROS:
            m1.revisar_valor(cid, filas, etiqueta, campo(ref), dec)
        plano = m1.texto(doc)
        for t in vg.SERIES:                                # tabla de series con su momento
            v = ref['series'][t]['momento']
            if f'Momento de tabla {t}' not in plano:
                lam.falla(f'{cid}: falta la fila «Momento de tabla {t}»')
            else:
                m1.revisar_valor(cid, filas, f'Momento de tabla {t}', v, 2)
        for t in ('Serie elegida', 'Serie mínima'):
            if t not in plano:
                lam.falla(f'{cid}: falta «{t}»')
        titulos = [m1.texto(t) for t in re.findall(r'<h2[^>]*>(.*?)</h2>', doc, re.S)]
        if not titulos or 'Datos de entrada' not in titulos[0]:
            lam.falla(f'{cid}: la primera sección debe ser «Datos de entrada»')
        for t in ('Método', 'Resultados', 'Alternativas', 'Verificaciones', 'Observaciones'):
            if not any(t in x for x in titulos):
                lam.falla(f'{cid}: falta la sección «{t}»')
        alt = doc.split('Alternativas</h2>', 1)[-1].split('<h2')[0]
        n = len(re.findall(r'<tr', alt)) - 1
        if n != 24:
            lam.falla(f'{cid}: la tabla de Alternativas debe tener encabezado y 24 filas (tiene {n})')
        for a in ref['alternativas']:
            celdas = [str(a['paso']), str(a['h']), a['serie'] or '—']
            if not any(all(c in fila for c in celdas) for fila in
                       ([m1.texto(x) for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', tr, re.S)]
                        for tr in re.findall(r'<tr.*?</tr>', alt, re.S))):
                lam.falla(f"{cid}: Alternativas no trae paso {a['paso']}, h {a['h']} con serie {a['serie']}")
        for palabra in m1.PROHIBIDO:
            if re.search(re.escape(palabra), doc, re.I):
                lam.falla(f'{cid}: la memoria no debe decir «{palabra}»')
        for cita in CITAS + ('FRAVA Losa v', 'FL-'):
            if cita not in doc:
                lam.falla(f'{cid}: falta «{cita}»')
        bloque = doc.split('Verificaciones', 1)[-1].split('Observaciones')[0]
        veredicto = 'Cumple' if ref['cumple'] else 'No cumple'
        if veredicto not in bloque or (ref['cumple'] and 'No cumple' in bloque):
            lam.falla(f'{cid}: Verificaciones debe decir «{veredicto}»')
        for aviso in [*res.get('avisos', []), *res.get('notas', [])]:
            aviso = re.sub(r'(?<=\d),(?=\d)', '.', aviso)  # el documento usa punto decimal
            if htmlmod.escape(aviso, quote=False) not in doc and aviso not in doc:
                lam.falla(f'{cid}: el aviso o nota «{aviso[:50]}» no aparece en Observaciones')
        print(f'{cid}: revisada')


def casos():
    por_id = {c['id']: c['datos'] for c in vg.casos()}
    por_id['vig-doble']['ln'] = 6.0        # con 6,5 m ninguna serie cumple y no hay lámina
    return [dict(id=i, proyecto='Edificio de prueba', tipo='vigueta', ancho=a, datos=dict(por_id[p]))
            for i, p, a in (('vigueta-simple', 'vig-base', 6.0), ('vigueta-doble', 'vig-doble', 7.0),
                            ('vigueta-ligera', 'vig-corta-ligera', 3.0), ('vigueta-insuficiente', 'vig-serie-corta', 5.2))]


def lamina(caso, ruta):
    nombre, d = os.path.basename(ruta), caso['datos']
    r = vg.vigueta(d)
    rev = lam.revisar_lamina(ruta, nombre, version='FRAVA Losa v', capas=p1.CAPAS, indicadas=True)
    if not rev:
        return
    doc = rev[0]
    s, h, bw = d['paso'] / 1000, d['h'] / 1000, r['bw'] / 1000
    pol = [(p, lam.caja_de(p)) for p in lam.polilineas(doc, 'S-CONC', cerradas=True)]
    area = 3 * (s * 0.05 + bw * (h - 0.05))
    ext = [c for p, c in pol if abs(c[2] - c[0] - 3 * s) < TOL and abs(c[3] - c[1] - h) < TOL
           and abs(p2.area(p) - area) < 1e-4]
    if not ext:
        lam.falla(f'{nombre}: falta en S-CONC el contorno de tres módulos ({3 * s:.2f} × {h:.2f} m, área {area:.4f} m²)')
    else:
        x0, y0 = ext[0][:2]
        porModulo = 1 if r['tipoVigueta'] == 'simple' else 2
        tes = [c for p, c in pol if abs(c[2] - c[0] - 0.110) < TOL and abs(c[3] - c[1] - 0.114) < TOL
               and abs(c[1] - y0) < TOL and p2.area(p) < 0.110 * 0.114 * 0.95]
        for k in range(3):
            xc = x0 + (k + 0.5) * s
            # La base de 110 mm entra bajo el complemento, que apoya en ella: es el alma de 54 mm la que cabe en bw.
            grupo = [(c[0] + c[2]) / 2 for c in tes if abs((c[0] + c[2]) / 2 - xc) < s / 2]
            dentro = all(abs(x - xc) + 0.027 <= bw / 2 + TOL for x in grupo)
            n = len(grupo) if dentro and grupo and abs(sum(grupo) / len(grupo) - xc) < TOL else 0
            if n == 2 and abs(grupo[0] - grupo[1]) < 0.110 - TOL:      # las dos bases no se superponen
                n = 0
            if n != porModulo:
                lam.falla(f'{nombre}: el nervio {k + 1} debe tener {porModulo} vigueta(s) en T invertida de 110 × 114 mm (hay {n})')
        if not any(abs(a[1] - a[3]) < 1e-6 and y0 + h - 0.05 < a[1] < y0 + h and abs(abs(a[2] - a[0]) - 3 * s) < 0.06
                   for a in p1.trazos_rbar(doc)):
            lam.falla(f'{nombre}: falta en S-CONC-RBAR la malla de la carpeta (hasta 30 mm más corta en cada extremo)')
    pedidos = [f"h = {d['h']} mm", f"paso = {d['paso']} mm", 'carpeta = 50 mm', f"bw = {r['bw']} mm",
               f"Vigueta {r['serie']}", f"Complemento: {r['anchoComplemento']} × {r['altoComplemento']} mm",
               f"Loseta: As ≥ {r['loseta']['As']:.0f} mm²/m, s ≤ {r['loseta']['sMax'] / 10:g} cm", f"{d['ln']:.2f}",
               f"Largo de vigueta: {r['largoVigueta']:.2f} m"]
    if r['macizado'] > 0:
        pedidos.append(f"Macizado: {r['macizado']:.2f} m desde cada apoyo")
    p2.comunes(doc, nombre, lam.textos(doc), pedidos, r)
    print(f'{nombre}: revisada')


def materiales(caso, ruta):
    nombre, d, ancho = os.path.basename(ruta), caso['datos'], caso['ancho']
    r = vg.vigueta(d)
    filas = list(csv.reader(open(ruta, encoding='utf-8-sig', newline='')))
    if not filas or filas[0] != ['Posicion', 'Cantidad', 'Unidad', 'Longitud_m', 'Peso_kg']:
        lam.falla(f'{nombre}: encabezado distinto de Posicion,Cantidad,Unidad,Longitud_m,Peso_kg')
        return
    n = (1 if r['tipoVigueta'] == 'simple' else 2) * math.ceil(ancho * 1000 / d['paso'] - 1e-9)
    A = ancho * d['ln']
    esp = {f"Vigueta {r['serie']}": (n, 'ud', r['largoVigueta'], n * r['largoVigueta'] * 17),
           'Complementos': (math.ceil(r['cantidades']['complementos'] * A - 1e-9), 'ud', None, None),
           'Hormigón de carpeta y nervios': (r['cantidades']['hormigon'] * A, 'm3', None, None)}
    if r['macizado'] > 0:
        esp['Hormigón de macizado'] = (2 * r['macizado'] * ancho * r['altoComplemento'] / 1000
                                       * r['anchoComplemento'] / d['paso'], 'm3', None, None)
    tabla = {f[0]: f[1:] for f in filas[1:] if f}
    if set(tabla) != set(esp):
        lam.falla(f'{nombre}: filas {sorted(tabla)}; se esperan {sorted(esp)}')
    for k, (c, u, largo, peso) in esp.items():
        f = tabla.get(k)
        try:
            ok = abs(float(f[0]) - c) < 0.006 and f[1] == u
            for celda, v, t in ((f[2], largo, 0.006), (f[3], peso, 0.06)):
                ok = ok and (celda == '' if v is None else abs(float(celda) - v) < t)
        except (TypeError, ValueError, IndexError):
            ok = False
        if not ok:
            lam.falla(f'{nombre}: fila {k} = {f}; se espera {c:.3f} {u}, largo {largo}, peso {peso}')
    print(f'{nombre}: revisado')


def main():
    memorias()
    carpeta = os.path.join(APP, 'tools', 'salida', 'planos_losa')
    os.makedirs(carpeta, exist_ok=True)
    lista = casos()
    with tempfile.TemporaryDirectory() as tmp:
        ent = os.path.join(tmp, 'entrada.json')
        json.dump(lista, open(ent, 'w', encoding='utf-8'), ensure_ascii=False)
        r = subprocess.run(['node', 'tools/planos_losa.js', ent, carpeta], cwd=APP, capture_output=True, text=True)
        if r.returncode:
            lam.falla(f'tools/planos_losa.js terminó con {r.returncode}: {(r.stderr or r.stdout)[-600:]}')
    for caso in lista:
        for f, revisar in (('-losa.dxf', lamina), ('-materiales.csv', materiales)):
            ruta = os.path.join(carpeta, caso['id'] + f)
            if os.path.isfile(ruta):
                revisar(caso, ruta)
            else:
                lam.falla(f'falta {caso["id"]}{f}')
    total = len(lam.fallas) + (len(m1.fallas) if m1.fallas is not lam.fallas else 0)
    print(f'{total} fallas')
    sys.exit(1 if total else 0)


if __name__ == '__main__':
    main()
