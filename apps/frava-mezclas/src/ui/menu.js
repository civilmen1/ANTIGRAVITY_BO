const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['diseno', 'Diseño de la mezcla', 'Cemento, agua, arena y grava por m³ y por bolsa, con las tres reglas de resistencia media'],
  ['catalogo', 'Tabla H-10 a H-35', 'Los hormigones H-10, 15, 17, 20, 21, 25, 28, 30 y 35 con sus materiales'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Mezclas', entregables: ['Memoria', 'CSV'] }));
OBRAS.push({ id: 'asfalto', titulo: 'Mezcla asfáltica en caliente · Marshall', grupo: 'Mezclas asfálticas',
  descripcion: 'Determina el contenido óptimo de asfalto y verifica los ensayos de laboratorio.', entregables: ['Memoria', 'CSV'] });
OBRAS.push({ id: 'costos', titulo: 'Comparación económica', grupo: 'Costos',
  descripcion: 'Compara el costo del ciclo de vida por m³ de mezcla y la sensibilidad a la tasa real.',
  entregables: ['Memoria', 'CSV', 'Excel'] });
const TRAZOS = {
  costos: 'M3 3 V21 H22 M7 17 V10 H10 V17 Z M14 17 V5 H17 V17 Z',
  asfalto: 'M8 2 L2 22 H22 L16 2 Z M12 4 V8 M12 11 V15 M12 18 V21',
  diseno: 'M2 7 H22 L18 18 H6 Z M6 11 H18 M10 7 L16 2 M8 18 V22 M16 18 V22',
  catalogo: 'M2 4 H22 V20 H2 Z M2 9 H22 M2 14 H22 M9 4 V20 M16 9 V20',
};
module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
