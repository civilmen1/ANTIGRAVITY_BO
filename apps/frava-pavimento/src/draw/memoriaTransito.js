const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

function filasTransito(r) {
  return [
    ['Factor de crecimiento G', num(r.G)], ['Ejes equivalentes W18', num(r.W18, 0), 'ejes'],
    ...r.filas.map(v => ['Factor camión: ' + v.nombre, num(v.factorVehiculo)]),
  ];
}

function memoriaTransitoHtml(e, r, meta) {
  return documentoPavimento('transito', e, r, meta, [
    'Lx en kip. L2 = 1, 2 o 3 para sencillo, tándem o trídem. El eje patrón es sencillo de 18 kip.',
    (e.pavimento === 'flexible' ? 'DAP-03 p. 46. Se usa el SN supuesto.' : 'DAP-04 p. 12. Se usa el espesor supuesto en pulgadas.') +
      ' Se desarrolla el vehículo que más aporta al tránsito equivalente. El factor camión suma los LEF de sus ejes.',
    'TESA-9 p. 9-7. Se aplican DS y DL a la suma de cada TMDA por su factor camión. Sin crecimiento, G equivale al periodo en años.',
  ], filasTransito(r), 'DS y DL en (0, 1]. Revise los supuestos de carga y la estructura usada para los LEF antes de diseñar.');
}

module.exports = { filasTransito, memoriaTransitoHtml };
