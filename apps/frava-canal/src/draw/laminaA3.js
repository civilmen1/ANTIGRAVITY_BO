const { esc } = require('./controlDocumento');

const TINTA = '#0E1B26';
const PAPEL = '#F6F8F7';
const ZONA = { x: 18, y: 40, w: 262, h: 150 };
const EXTENSION_INFERIOR = 36;
const PASO_NOTAS = 4.4;
const ALTURA_NOTAS = 2.15;
const ESCALAS = [10, 20, 25, 50, 75, 100, 200, 250, 500];

function elegirEscala(minimo, limite = Infinity) {
  const normalizada = ESCALAS.find((s) => s >= minimo);
  if (normalizada) return normalizada;
  const orden = 10 ** Math.floor(Math.log10(minimo));
  return Math.min(limite, [1, 2, 2.5, 5, 10].find((n) => n * orden >= minimo) * orden);
}

function textoEscala(escala) {
  if (escala === 'S/E') return escala;
  if (typeof escala === 'number') return `1:${escala}`;
  return `H 1:${escala.escalaH} · V 1:${escala.escalaV}`;
}

function segmentosEscala(x, y, largo, alto) {
  return Array.from({ length: 4 }, (_, i) => {
    const a = x + i * largo / 4;
    const b = x + (i + 1) * largo / 4;
    return { puntos: [[a, y], [b, y], [b, y + alto], [a, y + alto]], relleno: i % 2 === 0 };
  });
}

/* Lámina A3 horizontal. La figura recibe P(x,y) y los mm por metro horizontal. */
function alturasFila([nombre, valor, destacado]) {
  const ajustar = (texto, ancho) => Math.min(2.6, ancho / (0.9 * String(texto).length));
  return [ajustar(nombre, 62), ajustar(valor, nombre === 'Motivo' ? 91 : destacado ? 45 : 47)];
}

function laminaA3Html({ titulo, subtitulo, figura, filas, notas, cajetin, extras = '',
  extension: ex, escala, longitudBarra = 1, laminaCompleta = false }) {
  const W = 420, Hh = 297, m = 10;
  const zona = ZONA;
  const k = escala === 'S/E' ? 1 : 1000 / (escala.escalaH ?? escala);
  const kv = escala.escalaV ? 1000 / escala.escalaV : k;
  const ox = zona.x + (zona.w - ex.w * k) / 2 - ex.xmin * k;
  const oy = zona.y + (zona.h + (laminaCompleta ? EXTENSION_INFERIOR : 0)) / 2 + (ex.ymin + ex.h / 2) * kv;
  const P = (x, y) => [ox + x * k, oy - y * kv];

  const tabla = filas.slice(0, 14).map(([a, v, destacado], i) => {
    const yy = m + 26 + i * 6.2;
    const [h, valor] = laminaCompleta ? alturasFila([a, v, destacado]) : [2.6, 2.6];
    return `<text x="${W - m - 118}" y="${yy}" font-size="${h}"${destacado ? ' font-weight="700"' : ''}>${esc(a)}</text><text x="${W - m - 6}" y="${yy}" font-size="${valor}" text-anchor="end" font-weight="700">${esc(v)}</text><line x1="${W - m - 120}" y1="${yy + 1.8}" x2="${W - m - 4}" y2="${yy + 1.8}" stroke="${TINTA}" stroke-width="${destacado ? 0.38 : 0.12}"/>`;
  }).join('');

  const lineas = laminaCompleta ? lineasNotas(notas) : notas.slice(0, 6).map((t, i) => `${i + 1}. ${t}`);
  const notasSvg = lineas.map((t, i) =>
    `<text x="${m + 6}" y="${Hh - m - 40 + i * (laminaCompleta ? PASO_NOTAS : 5.2)}" font-size="${laminaCompleta ? ALTURA_NOTAS : 2.5}">${esc(t)}</text>`).join('');

  const fecha = cajetin.fecha || new Date().toLocaleDateString('es-BO');
  const cx = W - m - 180, cy = Hh - m - 34;
  const bloque = `
    <rect x="${cx}" y="${cy}" width="180" height="34" fill="#fff" stroke="${TINTA}" stroke-width="0.5"/>
    <rect x="${cx}" y="${cy}" width="38" height="34" fill="${TINTA}"/>
    <text x="${cx + 19}" y="${cy + 16}" font-size="8" fill="${PAPEL}" text-anchor="middle" font-weight="900" font-family="Archivo Black, sans-serif">FRAVA</text>
    <text x="${cx + 19}" y="${cy + 23}" font-size="2.3" fill="${PAPEL}" text-anchor="middle">app 01 de 10</text>
    <line x1="${cx + 38}" y1="${cy + 17}" x2="${cx + 180}" y2="${cy + 17}" stroke="${TINTA}" stroke-width="0.3"/>
    <line x1="${cx + 100}" y1="${cy + 17}" x2="${cx + 100}" y2="${cy + 34}" stroke="${TINTA}" stroke-width="0.3"/>
    <line x1="${cx + 140}" y1="${cy + 17}" x2="${cx + 140}" y2="${cy + 34}" stroke="${TINTA}" stroke-width="0.3"/>
    <text x="${cx + 41}" y="${cy + 6}" font-size="2.2">PROYECTO</text>
    <text x="${cx + 41}" y="${cy + 11.5}" font-size="3.4" font-weight="700">${esc((cajetin.proyecto || '').toUpperCase().slice(0, 60))}</text>
    <text x="${cx + 41}" y="${cy + 15.5}" font-size="2.4">${esc(cajetin.contenido)}</text>
    <text x="${cx + 41}" y="${cy + 21.5}" font-size="2.2">ELABORADO</text>
    <text x="${cx + 41}" y="${cy + 28}" font-size="2.8">${esc((cajetin.elaborado || '').slice(0, 34))}</text>
    <text x="${cx + 103}" y="${cy + 21.5}" font-size="2.2">ESCALA</text>
    <text x="${cx + 103}" y="${cy + 29}" font-size="${typeof escala === 'object' ? Math.min(2.8, 55 / textoEscala(escala).length) : 4.2}" font-weight="700">${esc(textoEscala(escala))}</text>
    <text x="${cx + 143}" y="${cy + 21.5}" font-size="2.2">LÁMINA · FECHA</text>
    <text x="${cx + 143}" y="${cy + 26.5}" font-size="3.6" font-weight="700">${esc(cajetin.lamina)}</text>
    <text x="${cx + 143}" y="${cy + 31.5}" font-size="2.4">${esc(fecha)}</text>`;

  // Escala gráfica horizontal.
  const sbx = zona.x + 6, sby = Math.min(oy - ex.ymin * kv + 30, zona.y + zona.h + 20);
  const largo = longitudBarra * k;
  const escalaGrafica = escala === 'S/E' || !longitudBarra ? '' : segmentosEscala(sbx, sby, largo, 1.6)
    .map(({ puntos: [[x, y]], relleno }) => `<rect x="${x}" y="${y}" width="${largo / 4}" height="1.6" fill="${relleno ? TINTA : '#fff'}" stroke="${TINTA}" stroke-width="0.2"/>`).join('')
    + `<text x="${sbx}" y="${sby + 5}" font-size="2.2">0</text><text x="${sbx + largo}" y="${sby + 5}" font-size="2.2" text-anchor="middle">${longitudBarra} m</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${Hh}mm" viewBox="0 0 ${W} ${Hh}" font-family="JetBrains Mono, monospace">
    <rect x="${m}" y="${m}" width="${W - 2 * m}" height="${Hh - 2 * m}" fill="none" stroke="${TINTA}" stroke-width="0.7"/>
    <text x="${zona.x}" y="${m + 12}" font-size="6" font-weight="900" font-family="Archivo Black, sans-serif">${esc(titulo)}</text>
    <text x="${zona.x}" y="${m + 18}" font-size="2.8">${esc(subtitulo)}</text>
    <text x="${W - m - 118}" y="${m + 16}" font-size="3" font-weight="700">CUADRO DE DATOS HIDRÁULICOS</text>
    ${tabla}
    ${figura(P, k)}
    ${escalaGrafica}
    ${extras}
    <text x="${m + 6}" y="${Hh - m - 46}" font-size="3" font-weight="700">NOTAS</text>
    ${notasSvg}
    ${bloque}
  </svg>`;
  return {
    escala,
    html: `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A3 landscape;margin:0}html,body{margin:0;padding:0}svg{display:block}</style></head><body>${svg}</body></html>`,
  };
}

function lineasNotas(notas) {
  return notas.flatMap((nota, i) => {
    const lineas = [`${i + 1}.`];
    for (const palabra of nota.split(/ +/)) {
      const ultimo = lineas.at(-1);
      if (ultimo.length + palabra.length < 145) lineas[lineas.length - 1] = `${ultimo} ${palabra}`;
      else lineas.push(palabra);
    }
    return lineas;
  });
}

module.exports = { laminaA3Html, ESCALAS, ZONA, elegirEscala, textoEscala, segmentosEscala, lineasNotas, EXTENSION_INFERIOR, PASO_NOTAS, ALTURA_NOTAS, alturasFila };
