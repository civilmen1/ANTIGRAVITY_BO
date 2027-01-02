#!/usr/bin/env python3
"""Validador independiente de la tarea 086 (de Claude; Codex no lo modifica).

Lee las memorias HTML que escribe `node tools/memorias_agua.js` en tools/salida/memorias/
y su resumen.json, y comprueba:
- sección «Datos de entrada» antes de los resultados, con la tabla de puntos ingresada;
- sanitario: Cuadro 1 de NB 688 con sus 26 columnas, acumulados coherentes, y que el reparto
  por área (áreas proporcionales a la longitud) dé los mismos caudales que el reparto por longitud;
- pluvial: Cuadro 1 del Reglamento de drenaje pluvial 2010 con sus 26 columnas;
- red: verificación por nudo y por tramo coherente con los valores de la propia tabla.
"""
import json
import pathlib
import sys
from html.parser import HTMLParser

carpeta = pathlib.Path(__file__).resolve().parent / 'salida' / 'memorias'
fallas = []


def falla(mensaje):
    fallas.append(mensaje)
    print('FALLA', mensaje)


class Lector(HTMLParser):
    """Secciones (h2) y tablas (encabezados y filas de texto)."""

    def __init__(self):
        super().__init__()
        self.secciones, self.tablas = [], []
        self._en, self._buf, self._fila, self._tabla = None, '', None, None

    def handle_starttag(self, tag, attrs):
        if tag in ('h2', 'th', 'td'):
            self._en, self._buf = tag, ''
        elif tag == 'table':
            self._tabla = {'seccion': self.secciones[-1] if self.secciones else '', 'enc': [], 'filas': []}
        elif tag == 'tr':
            self._fila = []

    def handle_endtag(self, tag):
        if tag == 'h2' and self._en == 'h2':
            self.secciones.append(' '.join(self._buf.split()))
            self._en = None
        elif tag in ('th', 'td') and self._en == tag:
            if self._fila is not None:
                self._fila.append((tag, ' '.join(self._buf.split())))
            self._en = None
        elif tag == 'tr' and self._tabla is not None and self._fila is not None:
            if self._fila and all(t == 'th' for t, _ in self._fila) and not self._tabla['enc']:
                self._tabla['enc'] = [v for _, v in self._fila]
            elif self._fila:
                self._tabla['filas'].append([v for _, v in self._fila])
            self._fila = None
        elif tag == 'table' and self._tabla is not None:
            self.tablas.append(self._tabla)
            self._tabla = None

    def handle_data(self, data):
        if self._en:
            self._buf += data


def leer(nombre):
    ruta = carpeta / nombre
    if not ruta.exists():
        falla(f'{nombre}: no existe')
        return None
    lector = Lector()
    lector.feed(ruta.read_text(encoding='utf-8'))
    return lector


def numero(texto):
    t = texto.replace(' ', '').replace(' ', '').replace(' ', '')
    if t in ('', '—', '-'):
        return None
    # Punto decimal y miles sin separador: codex/ESTANDAR-ENTREGABLES.md, §1. Una coma hace fallar la lectura.
    try:
        return float(t)
    except ValueError:
        return None


BASE = ['PUNTO', 'NORTE (m)', 'ESTE (m)', 'Z (m)', 'DESCRIPCIÓN', 'ANT. 1', 'ANT. 2', 'ANT. 3', 'ANT. 4']

CUADRO_SANITARIO = ['De', 'A', 'Tramo', 'A propia (ha)', 'A acum. (ha)', 'qu',
                    'Q dom. propio (L/s)', 'Q dom. acum. (L/s)', 'Q CE propio (L/s)', 'Q CE acum. (L/s)',
                    'Q inf. propio (L/s)', 'Q inf. acum. (L/s)', 'Qmáx (L/s)',
                    'Terreno inicial (m)', 'Terreno final (m)', 'Solera inicial (m)', 'Solera final (m)',
                    'L (m)', 'S (‰)', 'D (mm)', 'Qll (L/s)', 'Vll (m/s)', 'Qp/Qll', 'Vp (m/s)', 'h/D', 'τ (Pa)']

CUADRO_PLUVIAL = ['De', 'A', 'Tramo', 'A propia (ha)', 'A acum. (ha)', 'Te (min)', 'Tt (min)', 'I (mm/h)', 'C',
                  'Qmáx (L/s)', 'Terreno inicial (m)', 'Terreno final (m)', 'Solera inicial (m)', 'Solera final (m)',
                  'Altura cámara inicial (m)', 'Altura cámara final (m)', 'Caída (m)', 'L (m)', 'S (‰)', 'D (mm)',
                  'Qll (L/s)', 'Vll (m/s)', 'Qp/Qll', 'Vp (m/s)', 'h/D', 'τ (Pa)']


def encabezado_igual(enc, esperado):
    if len(enc) != len(esperado):
        return False
    return all(e == x or (x == 'qu' and e.startswith('qu')) for e, x in zip(enc, esperado))


def tabla_con(lector, esperado):
    return next((t for t in lector.tablas if encabezado_igual(t['enc'], esperado)), None)


def revisar_entrada(nombre, lector, puntos):
    secciones = [s.lower() for s in lector.secciones]
    i = next((k for k, s in enumerate(secciones) if 'datos de entrada' in s), None)
    if i is None:
        falla(f'{nombre}: falta la sección «Datos de entrada»')
        return
    if i > 1:
        falla(f'{nombre}: «Datos de entrada» debe ir antes de los resultados (es la sección {i + 1})')
    tabla = next((t for t in lector.tablas if t['enc'][:len(BASE)] == BASE), None)
    if tabla is None:
        falla(f'{nombre}: falta la tabla de puntos ingresada con encabezados {BASE}')
        return
    if 'datos de entrada' not in tabla['seccion'].lower():
        falla(f'{nombre}: la tabla de puntos no está en «Datos de entrada»')
    ids = [f[0] for f in tabla['filas']]
    for p in puntos:
        if str(p) not in ids:
            falla(f'{nombre}: el punto {p} no aparece en la tabla de entrada')
            break
    origen = any('origen' in ' '.join(t['enc']).lower() and 'datos de entrada' in t['seccion'].lower()
                 for t in lector.tablas)
    if not origen:
        falla(f'{nombre}: falta la tabla de datos generales con la columna «Origen» (ingresado o por defecto)')


resumen_ruta = carpeta / 'resumen.json'
if not resumen_ruta.exists():
    falla('resumen.json: no existe')
    print(f'{len(fallas)} fallas')
    sys.exit(1)
resumen = json.loads(resumen_ruta.read_text(encoding='utf-8'))

# ---------- Sanitario ----------
cuadros = {}
for caso in ('sanitario-longitud', 'sanitario-area'):
    nombre = f'{caso}.html'
    lector = leer(nombre)
    if not lector:
        continue
    datos = resumen.get(caso, {})
    revisar_entrada(nombre, lector, datos.get('puntos', []))
    tabla = tabla_con(lector, CUADRO_SANITARIO)
    if tabla is None:
        falla(f'{nombre}: falta el Cuadro 1 (NB 688) con las 26 columnas {CUADRO_SANITARIO}')
        continue
    filas = [[numero(v) for v in f] for f in tabla['filas']]
    textos = tabla['filas']
    cuadros[caso] = {t[2]: f for t, f in zip(textos, filas)}
    por_area = caso.endswith('area')
    unidad = next(e for e in tabla['enc'] if e.startswith('qu'))
    if por_area and 'ha' not in unidad:
        falla(f'{nombre}: con reparto por área qu va en L/s·ha (encabezado «{unidad}»)')
    if not por_area and 'm' not in unidad.replace('(', ' ').split()[-1]:
        falla(f'{nombre}: con reparto por longitud qu va en L/s·m (encabezado «{unidad}»)')
    # 087: decimales del Cuadro 1 (área 3; qu 4 en L/s·ha y 6 en L/s·m) para que no se partan las celdas.
    def decimales(celda):
        return len(celda.split(',')[1]) if ',' in celda else 0
    limite = {3: 3, 4: 3, 5: 4 if por_area else 6}
    for t in textos:
        exceso = [(tabla['enc'][k], t[k]) for k, d in limite.items() if t[k] != '—' and decimales(t[k]) > d]
        if exceso:
            falla(f'{nombre}: tramo {t[2]}: demasiados decimales en {exceso}')
            break
    for t, f in zip(textos, filas):
        if any(v is None for k, v in enumerate(f) if k >= 3 and not (not por_area and k in (3, 4))):
            falla(f'{nombre}: tramo {t[2]} con celdas vacías o no numéricas')
            break
        if por_area:
            if abs(f[6] - f[5] * f[3]) > 0.01 + 0.005 * abs(f[6]):
                falla(f'{nombre}: tramo {t[2]}: Q dom. propio ≠ qu·A')
                break
        else:
            if abs(f[6] - f[5] * f[17]) > 0.01 + 0.005 * abs(f[6]):
                falla(f'{nombre}: tramo {t[2]}: Q dom. propio ≠ qu·L')
                break
        for propio, acum in ((6, 7), (8, 9), (10, 11)):
            if f[acum] + 0.01 < f[propio]:
                falla(f'{nombre}: tramo {t[2]}: acumulado menor que propio (columnas {propio + 1}–{acum + 1})')
                break
        if f[12] + 0.02 < f[7] + f[9] + f[11]:
            falla(f'{nombre}: tramo {t[2]}: Qmáx menor que 8 + 10 + 12')
            break
        if f[22] is not None and f[20]:
            if abs(f[22] - f[12] / f[20]) > 0.01:
                falla(f'{nombre}: tramo {t[2]}: Qp/Qll ≠ Qmáx/Qll')
                break
        if f[24] is not None and f[24] > 0.75 + 1e-3:
            falla(f'{nombre}: tramo {t[2]}: h/D {f[24]} > 0,75')
            break
    salida = datos.get('tramoSalida')
    if salida in cuadros[caso] and datos.get('QDT') is not None:
        q = cuadros[caso][salida][12]
        if abs(q - datos['QDT']) > 0.02:
            falla(f'{nombre}: Qmáx del tramo de salida {q} y QDT de la app {datos["QDT"]}')
    if por_area and datos.get('sumaA') is not None:
        suma = sum(f[3] for f in filas)
        if abs(suma - datos['sumaA']) > 0.01:
            falla(f'{nombre}: Σ A propia {suma} y la app {datos["sumaA"]}')
    print('revisado', nombre)

if len(cuadros) == 2:
    lon, area = cuadros['sanitario-longitud'], cuadros['sanitario-area']
    if set(lon) != set(area):
        falla('sanitario: los dos casos no tienen los mismos tramos')
    for tramo in set(lon) & set(area):
        if abs(lon[tramo][12] - area[tramo][12]) > 0.02:
            falla(f'sanitario: con áreas proporcionales a la longitud, el tramo {tramo} da '
                  f'{area[tramo][12]} L/s por área y {lon[tramo][12]} L/s por longitud')
            break
    print('comparado reparto por área y por longitud')

# ---------- Pluvial ----------
lector = leer('pluvial.html')
if lector:
    revisar_entrada('pluvial.html', lector, resumen.get('pluvial', {}).get('puntos', []))
    tabla = tabla_con(lector, CUADRO_PLUVIAL)
    if tabla is None:
        falla(f'pluvial.html: falta el Cuadro 1 (Reglamento 2010) con las 26 columnas {CUADRO_PLUVIAL}')
    else:
        for t in tabla['filas']:
            f = [numero(v) for v in t]
            if any(v is None for k, v in enumerate(f) if k >= 3 and k != 16):
                falla(f'pluvial.html: tramo {t[2]} con celdas vacías o no numéricas')
                break
            if abs(f[14] - (f[10] - f[12])) > 0.011 or abs(f[15] - (f[11] - f[13])) > 0.011:
                falla(f'pluvial.html: tramo {t[2]}: altura de cámara ≠ terreno − solera')
                break
            if abs(f[22] - f[9] / f[20]) > 0.01:
                falla(f'pluvial.html: tramo {t[2]}: Qp/Qll ≠ Qmáx/Qll')
                break
            if f[4] + 1e-3 < f[3]:
                falla(f'pluvial.html: tramo {t[2]}: área acumulada menor que la propia')
                break
        print('revisado pluvial.html')

# ---------- Red ----------
lector = leer('red.html')
if lector:
    datos = resumen.get('red', {})
    revisar_entrada('red.html', lector, datos.get('puntos', []))
    minimo = datos.get('presionMin')
    nudos = next((t for t in lector.tablas if t['enc'][:1] == ['Nudo'] and 'Verificación' in t['enc']), None)
    if nudos is None:
        falla('red.html: la tabla de nudos no tiene columna «Verificación»')
    else:
        ip = next(i for i, e in enumerate(nudos['enc']) if e.startswith('Presión'))
        ie = next(i for i, e in enumerate(nudos['enc']) if e.startswith('Estática'))
        iv = nudos['enc'].index('Verificación')
        for f in nudos['filas']:
            if 'reservorio' in f[0]:
                continue
            p, e, v = numero(f[ip]), numero(f[ie]), f[iv]
            esperado = 'No cumple' if (p < minimo - 1e-6 or e > 70 + 1e-6) else \
                'Observación' if e > 50 + 1e-6 else 'Cumple'
            if v != esperado:
                falla(f'red.html: nudo {f[0]} (presión {p}, estática {e}) marcado «{v}», se esperaba «{esperado}»')
                break
    tramos = next((t for t in lector.tablas if t['enc'][:1] == ['Tramo'] and 'Verificación' in t['enc']), None)
    if tramos is None:
        falla('red.html: la tabla de tramos no tiene columna «Verificación»')
    else:
        iv = next(i for i, e in enumerate(tramos['enc']) if e.startswith('v ('))
        ic = tramos['enc'].index('Verificación')
        for f in tramos['filas']:
            v = abs(numero(f[iv]))
            # NB 689: v > 2,00 m/s es error de la app (No cumple); v < 0,30 m/s es aviso (Observación).
            esperado = 'No cumple' if v > 2.00 + 1e-6 else 'Observación' if v < 0.30 - 1e-6 else 'Cumple'
            if f[ic] != esperado:
                falla(f'red.html: tramo {f[0]} con v = {v} marcado «{f[ic]}», se esperaba «{esperado}»')
                break
    print('revisado red.html')

# ---------- Aducción ----------
lector = leer('aduccion.html')
if lector:
    revisar_entrada('aduccion.html', lector, resumen.get('aduccion', {}).get('puntos', []))
    print('revisado aduccion.html')

print(f'{len(fallas)} fallas')
sys.exit(1 if fallas else 0)
