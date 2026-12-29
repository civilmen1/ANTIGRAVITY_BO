const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

function filasRigido(r) {
  return [
    ['Desviación normal Zr', num(r.Zr, 4)],
    ['Módulo elástico del concreto Ec', num(r.Ec, 0), 'MPa'],
    ['S’c de diseño', num(r.Sc), 'MPa'],
    r.estaciones && ['Daño relativo medio ur', num(r.urMedio, 2)],
    r.estaciones && ['Reacción efectiva k', num(r.kEfectivo, 1), 'MPa/m'],
    r.kInf != null && ['Reacción k∞', num(r.kInf, 1), 'MPa/m'],
    r.kRf != null && ['Reacción krf', num(r.kRf, 1), 'MPa/m'],
    ['Módulo de reacción de diseño k', num(r.k, 1), 'MPa/m'],
    ['Espesor requerido de losa', num(r.Dreq, 1), 'cm'],
    ['Espesor adoptado de losa', num(r.D, 1), 'cm'],
  ].filter(Boolean);
}

function memoriaRigidoHtml(e, r, meta) {
  return documentoPavimento('rigido', e, r, meta, [
    r.estaciones && 'DAP-04 p. 27. Se prueba cada media pulgada de 3 a 40 in. Se adopta la primera losa que cubre el espesor requerido con su reacción efectiva y pérdida de soporte.',
    'DAP-04 pp. 11 y 18. Se busca D por bisección entre 3 y 40 pulgadas y se contrasta la capacidad con el tránsito de diseño.',
    e.Ec == null && 'DAP-04 p. 31. Se estima Ec a partir de la resistencia a compresión en psi.',
    (r.kInf != null || r.estaciones) && 'DAP-04 pp. 22–26. El apoyo con subbase se limita a 1500 pci. Solo se corrige por roca a menos de 10 pies.',
    (r.kInf != null || r.estaciones) && 'DAP-04 p. 30. Se aplica la pérdida de soporte a la reacción corregida por roca cuando corresponde.',
    'DAP-04 p. 41. Se redondea hacia arriba a media pulgada y se verifica el intervalo de aplicación con el espesor requerido.',
  ], filasRigido(r), 'D requerido ' + (r.Dreq >= 12.7 && r.Dreq <= 35.56 ? 'dentro' : 'fuera') + ' del intervalo de 5–14 in (12.70–35.56 cm, DAP-04 p. 41).');
}

module.exports = { filasRigido, memoriaRigidoHtml };
