const { positivo } = require('../../../frava-agua/src/calc/tanque');

function errorObra({ altura, separacionEstribos }) {
  if (!positivo(altura) || !positivo(separacionEstribos)) {
    return 'La altura y la separación de estribos deben ser positivas.';
  }
}

function despiece({ datos, altura, separacionEstribos }) {
  const error = errorObra({ altura, separacionEstribos });
  if (error) throw new Error(error);
  const { b, h, D, armado } = datos;
  const { barrasX, barrasY, diametro, recubrimiento = 40, estribo = 10 } = armado;
  const circular = datos.seccion === 'circular';
  const espiral = circular && datos.refuerzoTransversal === 'espiral';
  const cantidad = circular ? armado.barras : 2 * barrasX + 2 * (barrasY - 2);
  const estribos = Math.floor(altura * 1000 / separacionEstribos + 1e-9) + 1;
  const perimetro = circular ? Math.PI * (D - 2 * recubrimiento - estribo) : 2 * (b + h - 4 * recubrimiento);
  // C.7.10.4.4: 1,5 vueltas de anclaje en cada extremo.
  const longitud = espiral ? (altura * 1000 / separacionEstribos + 3) * Math.hypot(perimetro, separacionEstribos)
    : perimetro;
  return { barrasX, barrasY, diametro, recubrimiento, estribo, cantidad, espiral,
    piezas: espiral ? 1 : estribos, longitud: longitud / 1000 };
}

function acerosCsv(caso) {
  const { diametro, cantidad, estribo, espiral, piezas, longitud } = despiece(caso);
  let total = 0;
  function fila(posicion, db, n, longitud) {
    const peso = n * longitud * Math.PI * (db / 1000) ** 2 / 4 * 7850;
    total += peso;
    return [posicion, db, n, longitud.toFixed(2), peso.toFixed(1)].join(',');
  }
  return ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    fila('Longitudinal', diametro, cantidad, caso.altura),
    fila(espiral ? 'Espiral' : 'Estribo', estribo, piezas, longitud),
    'Total,,,,' + total.toFixed(1), ''].join('\n');
}

module.exports = { errorObra, despiece, acerosCsv };
