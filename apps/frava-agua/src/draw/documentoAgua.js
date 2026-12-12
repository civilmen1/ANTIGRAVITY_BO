const { EXTRAS, encabezadosTabla } = require('../calc/tablaPuntos');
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

// Los Cuadros 1 usan 26 columnas en una hoja horizontal.
const CSS_CUADRO_1 = '@page{size:A4 landscape;margin:10mm} .cuadro-1 table{table-layout:fixed} '
  + '.cuadro-1 th,.cuadro-1 td{font-size:8px;padding:2px;overflow-wrap:anywhere}';

function tabla(encabezados, filas) {
  const celda = (valor) => documento.esc(valor == null || String(valor).trim() === '' ? '—' : valor);
  return `<table><thead><tr>${encabezados.map((valor) => `<th scope="col">${celda(valor)}</th>`).join('')}</tr></thead>
    <tbody>${filas.map((fila) => `<tr>${encabezados.map((_, i) => `<td>${celda(fila[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function seccionEntrada(entrada) {
  const titulo = '<h2>Datos de entrada</h2>';
  if (!entrada) return titulo + '<p>Sin datos de entrada</p>';
  return titulo + tabla(entrada.tabla.encabezados, entrada.tabla.filas) + '<h3>Datos generales</h3>'
    + tabla(['Dato', 'Valor', 'Unidad', 'Origen'], entrada.generales);
}

function entradaMemoria(tipo, filas, datos, campos, inicial = {}) {
  const tabla = { encabezados: encabezadosTabla(EXTRAS[tipo]), filas };
  const generales = Object.entries(campos).map(([campo, [nombre, unidad, defecto, cita]]) => {
    const valor = datos[campo];
    const ingresado = valor != null && String(valor).trim() !== ''
      && (defecto == null || valor !== inicial[campo]);
    return [nombre, ingresado ? valor : defecto, unidad,
      ingresado ? 'Ingresado' : defecto != null ? `Por defecto · ${cita}` : '—'];
  });
  return { tabla, generales };
}

module.exports = { ...documento, cabecera, cuadroFirmas, codigoDocumento, numerarSecciones, observaciones, CSS_CUADRO_1, tabla, seccionEntrada, entradaMemoria, PROYECTO_SANITARIO };
