const { PSI_MPA } = require('../calc/aashto93');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

const capas = ['carpeta', 'base', 'subbase'];
function filasFlexible(r) {
  return [
    ['Desviación normal Zr', num(r.Zr, 4)], ['Mr de subrasante', num(r.Mr), 'MPa'],
    ...r.materialesCapa.flatMap((c, i) => c.theta == null ? [] : [
      ['Estado de esfuerzos θ de la ' + capas[i], num(c.theta * 1000 / PSI_MPA), 'kPa'],
      ['Módulo de la ' + capas[i], num(c.psi / PSI_MPA), 'MPa'],
    ]),
    r.SN1 != null && ['Número estructural sobre la base SN1', num(r.SN1)],
    ['Número estructural sobre la subbase SN2', num(r.SN2)],
    ['Número estructural requerido SN3', num(r.SN3)],
    ['Número estructural adoptado', num(r.SNtotal)],
    r.ufMedio != null && ['Daño relativo medio uf', num(r.ufMedio, 4)],
  ].filter(Boolean);
}

function memoriaFlexibleHtml(e, r, meta) {
  const filas = r.capas.flatMap(({ a, m, Dreq, D, SN }, i) => [
    ['Coeficiente de capa a' + (i + 1), num(a)], ['Drenaje m' + (i + 1), num(m)],
    ['Espesor requerido de ' + capas[i], num(Dreq, 1), 'cm'],
    ['Espesor de ' + capas[i] + ' D' + (i + 1), num(D, 1), 'cm'],
    ['Aporte SN' + (i + 1) + '*', num(SN)],
  ]);
  return documentoPavimento('flexible', e, r, meta, [
    r.materialesCapa.some(c => c.theta != null) &&
      'DAP-03 pp. 63, 65 y 79. E = k1·θ^k2 en psi. La carpeta adoptada determina la fila. La recta de mínimos cuadrados para θ de la base se dedujo del ejemplo 2.',
    r.estaciones && 'DAP-03 p. 57. Se pondera el daño de cada estación por su duración para hallar el Mr efectivo.',
    r.SN1 == null && 'Base tratada con ' + e.base.tratamiento + '. La carpeta se adopta por espesor constructivo (DAP-03 p. 73).',
    'DAP-03 pp. 42 y 53. Se busca cada SN por bisección entre 0 y 30. Si la capacidad inicial ya cubre el tránsito, se toma SN = 0.',
    r.SN1 == null ? 'Se calculan SN2 sobre E3 y SN3 sobre Mr (DAP-03 pp. 72–73).'
      : 'DAP-03 pp. 59–61 y 64. Los módulos de apoyo son E2, E3 y Mr en ese orden. Para la subrasante solo se estima Mr por CBR cuando CBR < 10.',
    'DAP-03 pp. 72–73 y 77. Se descuenta el aporte real de cada capa adoptada. La carpeta y la base respetan los mínimos de tabla para W18 y la subbase usa el mínimo del proyecto.',
  ], [...filasFlexible(r), ...filas], 'SNtotal ' + num(r.SNtotal) + (r.SNtotal >= r.SN3 - 1e-9 ? ' ≥ ' : ' < ') + 'SN3 ' + num(r.SN3) + ' (DAP-03 p. 72–73).');
}

module.exports = { capas, filasFlexible, memoriaFlexibleHtml };
