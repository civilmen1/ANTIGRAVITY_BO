const { enCm } = require('../../../frava-canal/src/draw/numero');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { inicial } = require('../ui/datos');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { dato, documentoPavimento, radio, ecuacionRadio } = require('./documentoPavimento');

function filasPasadores(r, e = inicial.pasadores) {
  return [
    radio(r),
    ['Separación entre centros', enCm((e.separacion ?? inicial.pasadores.separacion) * 1000), 'cm'],
    ['Diámetro de tabla', num(r.diametroTabla, 1), 'mm'],
    ['Longitud de tabla', num(r.longitudTabla, 2), 'm'],
    ['Pasadores en el ancho', num(r.pasadores, 0)],
    ['Alcance del reparto 1.8·l', num(r.alcance, 2), 'm'],
    ['Suma de factores', num(r.sumaFactores, 3)],
    ['Carga del pasador crítico', num(r.Pt, 2), 'kN'],
    ['Rigidez relativa β', num(r.beta, 2), '1/m'],
    ['Deflexión del pasador y0', num(r.y0, 4), 'mm'],
    ['Esfuerzo portante', num(r.esfuerzo, 1), 'MPa'],
    ['Esfuerzo admisible', num(r.admisible, 1), 'MPa'],
  ];
}

// El motor entrega la suma y Pt. Se reconstruyen las filas individuales con el mismo alcance.
function repartoPasadores(e, r) {
  const separacion = e.separacion ?? inicial.pasadores.separacion;
  const centro = e.posicion === 'interior' ? Math.floor(r.pasadores / 2) : 0;
  const filas = [['Pasador', 'Distancia (m)', 'Factor', 'Carga (kN)']];
  const barras = [], factores = [];
  for (let i = 0; i < r.pasadores; i++) {
    const distancia = Math.abs(i - centro) * separacion;
    const factor = Math.max(0, 1 - distancia / r.alcance);
    factores.push(factor);
    filas.push([String(i + 1), num(distancia, 2), num(factor, 3), num(r.Pt * factor, 2)]);
    const x = 10 + (i + 0.5) * 300 / r.pasadores;
    barras.push(`<path d="M${x} 28v44" stroke="${i === centro ? '#ba401a' : '#173d54'}" stroke-width="4"/>`);
    if (i === centro) barras.push(`<circle cx="${x}" cy="19" r="5" fill="#ba401a"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 100" width="100%" height="110">
    <path fill="#e4eaee" stroke="#637886" d="M10 8h300v39H10Z M10 53h300v39H10Z"/>
    ${barras.join('')}</svg>`;
  return { factores, filas, svg, titulo: 'Junta en planta · carga sobre el pasador ' + (centro + 1) + ' desde la izquierda · sin escala' };
}

function memoriaPasadoresHtml(e, r, meta) {
  const { factores, filas, svg, titulo } = repartoPasadores(e, r);
  return documentoPavimento('pasadores', e, r, meta, [
    ecuacionRadio,
    'PCA 1975, MAR p. 66. Se toma la primera fila que cubre h. Diámetro analizado d = ' + dato(e.diametro ?? r.diametroTabla) + ' mm.',
    'MAR p. 64. El número de pasadores se redondea al entero más cercano, con empates al par. La mitad de P se reparte en proporción a F = máx(0, 1−x/(1.8·l)) para cada distancia x.',
    'Friberg, MAR p. 62 y p. 63. El ejemplo confirma β³ en la deflexión. El límite ACI usa el diámetro en pulgadas.',
  ], filasPasadores(r, e), 'Se exige σb ≤ fb (MAR p. 62).',
  `<div style="break-inside:avoid"><h3>${titulo}</h3>${svg}</div>${tablaVial(filas.slice(1), filas[0])}`, { factores });
}

module.exports = { filasPasadores, repartoPasadores, memoriaPasadoresHtml };
