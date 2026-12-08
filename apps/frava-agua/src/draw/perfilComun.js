const { ESCALAS, ZONA, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { esc } = require('../../../frava-canal/src/draw/controlDocumento');

const IZQUIERDA = ZONA.x + 48;
const DERECHA = ZONA.x + ZONA.w - 6;
const ANCHO = DERECHA - IZQUIERDA;
const TECHO = 34;
const BASE = 197;
const ALTO_COTAS = BASE - TECHO - 4;

function particionarPerfil(desde, hasta, { escalaH, altoCotas = ALTO_COTAS }, datos, limitar = (_, fin) => fin) {
  const longitud = hasta - desde;
  if (!(longitud > 0)) return [];
  const horizontal = escalaH ?? elegirEscala(Math.max(1000, longitud * 1000 / (8 * ANCHO)));
  if (!ESCALAS.includes(horizontal) || horizontal < 1000) throw new RangeError('Escala horizontal inválida');
  const capacidad = ANCHO * horizontal / 1000;
  const hojas = [];
  for (let i = 0, a = desde; a < hasta; i++) {
    const limite = desde + (i + 1) * capacidad;
    const b = limitar(a, Math.min(hasta, limite));
    hojas.push({ numero: i + 1, desde: a, hasta: b, longitud: b - a, ...datos(a, b) });
    a = b;
    // Tras un corte por densidad, la siguiente hoja dispone del ancho completo.
    if (b < limite && b < hasta) desde = b - (i + 1) * capacidad;
  }
  const necesaria = Math.max(...hojas.map(({ min, max }) => (max - min) * 1000 / altoCotas));
  const escalaV = elegirEscala(Math.max(necesaria, horizontal / 20));
  return hojas.map((h) => ({ ...h, escalaH: horizontal, escalaV, exageracion: horizontal / escalaV }));
}

function figuraSvg({ trazos, rotulos }, P) {
  return trazos.map(({ puntos, capa, contorno, trazo }) => {
    const grosor = capa === 'C-CANL-SECT' ? 0.7 : capa === 'C-CANL-REVS' ? 0.35 : 0.18;
    return `<polyline points="${puntos.map((p) => P(...p).join(',')).join(' ')}" fill="none" stroke="${contorno}" stroke-width="${grosor}"${trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : ''}/>`;
  }).join('') + rotulos.map(({ p, valor, h, alineacion, giro }) => {
    const [x, y] = P(...p);
    return `<text x="${x}" y="${y}" font-size="${h}" text-anchor="${['start', 'middle', 'end'][alineacion]}"${giro ? ` transform="rotate(${-giro} ${x} ${y})"` : ''}>${esc(valor)}</text>`;
  }).join('');
}

function paginasPerfil(hojas, datos) {
  const paginas = hojas.map((hoja) => laminaA3Html(datos(hoja)).html
    .match(/<body>([\s\S]+)<\/body>/)[1].replace('FRAVA Canal v', 'FRAVA Agua v'));
  return { hojas, html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    @page{size:A3 landscape;margin:0}html,body{margin:0}svg{display:block;width:420mm;height:297mm}
    section+section{break-before:page;page-break-before:always}
    </style></head><body>${paginas.map((p) => `<section>${p}</section>`).join('')}</body></html>` };
}

module.exports = { IZQUIERDA, DERECHA, TECHO, BASE, ALTO_COTAS, particionarPerfil, figuraSvg, paginasPerfil };
