const { controlCuantia } = require('../../../frava-canal/src/draw/cuantias');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');

function cuantiaAmarre({ diametro = 12.7, h }, { separacion, Ar }) {
  const As = areaBarra(diametro) / separacion;
  const colocada = As / (10000 * h), minima = Ar / (10000 * h);
  return { As, colocada, minima,
    fila: controlCuantia('barras de amarre', 'MAR p. 32', true, colocada, minima, colocada >= minima) };
}

const cuantiaRetraccion = r => 100 * r.aceroRetraccion / (1000 * r.h);

module.exports = { cuantiaAmarre, cuantiaRetraccion };
