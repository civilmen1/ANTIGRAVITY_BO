const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['diseno', 'Diseño de la mezcla', 'Cemento, agua, arena y grava por m³ y por bolsa, con las tres reglas de resistencia media'],
  ['catalogo', 'Tabla H-10 a H-35', 'Los hormigones H-10, 15, 17, 20, 21, 25, 28, 30 y 35 con sus materiales'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Mezclas', entregables: ['Memoria', 'CSV'] }));
const TRAZOS = {
  diseno: 'M2 7 H22 L18 18 H6 Z M6 11 H18 M10 7 L16 2 M8 18 V22 M16 18 V22',
  catalogo: 'M2 4 H22 V20 H2 Z M2 9 H22 M2 14 H22 M9 4 V20 M16 9 V20',
};
module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
