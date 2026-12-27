const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoConGraficas } = require('./graficasMuro');

function filasTalud(d, r) {
  return [
    ['Factor de seguridad (Bishop simplificado)', num(r.FS)],
    !d.kh && ['Factor de seguridad (Fellenius)', num(r.FSfellenius)],
    ['Factor de seguridad mínimo', num(d.fsMinimo, 2)],
    ['Centro del círculo xc', num(r.xc, 2), 'm'], ['Centro del círculo yc', num(r.yc, 2), 'm'],
    ['Radio del círculo R', num(r.R, 2), 'm'],
  ].filter(Boolean);
}

function memoriaTaludHtml(d, r, meta) {
  return documentoConGraficas('talud', d, r, meta, [
    'Se busca el círculo de menor FS de Bishop en un talud homogéneo. Origen en el pie. Por dovela de ancho b y altura h, W = γbh y u = ru·γ·h.',
    'Bishop simplificado (GEO5-Y p. 42). FS = Σ[(cb + (W − ub) tan φ)/mα]/D, mα = cos α + sen α tan φ/FS. FS aparece en ambos lados de la ecuación. Se muestra la última iteración, con ángulos en radianes en las sustituciones. Iteración hasta |ΔFS| < 1e-6.',
    d.kh ? 'COR-024 p. 11. D = Σ[W sen α + kh W(yc − yg)/R].'
      : 'GEO5-Y p. 41. D = Σ(W sen α). Fellenius sin fuerzas entre dovelas, N = W cos α, l = b/cos α, FS = Σ[cl + (N − ul) tan φ]/D.',
  ], filasTalud(d, r));
}

module.exports = { filasTalud, memoriaTaludHtml };
