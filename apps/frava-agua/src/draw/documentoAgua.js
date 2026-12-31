const { EXTRAS, encabezadosTabla } = require('../calc/tablaPuntos');
const documento = require('../../../frava-canal/src/draw/controlDocumento');
const { sinCeroNegativo } = require('./perfilAduccion');
const { expo } = require('../../app.json');

const { MATERIALES } = require('../calc/tuberias');
const { METODOS, UNIONES } = require('../calc/sanitario');
const { IDF, SUPERFICIES, CLIMA } = require('../calc/pluvial');

const num = (valor, precision) => sinCeroNegativo(documento.num(valor, precision));

const nombres = {
  ...Object.fromEntries(Object.entries(MATERIALES).map(([id, m]) => [id, m.nombre])),
  ...Object.fromEntries([...METODOS, ...UNIONES, ...IDF.map(c => [c.id, c.nombre]),
    ...CLIMA.map(([id, , nombre]) => [id, nombre]), ...SUPERFICIES.map(s => [s.id, s.nombre])]),
  hw: 'Hazen–Williams', dw: 'Darcy–Weisbach', ladera: 'Ladera', fondo: 'Fondo',
  tanque: 'Tanque', red: 'Red', auto: 'Automático', si: 'Sí', no: 'No',
  bajo: 'Bajo', alto: 'Alto', manual: 'Limpieza manual', mecanica: 'Limpieza mecánica',
  plasticoGoma: 'Unión de plástico o goma', propia: 'Ecuación propia',
  residencial: 'Residencial', comercial: 'Comercial', longitud: 'Por longitud', area: 'Por área',
  gravedad: 'Gravedad', bombeo: 'Bombeo', circular: 'Circular', rectangular: 'Rectangular',
  ventana: 'Ventana', reja: 'Reja', combinado: 'Combinado',
};
const nombreDato = valor => Object.hasOwn(nombres, valor) ? nombres[valor] : valor;

const PROYECTO_SANITARIO = 'Sistema de alcantarillado sanitario';

function metadatos(meta, proyecto = 'Sistema de agua potable') {
  return { ...meta, proyecto: meta.proyecto || proyecto, version: (typeof meta.version === 'string' && meta.version.trim()) || expo.version };
}

function documentoAgua({ meta, proyecto, diseno, ...datos }) {
  // Las láminas también usan los metadatos de este módulo.
  if (diseno) datos.detalle = (datos.detalle ?? '') + require('./figurasAgua').figurasAgua(...diseno);
  return documento.documentoHtml({ ...datos, app: 'Agua', prefijo: 'FA', meta: metadatos(meta, proyecto) });
}

function codigoDocumento(tipo, datos) {
  return documento.codigoDocumento(tipo, datos, 'FA');
}

function observaciones(avisos) {
  return '<h2>Observaciones</h2>' + (avisos.length
    ? `<ul>${avisos.map((aviso) => `<li>${documento.esc(aviso)}</li>`).join('')}</ul>`
    : '<p>Sin observaciones.</p>');
}

// Los Cuadros 1 usan 26 columnas en una hoja horizontal.
const CSS_CUADRO_1 = '@page{size:A4 landscape;margin:10mm} .cuadro-1 table{table-layout:auto} '
  + '.cuadro-1 th,.cuadro-1 td{font-size:8pt;padding:2px 1px;border-right:1px solid #ced6da;overflow-wrap:normal;word-break:normal} .cuadro-1 td{white-space:nowrap}';

function tabla(encabezados, filas) {
  const celda = (valor) => documento.esc(valor == null || String(valor).trim() === '' ? '—' : valor);
  return `<table><thead><tr>${encabezados.map((valor) => `<th scope="col">${celda(valor)}</th>`).join('')}</tr></thead>
    <tbody>${filas.map((fila) => `<tr>${encabezados.map((_, i) => `<td>${celda(fila[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function tablaTrazabilidad(items) {
  const html = documento.tablaTrazabilidad(items);
  if (items.some(({ estado }) => estado?.trim())) return html;
  return html.replace('<th>Estado</th>', '').replace(/<td class="">(?:—|\s*)<\/td><\/tr>/g, '</tr>');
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
    const dato = ingresado ? valor : defecto;
    const precision = unidad === 'mm' ? 2 : unidad === 'm' || /l\//i.test(unidad) ? 3 : 5;
    const visible = typeof dato === 'number' && !Number.isInteger(dato)
      ? num(dato, ingresado ? 'dato' : precision) : nombreDato(dato);
    return [nombre, visible, unidad,
      ingresado ? 'Ingresado' : defecto != null ? `Por defecto · ${cita}` : '—'];
  });
  return { tabla, generales };
}

module.exports = { ...documento, num, tablaTrazabilidad, nombreDato, documentoAgua, metadatos, codigoDocumento, observaciones, CSS_CUADRO_1, tabla, seccionEntrada, entradaMemoria, PROYECTO_SANITARIO };
