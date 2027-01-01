const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['verificar', 'Verificar una zapata', 'Presiones, cortante, punzonamiento, flexión y aplastamiento de una zapata dada'],
  ['dimensionar', 'Dimensionar una zapata', 'La menor zapata que cumple, por tanteo de 5 en 5 cm'],
  ['combinada', 'Zapata combinada', 'Dos columnas sobre una zapata rectangular: presiones, cortante, punzonamiento y armado'],
  ['medianera', 'Zapata medianera con viga de enlace', 'Reparto de cargas entre la zapata del lindero y la interior, viga y uniones'],
  ['corrida', 'Zapata corrida bajo muro', 'Zapata armada o simple para muros de hormigón o albañilería'],
  ['losaCimentacion', 'Losa de cimentación', 'Placa sobre resortes, asientos, punzonamiento y armado por fajas'],
  ['pilote', 'Capacidad del pilote', 'Fuste, punta, grupo y fricción negativa desde los estratos del suelo'],
  ['cabezal', 'Cabezal de pilotes', 'Reacciones de 2 a 9 pilotes en retícula, cortante, punzonamiento y armado del cabezal'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: ['pilote', 'cabezal'].includes(id) ? 'Pilotes' : 'Cimentaciones',
  entregables: id === 'pilote' ? ['Memoria', 'Plano', 'DXF', 'Materiales', 'CSV'] : ['Memoria', 'Plano', 'DXF', 'Aceros'] }));

OBRAS.push({ id: 'costos', titulo: 'Comparación económica', grupo: 'Cimentaciones',
  descripcion: 'Costo del ciclo de vida y sensibilidad a la tasa real', entregables: ['Memoria', 'CSV'] });

const TRAZOS = {
  losaCimentacion: 'M2 16 H22 V21 H2 Z M4 16 V4 H7 V16 M10 16 V4 H14 V16 M17 16 V4 H20 V16',
  costos: 'M2 3 V21 H22 M6 17 V11 M11 17 V6 M16 17 V9 M21 17 V4',
  corrida: 'M2 15 H22 V21 H2 Z M9 15 V3 H15 V15 M5 18 H19',
  medianera: 'M2 2 V22 M2 15 H9 V21 H2 M15 15 H22 V21 H15 Z M9 17 H15 M3 15 V4 H7 V15 M17 15 V4 H21 V15',
  pilote: 'M2 5 H22 M9 2 H15 V20 L12 23 L9 20 Z M2 11 H9 M15 11 H22 M2 17 H9 M15 17 H22',
  combinada: 'M2 15 H22 V21 H2 Z M3 15 V3 H8 V15 M16 15 V3 H21 V15',
  cabezal: 'M2 9 H22 V14 H2 Z M9 9 V2 H15 V9 M4 14 V22 H7 V14 M17 14 V22 H20 V14',
  verificar: 'M2 21 V15 H22 V21 Z M9 15 V3 H15 V15 M4 8 L7 11 L12 5',
  dimensionar: 'M2 16 V10 H22 V16 Z M9 10 V2 H15 V10 M2 19 V23 M22 19 V23 M2 21 H22',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
