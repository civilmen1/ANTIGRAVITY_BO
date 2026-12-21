const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['verificar', 'Verificar una zapata', 'Presiones, cortante, punzonamiento, flexión y aplastamiento de una zapata dada'],
  ['dimensionar', 'Dimensionar una zapata', 'La menor zapata que cumple, por tanteo de 5 en 5 cm'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Cimentaciones', entregables: ['Memoria', 'Plano', 'DXF', 'Aceros'] }));

const TRAZOS = {
  verificar: 'M2 21 V15 H22 V21 Z M9 15 V3 H15 V15 M4 8 L7 11 L12 5',
  dimensionar: 'M2 16 V10 H22 V16 Z M9 10 V2 H15 V10 M2 19 V23 M22 19 V23 M2 21 H22',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
