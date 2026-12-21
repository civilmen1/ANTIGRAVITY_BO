const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento, radio, ecuacionRadio } = require('./documentoPavimento');

function filasJuntas(r) {
  return [
    radio(r),
    ['Relación L/l', num(r.relacion, 2)],
    ['Longitud máxima de losa', num(r.longitudMaxima, 2), 'm'],
    ['Factor de restricción c', num(r.c, 2)],
    ['Abertura de la junta', num(r.abertura, 2), 'mm'],
    ['Longitud para abertura de 1 mm', num(r.longitudPorAbertura, 2), 'm'],
    ['Tracción por fricción', num(r.friccion, 1), 'kPa'],
    ['Longitud de losa', r.cumpleLongitud ? 'Cumple' : 'No cumple'],
    ['Trabazón de agregados', r.trabazon ? 'Se conserva' : 'Se pierde'],
  ];
}

function memoriaJuntasHtml(e, r, meta) {
  return documentoPavimento('juntas', e, r, meta, [
    ecuacionRadio,
    'FHWA, MAR p. 39. Lmáx = mín(5·l, 4.50 m).',
    'MAR p. 17 y p. 38. ΔL = c·L·(αt·10⁻⁶·ΔT+ε) en m, con c = 0.80 para base granular o 0.65 para estabilizada. L₁ = 0.001/[c·(αt·10⁻⁶·ΔT+ε)].',
    'MAR p. 29. Tracción por fricción σ = L·γc·f/2.',
  ], filasJuntas(r), (r.cumpleLongitud ? 'Cumple' : 'No cumple') + ' el límite de longitud de MAR p. 39. ' +
    (r.trabazon ? 'Se conserva' : 'Se pierde') + ' la trabazón de agregados según el límite de 1 mm de MAR p. 37.');
}

module.exports = { filasJuntas, memoriaJuntasHtml };
