const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcular, calcularSeccion } = require('./datos');
const { armadoViga, cortanteAlma } = require('../draw/acerosViga');

function calcularPlano(datos) {
  const { L, Mu, barras, Vu, fyt, ramas, ...seccion } = datos;
  const f = datos.forma ? calcularSeccion('flexionT', datos) : calcular('flexion', { ...seccion, Mu, barras });
  const { L: luz, Vu: corte } = valoresNumericos(datos, ['L', 'Vu']);
  let c;
  try {
    const base = datos.forma ? cortanteAlma(f, datos) : { ...seccion, Vu, fyt, ramas };
    c = calcular('cortante', base);
    return { f, c, luz, Vu: corte, armado: armadoViga(luz, f, c) };
  } catch (error) {
    return { f, c, luz, Vu: corte, error: error.message };
  }
}

module.exports = { calcularPlano };
