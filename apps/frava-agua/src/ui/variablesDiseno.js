const { INCREMENTO_DOTACION, K1 } = require('../calc/poblacion');

function variablesPoblacion({ rangoDotacion, rangoK2 }) {
  const variables = [
    { campo: 'd', min: INCREMENTO_DOTACION[0], max: INCREMENTO_DOTACION[1], paso: 0.01 },
    { campo: 'k1', min: K1[0], max: K1[1], paso: 0.01 },
  ];
  if (rangoDotacion) {
    const [min, max] = rangoDotacion;
    variables.unshift({ campo: 'Do', min, max, paso: 1 });
  }
  if (rangoK2) {
    const [max, min] = rangoK2;
    variables.push({ campo: 'k2', min, max, paso: 0.01 });
  }
  return variables;
}

module.exports = { variablesPoblacion };
