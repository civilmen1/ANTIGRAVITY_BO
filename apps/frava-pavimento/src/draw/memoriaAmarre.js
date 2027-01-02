const { cuantiaAmarre } = require('./cuantiasPavimento');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

function filasAmarre(r) {
  return [
    ['Tracción por metro de junta', num(r.traccion, 2), 'kN/m'],
    ['Acero requerido', num(r.Ar, 1), 'mm²/m'],
    ['Separación calculada', enCm(r.separacionCalculada * 1000), 'cm'],
    ['Separación adoptada', enCm(r.separacion * 1000), 'cm'],
    ['Longitud por adherencia', num(r.longitudAdherencia, 2), 'm'],
    ['Longitud de la tabla FHWA', num(r.longitudFHWA, 2), 'm'],
    ['Longitud adoptada', num(r.longitud, 2), 'm'],
    ['Origen de la longitud', r.longitud === r.longitudFHWA ? 'Tabla FHWA' : 'Adherencia'],
    ['Esfuerzo de adherencia', num(r.adherencia, 0), 'kPa'],
  ];
}

function memoriaAmarreHtml(e, r, meta) {
  const { fila } = cuantiaAmarre(e, r);
  return documentoPavimento('amarre', e, r, meta, [
    'MAR pp. 32–33. Por metro de junta, las cuantías colocada y requerida se refieren a b·h con b = 1000 mm. La separación se redondea hacia abajo en pasos de 5 cm y se limita a 120 cm (FHWA, MAR p. 35).',
    'MAR p. 34. Para una adherencia máxima de 2400 kPa, se redondea la longitud hacia arriba a 0.05 m y se respeta el mínimo de la tabla FHWA T5040.30 cuando corresponde (MAR p. 35).',
  ], filasAmarre(r), 'Cumple los máximos de 120 cm de separación y 2400 kPa de adherencia (MAR pp. 34–35). Mantener al menos 40 cm hasta cada junta transversal (MAR p. 36).', '', { controles: [fila] });
}

module.exports = { cuantiaAmarre, filasAmarre, memoriaAmarreHtml };
