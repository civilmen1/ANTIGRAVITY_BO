const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

function filasAmarre(r) {
  return [
    ['Tracción por metro de junta', num(r.traccion, 2), 'kN/m'],
    ['Acero requerido', num(r.Ar, 1), 'mm²/m'],
    ['Separación calculada', num(r.separacionCalculada, 2), 'm'],
    ['Separación adoptada', num(r.separacion, 2), 'm'],
    ['Longitud por adherencia', num(r.longitudAdherencia, 2), 'm'],
    ['Longitud de la tabla FHWA', num(r.longitudFHWA, 2), 'm'],
    ['Longitud adoptada', num(r.longitud, 2), 'm'],
    ['Origen de la longitud', r.longitud === r.longitudFHWA ? 'Tabla FHWA' : 'Adherencia'],
    ['Esfuerzo de adherencia', num(r.adherencia, 0), 'kPa'],
  ];
}

function memoriaAmarreHtml(e, r, meta) {
  return documentoPavimento('amarre', e, r, meta, [
    'MAR pp. 32–33. T = h·W·γc·f, fr = factor·fy, Ar = T/fr. Separación s = π·D²/(4·Ar), redondeada hacia abajo a 0.05 m y limitada a 1.20 m (FHWA, MAR p. 35).',
    'MAR p. 34. u = 2·T·s/(π·D·t). Para u = 2400 kPa, t mín = 2·T·s/(π·D·2400) con D en m. Se redondea hacia arriba a 0.05 m y se adopta el mayor valor entre esa longitud y la tabla FHWA T5040.30 cuando corresponde (MAR p. 35).',
  ], filasAmarre(r), 'Cumple los máximos de 1.20 m de separación y 2400 kPa de adherencia (MAR pp. 34–35). Mantener al menos 40 cm hasta cada junta transversal (MAR p. 36).');
}

module.exports = { filasAmarre, memoriaAmarreHtml };
