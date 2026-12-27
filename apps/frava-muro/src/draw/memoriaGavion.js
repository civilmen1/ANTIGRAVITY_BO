const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoConGraficas } = require('./graficasMuro');
const { filasMuro } = require('./documentoMuro');
const { coulomb } = require('./memoriaGravedad');

function memoriaGavionHtml(d, r, meta) {
  const filas = filasMuro(r);
  for (const j of r.juntas) {
    const prefijo = 'Junta bajo la hilada ' + j.hilada + ': esfuerzo ';
    filas.push([prefijo + 'normal máximo', num(j.sigmaMax, 1), 'kPa'],
      [prefijo + 'normal admisible', num(j.sigmaAdm, 1), 'kPa'],
      [prefijo + 'cortante máximo', num(j.tauMax, 1), 'kPa'],
      [prefijo + 'cortante admisible', num(j.tauAdm, 1), 'kPa']);
  }
  return documentoConGraficas('gavion', d, r, meta, [
    ...coulomb,
    d.gammaGavion == null && 'MAN-4 p. 5, ec. 5.8. γg = γpiedra(1 − n).',
    'Juntas en estática (MAN-4 p. 7–10 y 24). Para el bloque superior, X = (0.5B − e)/0.4, σmax = N/(0.8X), T = Hh cos α − V sen α, τmax = T/B.',
    'Expresiones empíricas en t/m³ y t/m², con 9.80665 kN/t. σadm = 50γg − 30, φ* = 25γg − 10, Cg = 10(0.03Pu − 0.05), τadm = (N/B) tan φ* + Cg.',
  ], filas);
}

module.exports = { memoriaGavionHtml };
