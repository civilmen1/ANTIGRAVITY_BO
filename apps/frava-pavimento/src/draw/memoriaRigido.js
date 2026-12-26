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
    'DAP-04 pp. 11 y 18. Se busca D por bisección entre 3 y 40 pulgadas y se contrasta la capacidad con el tránsito de diseño.',
    e.Ec == null && 'DAP-04 p. 31. Se estima Ec a partir de la resistencia a compresión en psi.',
    r.kInf != null && 'DAP-04 pp. 22–26. El apoyo con subbase se limita a 1500 pci. Solo se corrige por roca a menos de 10 pies.',
    r.kInf != null && 'DAP-04 p. 30. Se aplica la pérdida de soporte a la reacción corregida por roca cuando corresponde.',
    'DAP-04 p. 41. Se redondea hacia arriba a media pulgada y se verifica el intervalo de aplicación con el espesor requerido.',
  ], filasRigido(r), 'D requerido ' + (r.cumple ? 'dentro' : 'fuera') + ' del intervalo de 5–14 in (12.70–35.56 cm, DAP-04 p. 41).');
}

module.exports = { filasRigido, memoriaRigidoHtml };
