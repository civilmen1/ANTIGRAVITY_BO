const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { texto, linea } = require('./graficosPoblacion');

const ANCHO = 520;
const ALTO = 250;
const MARGEN = 48;
const BASE = 188;
const SUPERIOR = 34;
const ANCHO_PLOT = ANCHO - 2 * MARGEN;
const svg = (contenido) => `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${ANCHO} ${ALTO}">${contenido}</svg>`;

function svgPerfilAduccion(r) {
  const series = [
    ['terreno', 'Terreno', '#866342'], ['tubo', 'Tubería', '#0E1B26'],
    ['piezo', 'Piezométrica', '#0B6AA8'], ['estatica', 'Estática', '#6D4B91', '5 3'],
  ];
  const { puntos } = r;
  const xMin = puntos[0].x;
  const xMax = puntos.at(-1).x;
  const cotas = puntos.flatMap((p) => series.map(([clave]) => p[clave]));
  const zMin = Math.min(...cotas);
  const zMax = Math.max(...cotas);
  const kH = ANCHO_PLOT / (xMax - xMin);
  const kV = (BASE - SUPERIOR) / (zMax - zMin || 1);
  const x = (valor) => MARGEN + (valor - xMin) * kH;
  const y = (valor) => BASE - (valor - zMin) * kV;
  const escala = texto(MARGEN, 19, `Cota (m) · Escala V = ${num(kV / kH, 'significativos')} × H`);
  const grilla = [zMin, (zMin + zMax) / 2, zMax].map((z) =>
    linea(MARGEN, y(z), ANCHO - MARGEN, y(z)) + texto(MARGEN - 4, y(z) + 4, num(z, 1), { ancla: 'end' })).join('');
  const trazos = series.map(([clave, nombre, color, trazo], i) =>
    `<polyline points="${puntos.map((p) => `${x(p.x)},${y(p[clave])}`).join(' ')}" stroke="${color}" stroke-width="1.5" fill="none"${trazo ? ` stroke-dasharray="${trazo}"` : ''}/>`
    + texto(MARGEN + i * 108, 222, nombre, { color })).join('');
  const accesorios = [
    ['■ Cámara', '#A8571B', r.camaras, '■'], ['▲ Aire', '#0B6AA8', r.valvulasAire, '▲'], ['▼ Purga', '#0E7C4A', r.purgas, '▼'],
  ].map(([nombre, color, elementos, simbolo], i) =>
    elementos.map((p) => texto(x(p.x), y(p.cota) + 4, simbolo, { color, ancla: 'middle' })).join('')
    + texto(MARGEN + i * 108, 241, nombre, { color })).join('');
  return svg(escala + grilla + trazos + accesorios
    + texto(MARGEN, 204, num(xMin, 1)) + texto(ANCHO / 2, 204, 'Progresiva (m)', { ancla: 'middle' })
    + texto(ANCHO - MARGEN, 204, num(xMax, 1), { ancla: 'end' }));
}

function svgPresionesAduccion(r) {
  const limite = 0.8 * r.entrada.presionTrabajo;
  const valores = r.puntos.map(({ pDin }) => pDin);
  const min = Math.min(0, ...valores);
  const max = Math.max(2, limite, ...valores);
  const y = (v) => BASE - (v - min) * (BASE - SUPERIOR) / (max - min);
  const paso = ANCHO_PLOT / valores.length;
  const barras = valores.map((v, i) => `<rect x="${MARGEN + paso * (i + 0.15)}" y="${Math.min(y(0), y(v))}" width="${paso * 0.7}" height="${Math.abs(y(0) - y(v))}" fill="${v < 2 && !r.puntos[i].extremo ? '#A8571B' : '#0B6AA8'}"/>`).join('');
  const referencias = [[limite, '#6D4B91'], [0, '#C5D1CF'], [2, '#A8571B']].map(([v, color]) =>
    linea(MARGEN, y(v), ANCHO - MARGEN, y(v), color)).join('');
  return svg(texto(MARGEN, 19, 'Presión dinámica por punto (m.c.a.)') + barras + referencias
    + texto(MARGEN, 204, '1') + texto(ANCHO - MARGEN, 204, valores.length, { ancla: 'end' })
    + texto(MARGEN, 223, 'Mínima dinámica: 2 m.c.a.', { color: '#A8571B' })
    + texto(MARGEN, 241, `Referencia estática (80 %): ${num(limite, 2)} m.c.a.`, { color: '#6D4B91' }));
}

module.exports = { svgPerfilAduccion, svgPresionesAduccion };
