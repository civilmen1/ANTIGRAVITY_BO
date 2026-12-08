const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [{
  id: 'poblacion',
  titulo: 'Población y caudales',
  descripcion: 'Proyecta la población y calcula los caudales de diseño (NB 689).',
  grupo: 'Agua potable',
  entregables: ['Memoria'],
}, {
  id: 'aduccion',
  titulo: 'Aducción por gravedad',
  descripcion: 'Diámetro, línea piezométrica, presiones, cámaras rompe-presión y válvulas (NB 689).',
  grupo: 'Agua potable',
  entregables: ['Memoria', 'Perfil', 'DXF', '3D'],
}];

module.exports = { OBRAS, ...crearMenu(OBRAS) };
