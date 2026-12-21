const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['flexion', 'Flexión', 'Acero de tracción de una viga rectangular, ductilidad y fisuración'],
  ['cortante', 'Cortante', 'Estribos y su separación'],
  ['flecha', 'Flecha', 'Flecha inmediata y diferida de una viga simplemente apoyada'],
  ['plano', 'Plano de la viga', 'Lámina de armado y planilla de aceros con la sección de Flexión y Cortante', ['Plano', 'DXF', 'Aceros']],
].map(([id, titulo, descripcion, entregables = ['Memoria']]) => ({ id, titulo, descripcion, grupo: 'Vigas', entregables }));

const TRAZOS = {
  plano: 'M2 4 H22 V20 H2 Z M5 7 H10 V17 H5 Z M13 8 H19 M13 12 H19 M13 16 H19',
  flexion: 'M5 2 H19 V22 H5 Z M8 5 H16 V19 H8 Z M10 16 V17 M14 16 V17',
  cortante: 'M2 6 H22 V18 H2 Z M5 6 V18 M8 6 V18 M12 6 V18 M16 6 V18 M19 6 V18',
  flecha: 'M2 7 H22 M2 7 Q12 19 22 7 M12 2 V10 M9 7 L12 10 L15 7 M1 19 L4 15 L7 19 Z M17 19 L20 15 L23 19 Z',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
