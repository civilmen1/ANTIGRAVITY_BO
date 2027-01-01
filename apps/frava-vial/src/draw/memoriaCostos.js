const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('./documentoVial');
const { procedencia, tituloOrigen } = require('../ui/datosCostos');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: false, subtitulo: 'Drenaje vial · Costo del ciclo de vida',
  descripcion: origen => tituloOrigen(origen) + ' · ' + procedencia(origen),
  recomendacion: 'Programar la limpieza de sedimentos y basura y la inspección después de crecidas. Revisar la protección contra socavación en la salida y reparar juntas y grietas.',
  documento: (datos, opciones) => documentoHtml({ ...opciones, app: 'Vial', prefijo: 'FV',
    meta: { ...datos, proyecto: datos?.proyecto || 'Drenaje vial', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
