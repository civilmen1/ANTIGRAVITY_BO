const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [{
  id: 'cajon', titulo: 'Alcantarilla cajón',
  descripcion: 'Control de entrada y salida, sobrevertido y velocidad de salida (HDS-5, FHWA 2012)',
  grupo: 'Drenaje vial', entregables: ['Memoria'],
}, {
  id: 'estructura', titulo: 'Estructura del cajón',
  descripcion: 'Cargas, armadura, cortante, fisuración y presión sobre el suelo (AASHTO LRFD 2014)',
  grupo: 'Drenaje vial', entregables: ['Memoria'],
}, {
  id: 'cuneta', titulo: 'Cuneta de carretera',
  descripcion: 'Ancho de inundación, capacidad y longitud máxima (HEC-22, 4.ª ed., FHWA 2024)',
  grupo: 'Drenaje vial', entregables: ['Memoria'],
}, {
  id: 'costos', titulo: 'Comparación económica',
  descripcion: 'Compara el costo del ciclo de vida por metro de cajón o cuneta en valor presente.',
  grupo: 'Costos', entregables: ['Memoria', 'CSV', 'Excel'],
}];

const TRAZOS = {
  costos: 'M3 3 V21 H22 M7 17 V10 H10 V17 Z M14 17 V5 H17 V17 Z',
  cajon: 'M2 16 L6 5 H18 L22 16 M2 20 H22 M7 20 V10 H17 V20 M8 16 H16',
  estructura: 'M2 4 H22 V20 H2 Z M5 7 H10 V17 H5 Z M14 7 H19 V17 H14 Z',
  cuneta: 'M2 6 L9 19 L22 6 M6 13 H15',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
