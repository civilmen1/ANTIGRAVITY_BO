const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: true, subtitulo: 'Pavimentos · Costo del ciclo de vida',
  recomendacion: 'El nivel de servicio se toma del diseño técnico o de la declaración del proyectista. Verificar en obra el espesor y la compactación de cada capa, presupuestar la conservación y vincular los pagos al servicio verificado.',
  documento: (datos, opciones) => documentoHtml({ app: 'Pavimento', prefijo: 'FP', ...opciones,
    meta: { ...datos, proyecto: datos?.proyecto || 'Pavimentos', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
