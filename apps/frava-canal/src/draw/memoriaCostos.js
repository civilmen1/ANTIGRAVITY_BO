const { memoriaCostosHtml } = require('../costos/memoriaCostos');
const { documentoHtml } = require('./controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { procedencia } = require('../ui/datosCostos');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: false, subtitulo: 'Canal de riego · Costo del ciclo de vida',
  descripcion: procedencia,
  recomendacion: 'Revisar las juntas y el drenaje del revestimiento. Controlar la vegetación y los sedimentos. Reparar grietas, roturas o daños por erosión.',
  documento: (datos, opciones) => documentoHtml({ ...opciones,
    meta: { ...datos, proyecto: datos?.proyecto || 'Canal de riego', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
