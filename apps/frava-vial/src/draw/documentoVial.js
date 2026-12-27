const { disenoVial } = require('./graficasVial');
const { desarrolloVial } = require('./desarrolloVial');
const { esc, control, documentoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { expo } = require('../../app.json');
const { filasEntrada } = require('../ui/datos');

function tablaVial(filas, encabezados = ['Magnitud', 'Valor', 'Unidad'], clase = '') {
  const columnas = encabezados.map(t => `<th scope="col">${esc(t)}</th>`).join('');
  const cuerpo = filas.map(fila => `<tr>${encabezados.map((_, i) => {
    const numerica = i > 1 && /^[<>≤≥]?\s*[−+-]?\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(fila[i]);
    return `<td${numerica ? ' class="n"' : ''}>${esc(fila[i])}</td>`;
  }).join('')}</tr>`).join('');
  return `<table class="${clase}"><thead><tr>${columnas}</tr></thead><tbody>${cuerpo}</tbody></table>`;
}

function documentoVial({ otro, titulo, tipo, entrada, resultado, metodo, filas, curva, motivo, controles = [], generales = '', detalle = '', criterios = '' }, datos = {}) {
  const meta = { ...datos, proyecto: datos.proyecto || 'Drenaje vial', version: datos.version || expo.version };
  const { cumple, avisos, notas } = resultado;
  if (tipo === 'CUN') controles.push(control('Tirante · HEC-22, Ec. 5.2', resultado.y, entrada.h, 'm', cumple, false, 3));
  if (entrada.HWadm != null && tipo !== 'EST') controles.push(control('Carga de diseño · proyecto', resultado.HW, entrada.HWadm, 'm', cumple, false, 3));
  const html = documentoHtml({ app: 'Vial', prefijo: 'FV', tipo, entrada, titulo, subtitulo: 'Drenaje vial', meta,
    controles, avisos, notas, resumen: tipo === 'EST' ? filas.slice(0, 3) : tipo === 'CUN' ? filas.slice(0, 4) : [filas[0], filas[5], filas[7], filas[8]],
    secciones: `<h2>Datos de entrada</h2>${tipo === 'EST' ? '' : tablaVial(filasEntrada(entrada).map(([k,x,u]) => [k, typeof x === 'number' ? Number(x.toPrecision(6)) : x, u]))}${generales}
      <h2>Método y ecuaciones</h2>${metodo}${desarrolloVial(tipo, entrada, resultado)}
      <h2>${tipo === 'EST' ? 'Resultados · Cargas' : 'Resultados'}</h2>${tablaVial(filas)}${detalle}
      ${curva ? '<h2>Curva de desempeño</h2>' + curva : ''}`,
    detalle: `<p class="${cumple ? 'ok' : 'no'}">${cumple ? 'Cumple' : 'No cumple'}. ${esc(motivo)}</p>${criterios}` });
  const obra = { CAJ: 'cajon', EST: 'estructura', CUN: 'cuneta' }[tipo];
  return html.replace(/<h2>\d+\. Observaciones<\/h2>/, titulo => disenoVial(obra, entrada, resultado, otro) + titulo);
}

module.exports = { tablaVial, documentoVial };
