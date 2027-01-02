const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['voladizo', 'Muro en voladizo', 'Estabilidad de un muro de hormigón armado, estática y con sismo'],
  ['armado', 'Armado del muro en voladizo', 'Acero de la pantalla, la puntera y el talón con cargas mayoradas'],
  ['gravedad', 'Muro de gravedad', 'Estabilidad de un muro de hormigón ciclópeo o mampostería'],
  ['gavion', 'Muro de gaviones', 'Estabilidad exterior y de cada junta entre hiladas'],
  ['talud', 'Estabilidad de taludes', 'Círculo crítico por Bishop simplificado, estático y con sismo'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Contención y taludes', entregables: ['Memoria', 'Plano', 'DXF', ...(id === 'armado' ? ['Aceros'] : [])] }));

OBRAS.push({ id: 'costos', titulo: 'Comparación económica', grupo: 'Contención y taludes',
  descripcion: 'Costo del ciclo de vida y sensibilidad a la tasa real', entregables: ['Memoria', 'CSV'] });

const TRAZOS = {
  costos: 'M2 3 V21 H22 M6 17 V11 M11 17 V6 M16 17 V9 M21 17 V4',
  voladizo: 'M2 21 V18 H7 L9 3 H11 V18 H22 V21 Z M11 6 H22 M11 10 H17 M11 14 H17',
  armado: 'M2 21 V17 H6 L8 3 H13 V17 H22 V21 Z M10 5 V19 H4 M12 19 H20',
  gravedad: 'M3 21 L10 3 H15 L19 21 Z M16 7 H22 M17 12 H22 M18 17 H22',
  gavion: 'M2 21 V15 H20 V21 Z M6 15 V9 H20 V15 M11 9 V3 H20 V9 M11 15 V21 M14 9 V15',
  talud: 'M1 19 H6 L16 6 H23 M3 19 Q19 24 21 6 M7 3 L15 17',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
