const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

const capas = ['carpeta', 'base', 'subbase'];
function filasFlexible(r) {
  return [
    ['Desviación normal Zr', num(r.Zr, 4)], ['Mr de subrasante', num(r.Mr), 'MPa'],
    ['Número estructural sobre la base SN1', num(r.SN1)],
    ['Número estructural sobre la subbase SN2', num(r.SN2)],
    ['Número estructural requerido SN3', num(r.SN3)],
    ['Número estructural adoptado', num(r.SNtotal)],
  ];
}

function memoriaFlexibleHtml(e, r, meta) {
  const filas = r.capas.flatMap(({ a, m, Dreq, D, SN }, i) => [
    ['Coeficiente de capa a' + (i + 1), num(a)], ['Drenaje m' + (i + 1), num(m)],
    ['Espesor requerido de ' + capas[i], num(Dreq, 1), 'cm'],
    ['Espesor de ' + capas[i] + ' D' + (i + 1), num(D, 1), 'cm'],
    ['Aporte SN' + (i + 1) + '*', num(SN)],
  ]);
  return documentoPavimento('flexible', e, r, meta, [
    'DAP-03 p. 42 y 53. log W18 = Zr·So + 9.36·log(SN+1) − 0.20 + log[(pi−pt)/2.7] / [0.40 + 1094/(SN+1)^5.19] + 2.32·log(Mr) − 8.07',
    e.CBR != null && 'DAP-03 p. 59. Mr = 1500·CBR para CBR < 10.',
    e.carpeta.a == null && 'DAP-03 p. 60. a1 = 0.40·log(E1/435000) + 0.44, limitado a 0.20–0.44.',
    e.base.CBR != null && 'DAP-03 p. 61. E2 = 4511·CBR^0.4189.',
    e.subbase.CBR != null && 'DAP-03 p. 64. E3 = 5229·CBR^0.2963.',
    e.base.a == null && 'DAP-03 p. 61. a2 = 0.249·log(E2) − 0.977.',
    e.subbase.a == null && 'DAP-03 p. 64. a3 = 0.227·log(E3) − 0.839.',
    'DAP-03 p. 72–73 y 77. Se resuelve SN1, SN2 y SN3 con E2, E3 y Mr. Di = max(0, SNi − Σ SN* anteriores)/(ai·mi). Se redondea hacia arriba y se aplican mínimos. SNi* = ai·mi·Di*. SNtotal = Σ SNi*.',
  ], [...filasFlexible(r), ...filas], 'SNtotal ' + num(r.SNtotal) + (r.cumple ? ' ≥ ' : ' < ') + 'SN3 ' + num(r.SN3) + ' (DAP-03 p. 72–73).');
}

module.exports = { capas, filasFlexible, memoriaFlexibleHtml };
