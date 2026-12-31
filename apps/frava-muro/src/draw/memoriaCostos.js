const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { procedencia, origenes } = require('../ui/configCostos');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: false, subtitulo: 'Contención y taludes · Costo del ciclo de vida',
  descripcion: tipo => origenes[tipo] + ' · Cantidades por metro de muro. ' + procedencia(tipo),
  recomendacion: 'Verificar el drenaje y las juntas, controlar la corrosión de la malla o del refuerzo y programar y presupuestar el mantenimiento del muro.',
  documento: (datos, opciones) => documentoHtml({ app: 'Muro', prefijo: 'FM', ...opciones,
    meta: { ...datos, proyecto: datos?.proyecto || 'Contención y taludes', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
