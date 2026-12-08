const documento = require('../../../frava-canal/src/draw/controlDocumento');
const { expo } = require('../../app.json');

const PROYECTO_SANITARIO = 'Sistema de alcantarillado sanitario';

function metadatos(meta, proyecto = 'Sistema de agua potable') {
  return { ...meta, proyecto: meta.proyecto || proyecto, version: (typeof meta.version === 'string' && meta.version.trim()) || expo.version };
}

function cabecera({ meta, proyecto, ...datos }) {
  return documento.cabecera({ ...datos, meta: metadatos(meta, proyecto) })
    .replace('>FRAVA Canal v', '>FRAVA Agua v');
}

function cuadroFirmas(meta) {
  return documento.cuadroFirmas(metadatos(meta)).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Agua v');
}

function codigoDocumento(tipo, datos) {
  return documento.codigoDocumento(tipo, datos).replace(/^FC-/, 'FA-');
}

function numerarSecciones(html) {
  let numero = 0;
  return html.replace(/<h2>(?:\d+\. )?/g, () => `<h2>${++numero}. `);
}

function observaciones(avisos) {
  return '<h2>Observaciones</h2>' + (avisos.length
    ? `<ul>${avisos.map((aviso) => `<li>${documento.esc(aviso)}</li>`).join('')}</ul>`
    : '<p>Sin observaciones.</p>');
}

module.exports = { ...documento, cabecera, cuadroFirmas, codigoDocumento, numerarSecciones, observaciones, PROYECTO_SANITARIO };
