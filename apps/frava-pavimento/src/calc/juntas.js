const { enRango } = require('../../../frava-agua/src/calc/tanque');
const { salidaLosa, radioRigidez } = require('./losa');

function validarFriccion(gammaC, f, errores) {
  if (!enRango(gammaC, 20, 26)) errores.push('El peso unitario debe estar entre 20 y 26 kN/m³.');
  if (!enRango(f, 0.5, 3)) errores.push('La fricción f debe estar entre 0,5 y 3.');
}

function calcularJuntas(datos) {
  const { h, L, base = 'granular', alphaT = 10.8, dT, epsilon = 0.00045, gammaC = 22.5, f = 1.5 } = datos ?? {};
  const salida = salidaLosa(h);
  const { errores, avisos, notas } = salida;
  notas.push('La separación de juntas longitudinales y la relación largo/ancho no tienen criterio numérico en la fuente.');
  const l = radioRigidez(datos ?? {}, errores);
  validarFriccion(gammaC, f, errores);
  if (!enRango(L, 1.5, 9)) errores.push('L debe estar entre 1,5 y 9 m.');
  if (!['granular', 'estabilizada'].includes(base)) errores.push('La base debe ser granular o estabilizada.');
  if (!enRango(alphaT, 5, 14)) errores.push('alphaT debe estar entre 5 y 14 µm/m/°C.');
  if (!enRango(dT, 0, 60)) errores.push('dT debe estar entre 0 y 60 °C.');
  if (!enRango(epsilon, 0.0001, 0.001)) errores.push('La retracción debe estar entre 0,0001 y 0,001.');
  if (errores.length) return salida;

  // MAR pp. 29 y 37–40. Abertura en mm y tracción por fricción en kPa.
  const c = base === 'granular' ? 0.80 : 0.65;
  const deformacion = c * (alphaT * 1e-6 * dT + epsilon);
  const abertura = deformacion * L * 1000;
  const longitudMaxima = Math.min(5 * l, 4.5);
  const cumpleLongitud = L <= longitudMaxima + 1e-12;
  const trabazon = abertura <= 1 + 1e-12;
  if (!cumpleLongitud) avisos.push('La losa supera la longitud máxima entre juntas transversales.');
  if (!trabazon) avisos.push('La abertura supera 1 mm y se pierde la trabazón de agregados.');
  return { ...salida, ok: true, resultado: { l, relacion: L / l, longitudMaxima, cumpleLongitud, c,
    abertura, longitudPorAbertura: 0.001 / deformacion, friccion: L / 2 * gammaC * f, trabazon } };
}

module.exports = { calcularJuntas, validarFriccion };
