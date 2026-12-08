const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [{
  id: 'poblacion',
  titulo: 'Población y caudales',
  descripcion: 'Proyecta la población y calcula los caudales de diseño (NB 689).',
  grupo: 'Agua potable',
  entregables: ['Memoria'],
}];

module.exports = { OBRAS, ...crearMenu(OBRAS) };
