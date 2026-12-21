const { enRango } = require('../../../frava-agua/src/calc/tanque');
const { espesorAdoptado } = require('./aashto93');
const { salidaLosa, redondearPar } = require('./losa');
const { validarFriccion } = require('./juntas');

// FHWA T5040.30, MAR p. 35. Longitud (m) por fy (MPa) y diámetro (mm).
const FHWA = {
  276: { 12.7: 0.61, 15.9: 0.76 },
  414: { 12.7: 0.81, 15.9: 1.02 },
};

function calcularAmarre(datos) {
  const { h, W, diametro = 12.7, fy = 414, gammaC = 22.5, f = 1.5, factorFr = 0.75 } = datos ?? {};
  const salida = salidaLosa(h);
  const { errores, notas } = salida;
  notas.push('El esfuerzo de trabajo del acero va de 0,67 a 0,75 de fy según la fuente; por omisión 0,75.',
    'Ninguna barra debe quedar a menos de 40 cm de una junta transversal.');
  validarFriccion(gammaC, f, errores);
  if (!enRango(W, 1, 12)) errores.push('W debe estar entre 1 y 12 m.');
  if (!enRango(diametro, 8, 25)) errores.push('El diámetro debe estar entre 8 y 25 mm.');
  if (!enRango(fy, 200, 550)) errores.push('fy debe estar entre 200 y 550 MPa.');
  if (!enRango(factorFr, 0.67 - 1e-9, 0.75 + 1e-9)) errores.push('El factor de fy debe estar entre 0,67 y 0,75.');
  if (errores.length) return salida;

  // MAR pp. 32–36. Tracción en kN/m, acero en mm²/m y adherencia en kPa.
  const traccion = h * W * gammaC * f;
  const Ar = traccion * 1000 / (factorFr * fy);
  const separacionCalculada = Math.PI * diametro ** 2 / (4 * Ar);
  const separacion = Math.min(1.20, Math.floor(separacionCalculada / 0.05 + 1e-9) * 0.05);
  if (separacion < 0.20) {
    errores.push('La barra es demasiado delgada para una separación de al menos 0,20 m.');
    return salida;
  }
  const fuerzaPorPerimetro = 2 * traccion * separacion / (Math.PI * diametro / 1000);
  const longitudAdherencia = fuerzaPorPerimetro / 2400;
  const longitudFHWA = FHWA[redondearPar(fy)]?.[diametro.toFixed(1)] ?? null;
  const longitud = espesorAdoptado(longitudAdherencia, 0.05, longitudFHWA ?? 0);
  return { ...salida, ok: true, resultado: { traccion, Ar, separacionCalculada, separacion,
    longitudAdherencia, longitudFHWA, longitud, adherencia: fuerzaPorPerimetro / longitud } };
}

module.exports = { calcularAmarre };
