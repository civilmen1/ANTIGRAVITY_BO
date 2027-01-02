const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['diagrama', 'Diagrama de interacción', 'Curva φPn–φMn de una columna rectangular o circular y sus puntos notables'],
  ['verificar', 'Verificar una columna', 'Carga axial con flexión en una o dos direcciones (Bresler)'],
  ['nudo', 'Nudo viga–columna', 'Columna fuerte–viga débil, cortante, confinamiento y anclaje en un plano del pórtico'],
  ['esbeltez', 'Esbeltez', 'Amplificación de momentos en pórticos sin desplazamiento lateral'],
  ['transversal', 'Refuerzo transversal', 'Diámetro y separación de estribos o paso y cuantía de la espiral'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Hormigón',
  entregables: id === 'esbeltez' || id === 'transversal' ? ['Memoria'] : ['Memoria', 'Plano', 'DXF', 'Aceros'] }));

const MENU = [...OBRAS,
  { id: 'acero-armada', titulo: 'Columna de acero armada', grupo: 'Acero', entregables: ['Memoria', 'Lámina', 'DXF', 'CSV'],
    descripcion: 'Cuatro angulares, dos canales, cajón de planchas o I soldada, con su celosía' },
  { id: 'madera', titulo: 'Columna de madera', grupo: 'Madera', entregables: ['Memoria', 'Lámina', 'DXF', 'CSV'],
    descripcion: 'Rectangular o circular, grupos A, B y C, con esfuerzos admisibles' },
  { id: 'costos', titulo: 'Comparación económica', grupo: 'Comparación', entregables: ['Memoria', 'CSV'],
    descripcion: 'Costo del ciclo de vida por columna y sensibilidad a la tasa real' },
];

const TRAZOS = {
  costos: 'M2 3 V21 H22 M6 17 V11 M11 17 V6 M16 17 V9 M21 17 V4',
  'acero-armada': 'M3 3 H21 M3 21 H21 M6 3 V21 L18 12 L6 3 M18 3 V21',
  madera: 'M3 3 H21 V21 H3 Z M7 7 Q18 4 17 13 Q15 20 7 16 Z M10 10 L13 13',
  diagrama: 'M3 2 V22 M2 16 H23 M3 5 H10 Q30 13 3 21',
  verificar: 'M3 3 H19 V10 M3 3 V21 H11 M7 7 H8 M14 7 H15 M7 16 H8 M12 16 L16 20 L23 12',
  nudo: 'M8 2 V22 M16 2 V22 M2 8 H22 M2 16 H22 M8 12 H16',
  esbeltez: 'M4 3 H20 M4 21 H20 M9 3 Q17 12 9 21 M13 3 Q21 12 13 21',
  transversal: 'M5 2 V22 M19 2 V22 M3 5 H21 M3 12 H21 M3 19 H21',
};

module.exports = { OBRAS, MENU, TRAZOS, ...crearMenu(MENU) };
