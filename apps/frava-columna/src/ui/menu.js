const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['diagrama', 'Diagrama de interacción', 'Curva φPn–φMn de una columna rectangular o circular y sus puntos notables'],
  ['verificar', 'Verificar una columna', 'Carga axial con flexión en una o dos direcciones (Bresler)'],
  ['esbeltez', 'Esbeltez', 'Amplificación de momentos en pórticos sin desplazamiento lateral'],
  ['transversal', 'Refuerzo transversal', 'Diámetro y separación de estribos o paso y cuantía de la espiral'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Columnas',
  entregables: id === 'esbeltez' || id === 'transversal' ? ['Memoria'] : ['Memoria', 'Plano', 'DXF', 'Aceros'] }));

const TRAZOS = {
  diagrama: 'M3 2 V22 M2 16 H23 M3 5 H10 Q30 13 3 21',
  verificar: 'M3 3 H19 V10 M3 3 V21 H11 M7 7 H8 M14 7 H15 M7 16 H8 M12 16 L16 20 L23 12',
  esbeltez: 'M4 3 H20 M4 21 H20 M9 3 Q17 12 9 21 M13 3 Q21 12 13 21',
  transversal: 'M5 2 V22 M19 2 V22 M3 5 H21 M3 12 H21 M3 19 H21',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
