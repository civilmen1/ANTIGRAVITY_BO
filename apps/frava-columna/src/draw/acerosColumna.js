const { positivo } = require('../../../frava-agua/src/calc/tanque');

function errorObra({ altura, separacionEstribos }) {
  if (!positivo(altura) || !positivo(separacionEstribos)) {
    return 'La altura y la separación de estribos deben ser positivas.';
  }
}

function despiece({ datos: { b, h, armado }, altura, separacionEstribos }) {
  const error = errorObra({ altura, separacionEstribos });
  if (error) throw new Error(error);
  const { barrasX, barrasY, diametro, recubrimiento = 40, estribo = 10 } = armado;
  const cantidad = 2 * barrasX + 2 * (barrasY - 2);
  const estribos = Math.floor(altura * 1000 / separacionEstribos + 1e-9) + 1;
  const perimetro = 2 * (b + h - 4 * recubrimiento) / 1000;
  return { barrasX, barrasY, diametro, recubrimiento, estribo, cantidad, estribos, perimetro };
}

function acerosCsv(caso) {
  const { diametro, cantidad, estribo, estribos, perimetro } = despiece(caso);
  let total = 0;
  function fila(posicion, db, n, longitud) {
    const peso = n * longitud * Math.PI * (db / 1000) ** 2 / 4 * 7850;
    total += peso;
    return [posicion, db, n, longitud.toFixed(2), peso.toFixed(1)].join(',');
  }
  return ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    fila('Longitudinal', diametro, cantidad, caso.altura),
    fila('Estribo', estribo, estribos, perimetro),
    'Total,,,,' + total.toFixed(1), ''].join('\n');
}

module.exports = { errorObra, despiece, acerosCsv };
