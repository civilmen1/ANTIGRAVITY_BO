const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoColumna, metodoSeccion, filasSeccion } = require('./documentoColumna');

function filasVerificar(r) {
  const filas = filasSeccion(r);
  if (r.Mu !== undefined) filas.push(['Momento compuesto Mu', num(r.Mu, 1), 'kN·m']);
  if (r.biaxial) filas.push(['Resistencia axial φPnx', num(r.phiPnx, 0), 'kN'], ['Resistencia axial φPny', num(r.phiPny, 0), 'kN']);
  else filas.push(['Momento resistente de diseño φMn', num(r.phiMn, 1), 'kN·m']);
  return [...filas, ['Resistencia axial de diseño φPn', num(r.phiPn, 0), 'kN'], ['Relación Pu/φPn', num(r.relacion)]];
}

function memoriaVerificarHtml(d, r, meta) {
  return documentoColumna('verificar', d, r, meta, [...metodoSeccion(d),
    r.Mu !== undefined && 'En la sección circular se componen los dos momentos en Mu = √(Mux² + Muy²).',
    'Solo compresión (Pu > 0). ' + (r.Mu !== undefined ? 'Se busca' : 'Por eje se busca') + ' Mn/Pn = |Mu|/Pu. Se compara Pu con φPn limitado a φPn,máx. Para carga centrada se usa directamente el máximo.',
    'Se empalman todas las barras en la misma sección. Si c < dt en algún eje se usa tracción clase B, con ld = fy·db/(k·√fc), k = 2.1 hasta Ø20 y 1.7 para diámetros mayores (tabla C.12.2.2). Con carga centrada o sin barras traccionadas se usa compresión. La separación en el empalme se revisa en la dirección más ajustada.',
    r.biaxial && 'Bresler (comentario CR10.3.6–CR10.3.7, pp. 153–154), aplicado con resistencias de diseño. 1/φPni = 1/φPnx + 1/φPny − 1/φPo, con φPo = φc·Po. Se limita φPni a φPn,máx.',
  ], filasVerificar(r));
}

module.exports = { filasVerificar, memoriaVerificarHtml };
