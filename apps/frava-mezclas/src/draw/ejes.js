const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { nivelesRedondos } = require('../../../frava-canal/src/draw/isovalores');
const { TINTA, LINEA } = require('../../../frava-canal/src/draw/vista3d');

function marcas(min, max, dec) {
  const niveles = nivelesRedondos(min, max);
  const paso = Math.ceil(niveles.length / 7);
  return niveles.filter((v, i) => i % paso === 0 && Math.abs(v - Number(v.toFixed(dec))) < 1e-8);
}

const texto = (x, y, t, ancla = 'middle') => `<text x="${x}" y="${y}" text-anchor="${ancla}">${t}</text>`;
const linea = (puntos, trazo = '', ancho = 1, color = TINTA) =>
  `<polyline points="${puntos.join(' ')}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-dasharray="${trazo || 'none'}"/>`;
const punto = (x, y, r = 3, fondo = '#fff') =>
  `<circle cx="${x}" cy="${y}" r="${r}" stroke="${TINTA}" fill="${fondo}"/>`;
const figura = (titulo, s, alto = 246) =>
  `<figure><figcaption>${titulo}</figcaption><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 ${alto}" width="100%" fill="${TINTA}" font-size="12">${s}</svg></figure>`;

function plano(x0, x1, y0, y1, horizontal, vertical, dec = 2) {
  const x = t => 65 + (480 * (t - x0)) / (x1 - x0),
    y = t => 201 - (171 * (t - y0)) / (y1 - y0);
  let marco = texto(8, 16, vertical, 'start') + texto(304, 241, horizontal);
  for (const u of marcas(x0, x1, 2))
    marco += texto(x(u), 219, num(u, 2)) + linea([[x(u), 201], [x(u), 205]]);
  for (const v of marcas(y0, y1, dec))
    marco += texto(56, y(v) + 4, num(v, dec), 'end') + linea([[65, y(v)], [545, y(v)]], '', 1, LINEA);
  marco += linea([
    [65, 30],
    [65, 201],
    [545, 201],
  ]);
  const serie = (pares, ...estilo) =>
    linea(
      pares.map(([a, b]) => [x(a), y(b)]),
      ...estilo,
    );
  return { x, y, marco, serie };
}

module.exports = { texto, linea, punto, figura, plano, marcas };
