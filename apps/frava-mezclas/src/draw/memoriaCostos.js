const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { procedencia, tituloOrigen } = require('../ui/datosCostos');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: false, subtitulo: 'Mezclas · Costo del ciclo de vida',
  descripcion: origen => tituloOrigen(origen) + ' · ' + procedencia(origen),
  recomendacion: 'Preparar una mezcla de prueba en laboratorio con los materiales de obra. Controlar la humedad de los áridos, el curado del hormigón o la compactación de la mezcla asfáltica. Verificar el desempeño con probetas de control.',
  documento: (datos, opciones) => documentoHtml({ app: 'Mezclas', prefijo: 'FMZ', ...opciones,
    meta: { ...datos, proyecto: datos?.proyecto || 'Mezclas', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
