const { texto, linea } = require('./graficosPoblacion');

const sinCeroNegativo = texto => texto.replace(/^-0([.,]0+)?$/, '0$1');

const formatoBO = (valor, decimales = 2) => Number.isFinite(valor)
  ? sinCeroNegativo(valor.toLocaleString('es-BO', { useGrouping: false, minimumFractionDigits: decimales, maximumFractionDigits: decimales })) : '—';

function progresiva(x, decimales = 2) {
  const unidades = Math.round(Math.abs(x) * 10 ** decimales);
  const km = Math.floor(unidades / (1000 * 10 ** decimales));
  const metros = unidades / 10 ** decimales - km * 1000;
  const resto = metros.toLocaleString('es-BO', {
    minimumIntegerDigits: 3, minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: false,
  });
  return `${x < 0 ? '−' : ''}${km}+${resto}`;
}

function marcas(min, max, paso) {
  return Array.from({ length: Math.max(0, Math.floor(max / paso) - Math.ceil(min / paso) + 1) },
    (_, i) => (Math.ceil(min / paso) + i) * paso);
}

function ejeProgresivas(min, max, x) {
  return Array.from({ length: 5 }, (_, i) => min + (max - min) * i / 4).map((v) =>
    linea(x(v), BASE, x(v), BASE + 4) + texto(x(v), 204, progresiva(v, 2), { ancla: 'middle' })).join('');
}

const ANCHO = 520;
const ALTO = 250;
const MARGEN = 48;
const BASE = 188;
const SUPERIOR = 34;
const ANCHO_PLOT = ANCHO - 2 * MARGEN;
const svg = (contenido) => `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${ANCHO} ${ALTO}">${contenido}</svg>`;

function svgPerfilAduccion(r) {
  const series = [
    ['terreno', 'Terreno', '#866342'], ['tubo', 'Tubería', '#0E1B26', '2 2'],
    ['piezo', 'Piezométrica', '#0B6AA8', '7 3'], ['estatica', 'Estática', '#6D4B91', '7 3 1 3'],
  ];
  const { puntos } = r;
  const xMin = puntos[0].x;
  const xMax = puntos.at(-1).x;
  const cotas = puntos.flatMap((p) => series.map(([clave]) => p[clave]));
  const rango = Math.max(...cotas) - Math.min(...cotas);
  const paso = [10, 20, 50].find((v) => rango / v <= 7) ?? Math.ceil(rango / 350) * 50;
  const zMin = Math.floor(Math.min(...cotas) / paso) * paso;
  const zMax = Math.max(zMin + paso, Math.ceil(Math.max(...cotas) / paso) * paso);
  const kH = ANCHO_PLOT / (xMax - xMin);
  const kV = (BASE - SUPERIOR) / (zMax - zMin || 1);
  const x = (valor) => MARGEN + (valor - xMin) * kH;
  const y = (valor) => BASE - (valor - zMin) * kV;
  const escala = texto(MARGEN, 19, `Cota (m) · Exageración vertical ≈ ${formatoBO(kV / kH, 1)}×`);
  const grilla = marcas(zMin, zMax, paso).map((z) =>
    linea(MARGEN, y(z), ANCHO - MARGEN, y(z)) + texto(MARGEN - 4, y(z) + 4, formatoBO(z, 2), { ancla: 'end' })).join('');
  const trazos = series.map(([clave, nombre, color, trazo], i) =>
    `<polyline points="${puntos.map((p) => `${x(p.x)},${y(p[clave])}`).join(' ')}" stroke="${color}" stroke-width="1.5" fill="none"${trazo ? ` stroke-dasharray="${trazo}"` : ''}/>`
    + `<line x1="${MARGEN + i * 108}" x2="${MARGEN + i * 108 + 21}" y1="218" y2="218" stroke="${color}" stroke-dasharray="${trazo ?? ''}"/>`
    + texto(MARGEN + i * 108 + 25, 222, nombre, { color })).join('');
  const accesorios = [
    ['■ Cámara', '#A8571B', r.camaras, '■'], ['▲ Aire', '#0B6AA8', r.valvulasAire, '▲'], ['▼ Purga', '#0E7C4A', r.purgas, '▼'],
  ].map(([nombre, color, elementos, simbolo], i) =>
    elementos.map((p) => texto(x(p.x), y(p.cota) + 4, simbolo, { color, ancla: 'middle' })).join('')
    + texto(MARGEN + i * 108, 241, nombre, { color })).join('');
  return svg(escala + texto(ANCHO - 12, 19, 'Máx. ' + formatoBO(Math.max(...cotas)) + ' m', { ancla: 'end' })
    + texto(ANCHO - 10, 241, 'Progresiva (m)', { ancla: 'end' }) + grilla + trazos + accesorios + ejeProgresivas(xMin, xMax, x));
}

function svgPresionesAduccion(r) {
  const limite = 0.8 * r.entrada.presionTrabajo;
  const valores = r.puntos.map(({ pDin }) => pDin);
  const min = Math.min(0, ...valores);
  const max = Math.max(2, limite, ...valores);
  const xMin = r.puntos[0].x;
  const xMax = r.puntos.at(-1).x;
  const x = (v) => MARGEN + ANCHO_PLOT * (v - xMin) / (xMax - xMin || 1);
  const y = (v) => BASE - (v - min) * (BASE - SUPERIOR) / (max - min);
  const paso = Math.max(1, Math.ceil((max - min) / 60)) * 10;
  const grilla = marcas(min, max, paso).map((v) =>
    linea(MARGEN, y(v), ANCHO - MARGEN, y(v)) + texto(MARGEN - 4, y(v) + 4, formatoBO(v, 0), { ancla: 'end' })).join('');
  const curva = `<polyline points="${r.puntos.map((p) => `${x(p.x)},${y(p.pDin)}`).join(' ')}" fill="none" stroke="#0B6AA8" stroke-width="1.5"/>`;
  const camaras = r.camaras.map((p, i) =>
    linea(x(p.x), SUPERIOR, x(p.x), BASE, '#A8571B')
    + texto(x(p.x), SUPERIOR - 3, `CRP-${i + 1}`, { ancla: 'middle', color: '#A8571B' })).join('');
  const referencias = [[limite, '#6D4B91'], [0, '#C5D1CF'], [2, '#A8571B']].map(([v, color]) =>
    linea(MARGEN, y(v), ANCHO - MARGEN, y(v), color)).join('');
  return svg(texto(MARGEN, 19, 'Presión dinámica por progresiva (m.c.a.)') + grilla + referencias + curva + camaras
    + ejeProgresivas(xMin, xMax, x)
    + texto(MARGEN, 223, 'Mínima dinámica: 2 m.c.a.', { color: '#A8571B' })
    + texto(MARGEN, 241, `Referencia estática (80 %): ${formatoBO(limite)} m.c.a.`, { color: '#6D4B91' }));
}

module.exports = { svgPerfilAduccion, svgPresionesAduccion, formatoBO, sinCeroNegativo, progresiva, marcas };
