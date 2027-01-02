// Las demás apps usan esta tabla sin cargar los cálculos y planos de Vial.
const { esc } = require('../../../frava-canal/src/draw/controlDocumento');

function tablaVial(filas, encabezados = ['Magnitud', 'Valor', 'Unidad'], clase = '') {
  const columnas = encabezados.map(t => `<th scope="col">${esc(t)}</th>`).join('');
  const cuerpo = filas.map(fila => `<tr>${encabezados.map((_, i) => {
    const numerica = i > 1 && /^[<>≤≥]?\s*[−+-]?\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(fila[i]);
    return `<td${numerica ? ' class="n"' : ''}>${esc(fila[i])}</td>`;
  }).join('')}</tr>`).join('');
  return `<table class="${clase}"><thead><tr>${columnas}</tr></thead><tbody>${cuerpo}</tbody></table>`;
}

module.exports = { tablaVial };
