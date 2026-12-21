const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['panel', 'Panel sobre vigas o muros', 'Momentos por coeficientes (Método 3), armado, cortante y cargas a las vigas'],
  ['directo', 'Losa sin vigas', 'Momento estático y su reparto por el método directo'],
  ['plano', 'Plano del panel', 'Lámina de armado y planilla de aceros del panel sobre vigas o muros',
    ['Plano', 'DXF', 'Aceros']],
].map(([id, titulo, descripcion, entregables = ['Memoria']]) => ({ id, titulo, descripcion, grupo: 'Losas', entregables }));

const TRAZOS = {
  plano: 'M2 4 H22 V20 H2 Z M6 6 V18 M10 6 V18 M14 6 V18 M4 9 H16 M4 14 H16 M18 16 H22',
  panel: 'M2 5 H22 V19 H2 Z M8 5 V19 M16 5 V19 M2 12 H22',
  directo: 'M2 6 H22 V9 H2 Z M5 9 V20 H8 V9 M16 9 V20 H19 V9',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
