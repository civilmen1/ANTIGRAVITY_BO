const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['verificar', 'Verificar una zapata', 'Presiones, cortante, punzonamiento, flexión y aplastamiento de una zapata dada'],
  ['dimensionar', 'Dimensionar una zapata', 'La menor zapata que cumple, por tanteo de 5 en 5 cm'],
  ['combinada', 'Zapata combinada', 'Dos columnas sobre una zapata rectangular: presiones, cortante, punzonamiento y armado', ['Memoria']],
  ['cabezal', 'Cabezal de pilotes', 'Reacciones de 2 a 9 pilotes en retícula, cortante, punzonamiento y armado del cabezal', ['Memoria']],
].map(([id, titulo, descripcion, entregables]) => ({ id, titulo, descripcion, grupo: 'Cimentaciones', entregables: entregables ?? ['Memoria', 'Plano', 'DXF', 'Aceros'] }));

const TRAZOS = {
  combinada: 'M2 15 H22 V21 H2 Z M3 15 V3 H8 V15 M16 15 V3 H21 V15',
  cabezal: 'M2 9 H22 V14 H2 Z M9 9 V2 H15 V9 M4 14 V22 H7 V14 M17 14 V22 H20 V14',
  verificar: 'M2 21 V15 H22 V21 Z M9 15 V3 H15 V15 M4 8 L7 11 L12 5',
  dimensionar: 'M2 16 V10 H22 V16 Z M9 10 V2 H15 V10 M2 19 V23 M22 19 V23 M2 21 H22',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
