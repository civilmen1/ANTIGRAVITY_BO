const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

function filasRigido(r) {
  return [
    ['Desviación normal Zr', num(r.Zr, 4)],
    ['Módulo elástico del concreto Ec', num(r.Ec, 0), 'MPa'],
    r.kInf != null && ['Reacción k∞', num(r.kInf, 1), 'MPa/m'],
    r.kRf != null && ['Reacción krf', num(r.kRf, 1), 'MPa/m'],
    ['Módulo de reacción de diseño k', num(r.k, 1), 'MPa/m'],
    ['Espesor requerido de losa', num(r.Dreq, 1), 'cm'],
    ['Espesor adoptado de losa', num(r.D, 1), 'cm'],
  ].filter(Boolean);
}

function memoriaRigidoHtml(e, r, meta) {
  return documentoPavimento('rigido', e, r, meta, [
    'DAP-04 p. 11 y 18. log W18 = Zr·So + 7.35·log(D+1) − 0.06 + log[(pi−pt)/3] / [1 + 1.624·10^7/(D+1)^8.46] + (4.22−0.32·pt)·log{Sc·Cd·(D^0.75−1.132)/[215.63·J·(D^0.75−18.42/(Ec/k)^0.25)]}. k en pci.',
    e.fc != null && 'DAP-04 p. 31. Ec = 57000·√fc.',
    r.kInf != null && (e.subbase
      ? 'DAP-04 p. 24. x = ln DSB, y = ln ESB, z = ln Mr. ln k∞ = −2.807 + 0.1253x² + 1.062z + 0.1282xy − 0.4114x − 0.0581y − 0.1317xz. Máximo 1500 pci.'
      : 'DAP-04 p. 23. k∞ = Mr/19.4.'),
    r.kRf != null && 'DAP-04 p. 25–26. h = ln(profundidad de roca en pulgadas). ln krf = 5.303 + 0.071h·ln Mr + 1.366·ln k∞ − 0.9187h − 0.6837·ln Mr.',
    r.kInf != null && 'DAP-04 p. 30. K = ' + (r.kRf == null ? 'k∞' : 'krf') + '. Para LS = 0, 1, 2 o 3 se usa k = K, 0.8545·K^0.8363, 0.8414·K^0.6391 o 0.6801·K^0.5335, respectivamente.',
    'DAP-04 p. 41. D adoptado = 0.5·ceil(D requerido/0.5).',
  ], filasRigido(r), 'D requerido ' + (r.cumple ? 'dentro' : 'fuera') + ' del intervalo de 5–14 in (12.70–35.56 cm, DAP-04 p. 41).');
}

module.exports = { filasRigido, memoriaRigidoHtml };
