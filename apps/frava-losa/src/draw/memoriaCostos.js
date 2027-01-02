const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { procedencia, tituloOrigen } = require('../ui/configCostos');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: false, subtitulo: 'Losas · Costo del ciclo de vida',
  descripcion: origen => tituloOrigen(origen) + ' · ' + procedencia(origen),
  recomendacion: 'Verificar el recubrimiento y el curado del hormigón. Prever impermeabilización donde haya humedad. Controlar las fisuras y las flechas en servicio. Programar el retiro de puntales según la resistencia alcanzada.',
  documento: (datos, opciones) => documentoHtml({ app: 'Losa', prefijo: 'FL', ...opciones,
    meta: { ...datos, proyecto: datos?.proyecto || 'Losas', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
