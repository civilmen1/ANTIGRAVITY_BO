const { memoriaCostosHtml } = require('../../../frava-canal/src/costos/memoriaCostos');
const { documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { procedencia, origenes } = require('../ui/configCostos');
const { expo } = require('../../app.json');

const config = {
  tablaVial, espesores: false, subtitulo: 'Columnas · Costo del ciclo de vida',
  descripcion: origen => origenes[origen] + ' · ' + procedencia(origen),
  recomendacion: 'Verificar el recubrimiento y el curado del hormigón. Prevenir la corrosión del acero y programar el mantenimiento de la pintura. Proteger la madera de la humedad y los insectos. Revisar la protección contra el fuego de cada alternativa.',
  documento: (datos, opciones) => documentoHtml({ app: 'Columna', prefijo: 'FC', ...opciones,
    meta: { ...datos, proyecto: datos?.proyecto || 'Columnas', version: expo.version } }),
};
module.exports = { memoriaCostosHtml: (d, r, meta) => memoriaCostosHtml(d, r, meta, config) };
