const tablas = require('./tablasMetodo3');
const { enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');

function coeficientesMetodo3(m, caso) {
  exigir(Number.isInteger(caso) && enRango(caso, 1, 9), 'El caso de bordes debe ser un entero de 1 a 9.');
  exigir(enRango(m, 0.5, 1), 'Con la/lb menor que 0,5 la losa trabaja en una dirección.');

  // Ficha §8.3. Interpolación lineal entre filas cada 0,05, criterio de la app.
  const posicion = m * 20;
  const inferior = Math.floor(posicion);
  const superior = Math.ceil(posicion);
  function valor(tabla, dir) {
    const filas = tablas['C.13.9-' + tabla];
    const v0 = filas[inferior / 20][dir][caso - 1];
    if (v0 === null || inferior === superior) return v0;
    const v1 = filas[superior / 20][dir][caso - 1];
    return v0 + (v1 - v0) * (posicion - inferior);
  }
  return {
    CaNeg: valor(1, 'a'), CbNeg: valor(1, 'b'),
    CaPosD: valor(2, 'a'), CbPosD: valor(2, 'b'),
    CaPosL: valor(3, 'a'), CbPosL: valor(3, 'b'),
    qa: valor(4, 'a'), qb: valor(4, 'b'),
  };
}

module.exports = { coeficientesMetodo3 };
