const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { procedencia, origenes } = require('../ui/configCostos');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: false, subtitulo: 'Cimentaciones · Costo del ciclo de vida',
  descripcion: tipo => origenes[tipo] + ' · Cantidades por cimentación. ' + procedencia(tipo),
  recomendacion: 'Verificar en obra el suelo de fundación, la presencia de agua y el recubrimiento del acero. Controlar los asentamientos y revisar los resultados de los ensayos de pilotes.',
  documento: (datos, opciones) => documentoHtml({ app: 'Zapata', prefijo: 'FZ', ...opciones,
    meta: { ...datos, proyecto: datos?.proyecto || 'Cimentaciones', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
