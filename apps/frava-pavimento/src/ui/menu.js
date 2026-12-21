const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['transito', 'Tránsito de diseño', 'Ejes equivalentes W18 desde el aforo por tipo de vehículo (AASHTO 93)'],
  ['flexible', 'Pavimento flexible', 'Número estructural y espesores por capas (AASHTO 93)'],
  ['rigido', 'Pavimento rígido', 'Espesor de losa con k compuesto y pérdida de soporte (AASHTO 93)'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Pavimentos', entregables: id === 'transito'
  ? ['Memoria'] : ['Memoria', 'Plano', 'DXF', 'Civil 3D'] }));

const TRAZOS = {
  transito: 'M2 17 V6 H14 V17 M14 10 H19 L22 14 V17 H2 M5 19 H8 M16 19 H19',
  flexible: 'M2 7 L12 3 L22 7 L12 11 Z M2 12 L12 16 L22 12 M2 17 L12 21 L22 17',
  rigido: 'M2 6 H11 V15 H2 Z M13 6 H22 V15 H13 Z M2 19 H22 M7 11 H17',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
