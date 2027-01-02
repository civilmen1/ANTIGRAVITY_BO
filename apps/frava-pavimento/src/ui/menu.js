const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [
  ['transito', 'Tránsito de diseño', 'Ejes equivalentes W18 desde el aforo por tipo de vehículo (AASHTO 93)'],
  ['flexible', 'Pavimento flexible', 'Número estructural y espesores por capas (AASHTO 93)'],
  ['mecanicista', 'Flexible mecanicista', 'Fatiga y ahuellamiento por capas elásticas (DAP-06)'],
  ['rigido', 'Pavimento rígido', 'Espesor de losa con k compuesto y pérdida de soporte (AASHTO 93)'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Pavimentos', entregables: id === 'transito'
  ? ['Memoria'] : ['Memoria', 'Plano', 'DXF', 'Civil 3D'] }));

OBRAS.push({ id: 'pca', titulo: 'Rígido PCA 1984', grupo: 'Pavimentos',
  descripcion: 'Espesor por fatiga y erosión con los pesos de los ejes', entregables: ['Memoria', 'CSV'] });

OBRAS.push({ id: 'costos', titulo: 'Comparación económica', grupo: 'Pavimentos',
  descripcion: 'Costo del ciclo de vida y sensibilidad a la tasa real', entregables: ['Memoria', 'CSV'] });

OBRAS.push(...[
  ['losa', 'Esfuerzos en la losa', 'Carga en esquina, interior y borde (Westergaard), alabeo térmico y fatiga'],
  ['juntas', 'Juntas transversales', 'Longitud máxima de losa, abertura de la junta y tracción por fricción'],
  ['pasadores', 'Pasadores', 'Diámetro y longitud por espesor, reparto de la carga y esfuerzo portante'],
  ['amarre', 'Barras de amarre', 'Acero, separación y longitud en la junta longitudinal'],
].map(([id, titulo, descripcion]) => ({ id, titulo, descripcion, grupo: 'Losa de hormigón', entregables: ['Memoria'] })));

// La pantalla de juntas reúne la memoria y la lámina en dos vistas independientes.
const laminaJuntas = {
  id: 'laminaJuntas', titulo: 'Lámina de juntas', grupo: 'Losa de hormigón',
  descripcion: 'Planta, detalles de las juntas y acero por kilómetro de calzada',
  entregables: ['Plano', 'DXF', 'Planilla'],
};
const juntas = OBRAS.find(obra => obra.id === 'juntas');
juntas.descripcion += '. Incluye acceso a la lámina de juntas y su planilla.';
juntas.vistas = [laminaJuntas];

OBRAS.push({ id: 'piso', titulo: 'Piso con macrofibra', grupo: 'Pisos industriales',
  descripcion: 'Estanterías, montacargas y apilado sobre losa apoyada en el suelo', entregables: ['Memoria', 'CSV'] });

const TRAZOS = {
  mecanicista: 'M2 12 H22 M2 17 H22 M2 22 H22 M4 2 V9 L2 7 M4 9 L6 7 M18 2 V9 L16 7 M18 9 L20 7',
  costos: 'M2 3 V21 H22 M6 17 V11 M11 17 V6 M16 17 V9 M21 17 V4',
  piso: 'M2 15 H22 V20 H2 Z M5 3 V12 M2 9 L5 12 L8 9 M19 3 V12 M16 9 L19 12 L22 9 M12 15 V20',
  pca: 'M2 4 V20 H22 M5 5 L9 13 L14 16 L21 17 M5 9 L10 11 L15 14 L21 15',
  transito: 'M2 17 V6 H14 V17 M14 10 H19 L22 14 V17 H2 M5 19 H8 M16 19 H19',
  flexible: 'M2 7 L12 3 L22 7 L12 11 Z M2 12 L12 16 L22 12 M2 17 L12 21 L22 17',
  rigido: 'M2 6 H11 V15 H2 Z M13 6 H22 V15 H13 Z M2 19 H22 M7 11 H17',
  losa: 'M2 14 H22 V19 H2 Z M12 2 V11 M8 7 L12 11 L16 7',
  juntas: 'M2 4 H10 V20 H2 Z M14 4 H22 V20 H14 Z',
  pasadores: 'M12 2 V22 M5 5 H19 M5 12 H19 M5 19 H19',
  amarre: 'M2 12 H22 M6 4 V20 M12 4 V20 M18 4 V20',
};

module.exports = { OBRAS, laminaJuntas, TRAZOS, ...crearMenu(OBRAS) };
