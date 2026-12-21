const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [{
  id: 'cajon', titulo: 'Alcantarilla cajón',
  descripcion: 'Control de entrada y salida, sobrevertido y velocidad de salida (HDS-5, FHWA 2012)',
  grupo: 'Drenaje vial', entregables: ['Memoria'],
}, {
  id: 'cuneta', titulo: 'Cuneta de carretera',
  descripcion: 'Ancho de inundación, capacidad y longitud máxima (HEC-22, 4.ª ed., FHWA 2024)',
  grupo: 'Drenaje vial', entregables: ['Memoria'],
}];

const TRAZOS = {
  cajon: 'M2 16 L6 5 H18 L22 16 M2 20 H22 M7 20 V10 H17 V20 M8 16 H16',
  cuneta: 'M2 6 L9 19 L22 6 M6 13 H15',
};

module.exports = { OBRAS, TRAZOS, ...crearMenu(OBRAS) };
