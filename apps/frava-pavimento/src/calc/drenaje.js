const { positivo } = require('../../../frava-agua/src/calc/tanque');

// DAP-03 pp. 70–71 y 75. iR en %, LR en metros y T50 en días.
function calcularDrenaje(datos) {
  const { porosidad, permeabilidad, bombeo, pendiente = 0, ancho } = datos ?? {};
  const errores = [], avisos = [];
  const salida = { ok: false, errores, avisos, notas: [], resultado: null };
  if (![porosidad, permeabilidad, bombeo, ancho].every(positivo) || porosidad > 1 || !Number.isFinite(pendiente)) {
    errores.push('Ingresa porosidad entre 0 y 1 (positiva), permeabilidad, bombeo y ancho positivos y pendiente numérica.');
    return salida;
  }
  if (porosidad > 0.15) avisos.push('La porosidad efectiva supera 0.15 (DAP-03 p. 71).');
  const iR = Math.hypot(bombeo, pendiente);
  const LR = ancho * iR / bombeo;
  const T50 = porosidad * LR / (2 * iR / 100 * permeabilidad);
  if (![iR, LR, T50].every(positivo)) {
    errores.push('Los datos de drenaje están fuera del rango numérico.');
    return salida;
  }
  const [, calidad] = [[2 / 24, 'Excelente'], [1, 'Buena'], [7, 'Aceptable'], [30, 'Mala'], [Infinity, 'Muy mala']]
    .find(([limite]) => T50 <= limite + 1e-12);
  return { ...salida, ok: true, resultado: { iR, LR, T50, calidad } };
}

module.exports = { calcularDrenaje };
