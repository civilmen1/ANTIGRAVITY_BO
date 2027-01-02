const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { tabla, documentoAgua } = require('./documentoAgua');
const { tituloOrigen, procedencia } = require('../ui/datosCostos');

const config = {
  tablaVial: (filas, encabezados) => tabla(encabezados, filas),
  espesores: false, subtitulo: 'Agua · Costo del ciclo de vida',
  descripcion: origen => tituloOrigen(origen) + ' · ' + procedencia(origen),
  recomendacion: 'Programar la limpieza y purga de la tubería, el mantenimiento de válvulas y cámaras, la detección de fugas y la limpieza de colectores.',
  documento: (meta = {}, opciones) => documentoAgua({ ...opciones, meta }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
