const { crearMenu } = require('../../../frava-canal/src/ui/menu');

const OBRAS = [{
  id: 'captacion',
  titulo: 'Captación',
  descripcion: 'Vertientes de ladera y fondo, tomas lateral y tirolesa (NB 689 y Reglamento de captación)',
  grupo: 'Agua potable',
  entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
}, {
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
}, {
  id: 'bombeo',
  titulo: 'Estación de bombeo',
  descripcion: 'Succión e impulsión, punto de operación, potencia, ariete y costo de energía (NB 689).',
  grupo: 'Agua potable',
  entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
}, {
  id: 'tanque',
  titulo: 'Tanque de almacenamiento',
  descripcion: 'Volúmenes de regulación, incendio y reserva, dimensiones y tuberías (NB 689)',
  grupo: 'Agua potable',
  entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
}, {
  id: 'rompePresion',
  titulo: 'Cámara rompe-presión',
  descripcion: 'Dimensiona la cámara con vertedero sumergido (Reglamento NB 689)',
  grupo: 'Agua potable',
  entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
}, {
  id: 'camarasPurga',
  titulo: 'Cámaras de purga',
  descripcion: 'Dimensiona ventosas y purgas de lodos, verifica el vaciado y calcula las cantidades de hormigón.',
  grupo: 'Agua potable',
  entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
}, {
  id: 'red',
  titulo: 'Red de distribución',
  descripcion: 'Redes abiertas y cerradas (Hardy Cross), presiones, velocidades y archivo EPANET (NB 689)',
  grupo: 'Agua potable',
  entregables: ['Memoria', 'Planta', 'EPANET', 'DXF'],
}, {
  id: 'sanitario',
  titulo: 'Alcantarillado sanitario',
  descripcion: 'Caudales, colectores a sección parcial, tensión tractiva y cámaras (NB 688 2007)',
  grupo: 'Alcantarillado sanitario',
  entregables: ['Memoria', 'Planta', 'Perfil', 'DXF', 'SWMM', '3D'],
}, {
  id: 'pluvial',
  titulo: 'Drenaje pluvial',
  descripcion: 'Método racional, curvas IDF, tiempo de concentración y colectores (NB 688)',
  grupo: 'Drenaje pluvial',
  entregables: ['Memoria', 'Planta', 'Perfil', 'Curva IDF', 'DXF'],
}, {
  id: 'sumidero',
  titulo: 'Cunetas y sumideros',
  descripcion: 'Capacidad de cuneta (Izzard), tipo y espaciamiento de sumideros',
  grupo: 'Drenaje pluvial',
  entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
}, {
  id: 'costos',
  titulo: 'Comparación económica',
  descripcion: 'Compara el costo del ciclo de vida de la obra completa en valor presente.',
  grupo: 'Costos',
  entregables: ['Memoria', 'CSV', 'Excel'],
}];

module.exports = { OBRAS, ...crearMenu(OBRAS) };
