const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['flexion', 'Flexión', 'Acero de tracción de una viga rectangular, ductilidad y fisuración'],
  ['cortante', 'Cortante', 'Estribos y su separación'],
  ['flecha', 'Flecha', 'Flecha inmediata y diferida de una viga simplemente apoyada'],
  ['flexionT', 'Flexión en T, L y dos capas', 'Viga con losa, sección T aislada o rectangular con acero en dos capas'],
  ['flechaT', 'Flecha en T y en voladizo', 'Flecha de una sección T o L, y de un voladizo rectangular'],
  ['alternativas', 'Alternativas hasta 15 m', 'Tabla de soluciones por hormigón y sección para una luz y sus cargas'],
  ['plano', 'Plano de la viga', 'Lámina de armado y planilla de aceros para secciones rectangulares, T y L con una o dos capas', ['Plano', 'DXF', 'Aceros']],
  ['sismica', 'Viga de pórtico sísmico', 'Disipación moderada o especial, cortante y confinamiento', ['Memoria', 'Plano A3', 'DXF', '3D', 'Aceros']],
  ['torsion', 'Torsión, cortante y flexión', 'Sección maciza con torque de equilibrio o compatibilidad', ['Memoria', 'Plano A3', 'DXF', '3D', 'Aceros']],
].map(([id, titulo, descripcion, entregables = ['Memoria']]) => ({ id, titulo, descripcion, grupo: 'Vigas', entregables }));

const MENU = [...OBRAS,
  { id: 'costos', titulo: 'Comparación económica', grupo: 'Vigas', entregables: ['Memoria', 'CSV'],
    descripcion: 'Costo del ciclo de vida por viga y sensibilidad a la tasa real' },
];

const TRAZOS = {
  torsion: 'M7 4 H17 V20 H7 Z M3 12 Q3 6 12 6 Q22 6 22 12 Q22 17 12 17 L15 14 M12 17 L15 20',
  costos: 'M2 3 V21 H22 M6 17 V11 M11 17 V6 M16 17 V9 M21 17 V4',
  sismica: 'M3 21 V4 H21 V21 M3 9 H21 M6 4 V9 M8 4 V9 M16 4 V9 M18 4 V9',
  flexionT: 'M2 3 H22 V8 H16 V21 H8 V8 H2 Z M11 18 H13 M11 15 H13',
  flechaT: 'M3 3 V21 M3 7 H22 M3 7 Q16 7 22 17 M19 15 L22 17 V13',
  alternativas: 'M2 4 H22 V20 H2 Z M2 9 H22 M2 14 H22 M9 4 V20',
  plano: 'M2 4 H22 V20 H2 Z M5 7 H10 V17 H5 Z M13 8 H19 M13 12 H19 M13 16 H19',
  flexion: 'M5 2 H19 V22 H5 Z M8 5 H16 V19 H8 Z M10 16 V17 M14 16 V17',
  cortante: 'M2 6 H22 V18 H2 Z M5 6 V18 M8 6 V18 M12 6 V18 M16 6 V18 M19 6 V18',
  flecha: 'M2 7 H22 M2 7 Q12 19 22 7 M12 2 V10 M9 7 L12 10 L15 7 M1 19 L4 15 L7 19 Z M17 19 L20 15 L23 19 Z',
};

module.exports = { OBRAS, MENU, TRAZOS, ...crearMenu(MENU) };
