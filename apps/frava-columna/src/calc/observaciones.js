const norma = 'ACI 318-08, según el texto de NSR-10 Título C';

function conObservaciones(caso, esbeltez = false, seccion) {
  const { resultado: r, notas, avisos } = caso;
  notas.push('Norma: ' + norma + '.');
  if (esbeltez) {
    notas.push('Solo pórticos sin desplazamiento lateral (C.10.10.6).');
    if (r?.delta > 1.4) avisos.push('El factor δ supera 1,4 (C.10.10.2.1).');
  } else {
    notas.push('factorPnMax y cuantiaMax son parámetros de norma editables; la memoria imprime el valor usado.',
      'No se descuenta el hormigón desplazado por las barras comprimidas.');
    if (seccion === 'circular') {
      notas.push('Barras iguales repartidas en un círculo, con una barra en la fibra más comprimida; con pocas barras la resistencia cambia algo según el giro del armado.');
      if (r?.Mu !== undefined) notas.push('En la sección circular los momentos en X y en Y se componen en uno solo.');
    }
    if (r && !r.cumpleCuantia) avisos.push('La cuantía de acero está fuera de los límites aplicados.');
    if (r?.relacion > 1) avisos.push('Pu es mayor que la resistencia axial de diseño φPn.');
  }
  return caso;
}

module.exports = { norma, conObservaciones };
