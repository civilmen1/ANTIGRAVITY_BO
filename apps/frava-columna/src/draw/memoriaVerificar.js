const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoColumna, metodoSeccion, filasSeccion } = require('./documentoColumna');
const { graficoVerificacion } = require('./diagramaSvg');

function filasVerificar(r) {
  const filas = filasSeccion(r);
  if (r.biaxial) filas.push(['Resistencia axial φPnx', num(r.phiPnx, 0), 'kN'], ['Resistencia axial φPny', num(r.phiPny, 0), 'kN']);
  else filas.push(['Momento resistente de diseño φMn', num(r.phiMn, 1), 'kN·m']);
  return [...filas, ['Resistencia axial de diseño φPn', num(r.phiPn, 0), 'kN'], ['Relación Pu/φPn', num(r.relacion)]];
}

function memoriaVerificarHtml(d, r, meta) {
  return documentoColumna('verificar', d, r, meta, [...metodoSeccion,
    'Solo compresión (Pu > 0). Por eje se busca Mn/Pn = |Mu|/Pu. Se compara Pu con φPn limitado a φPn,máx. Para carga centrada se usa directamente el máximo.',
    r.biaxial && 'Bresler (comentario CR10.3.6–CR10.3.7, pp. 153–154), aplicado con resistencias de diseño. 1/φPni = 1/φPnx + 1/φPny − 1/φPo, con φPo = φc·Po. Se limita φPni a φPn,máx.',
  ], filasVerificar(r), r.biaxial ? '' : '<figure>' + graficoVerificacion(d) + '</figure>');
}

module.exports = { filasVerificar, memoriaVerificarHtml };
