const { esc, CSS_BASE, codigoDocumento, cabecera, cuadroFirmas, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { expo } = require('../../app.json');
const { filasEntrada } = require('../ui/datos');

function tablaVial(filas, encabezados = ['Magnitud', 'Valor', 'Unidad'], clase = '') {
  const columnas = encabezados.map(t => `<th scope="col">${esc(t)}</th>`).join('');
  const cuerpo = filas.map(fila => `<tr>${encabezados.map((_, i) => `<td>${esc(fila[i])}</td>`).join('')}</tr>`).join('');
  return `<table class="${clase}"><thead><tr>${columnas}</tr></thead><tbody>${cuerpo}</tbody></table>`;
}

function documentoVial({ titulo, tipo, entrada, resultado, metodo, filas, curva, motivo }, datos = {}) {
  const meta = { ...datos, proyecto: datos.proyecto || 'Drenaje vial', version: datos.version || expo.version };
  const codigo = codigoDocumento(tipo, entrada).replace(/^FC-/, 'FV-');
  const encabezado = cabecera({ titulo, subtitulo: 'Drenaje vial', codigo, meta })
    .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Vial v');
  const { cumple, avisos, notas } = resultado;
  const mensajes = [...avisos, ...notas];
  const secciones = [
    ['Datos de entrada', tablaVial(filasEntrada(entrada))],
    ['Método y ecuaciones', metodo],
    ['Resultados', tablaVial(filas)],
    ...(curva ? [['Curva de desempeño', curva]] : []),
    ['Verificaciones', `<p class="${cumple ? 'ok' : 'no'}">${cumple ? 'Cumple' : 'No cumple'}. ${esc(motivo)}</p>`],
    ['Observaciones', mensajes.length ? `<ul>${mensajes.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p>Sin observaciones.</p>'],
  ];
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Vial v')
    .replace('<h2>8.', `<h2>${secciones.length + 1}.`);
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE} .desempeno{break-inside:avoid} td{overflow-wrap:anywhere}</style></head><body>
    ${encabezado}${secciones.map(([nombre, html], i) => `<h2>${i + 1}. ${nombre}</h2>${html}`).join('')}
    ${firmas}${pie(codigo, meta)}</body></html>`;
}

module.exports = { tablaVial, documentoVial };
