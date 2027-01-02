const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['panel', 'Panel sobre vigas o muros', 'Momentos por coeficientes (Método 3), armado, cortante y cargas a las vigas'],
  ['directo', 'Losa sin vigas', 'Momento estático y su reparto por el método directo'],
  ['sinVigas', 'Losa sin vigas: armado y punzonamiento', 'Diseño por franjas y transferencia de momento a las columnas', ['Memoria', 'Plano', 'DXF', 'Aceros']],
  ['unaDireccion', 'Losa maciza en una dirección', 'Tramo simple, continuo o en voladizo: armado por metro, cortante y espesor', ['Memoria', 'Plano', 'DXF', 'Aceros']],
  ['nervada', 'Losa nervada', 'Nervios vaciados en sitio: geometría, acero por nervio, cortante y loseta', ['Memoria', 'Plano', 'DXF', 'Aceros']],
  ['vigueta', 'Losa aligerada con vigueta pretensada', 'Series SOBOPRET, cortante, macizado y materiales', ['Memoria', 'Plano', 'DXF', 'Materiales']],
  ['plano', 'Plano del panel', 'Lámina de armado y planilla de aceros del panel sobre vigas o muros',
    ['Plano', 'DXF', 'Aceros']],
  ['costos', 'Comparación económica', 'Costo del ciclo de vida por m² de losa y sensibilidad a la tasa real', ['Memoria', 'CSV']],
].map(([id, titulo, descripcion, entregables = ['Memoria']]) => ({ id, titulo, descripcion, grupo: 'Losas', entregables }));

const TRAZOS = {
  costos: 'M2 3 V21 H22 M6 17 V11 M11 17 V6 M16 17 V9 M21 17 V4',
  sinVigas: 'M2 5 H22 V9 H2 Z M5 9 V20 H8 V9 M16 9 V20 H19 V9 M3 3 L5 9 M10 3 L8 9 M14 3 L16 9 M21 3 L19 9',
  unaDireccion: 'M2 6 H22 V10 H2 Z M4 10 V19 H7 V10 M17 10 V19 H20 V10 M9 15 H15 M13 13 L15 15 L13 17',
  nervada: 'M2 6 H22 V10 H20 V18 H17 V10 H14 V18 H10 V10 H7 V18 H4 V10 H2 Z',
  vigueta: 'M2 5 H22 V9 H2 Z M6 9 V17 H4 V19 H10 V17 H8 V9 M16 9 V17 H14 V19 H20 V17 H18 V9',
  plano: 'M2 4 H22 V20 H2 Z M6 6 V18 M10 6 V18 M14 6 V18 M4 9 H16 M4 14 H16 M18 16 H22',
  panel: 'M2 5 H22 V19 H2 Z M8 5 V19 M16 5 V19 M2 12 H22',
  directo: 'M2 6 H22 V9 H2 Z M5 9 V20 H8 V9 M16 9 V20 H19 V9',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
