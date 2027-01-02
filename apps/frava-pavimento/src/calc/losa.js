const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');

// Para cantidades positivas, los empates se redondean al entero par.
function redondearPar(valor) {
  const entero = Math.floor(valor);
  return valor - entero === 0.5 && entero % 2 === 0 ? entero : Math.round(valor);
}

function salidaLosa(h) {
  const errores = [];
  if (!enRango(h, 0.10, 0.45)) errores.push('El espesor h debe estar entre 0,10 y 0,45 m.');
  const notas = ['Métodos de análisis de pavimentos rígidos (Westergaard, Bradbury, Friberg, PCA y FHWA), según las láminas de curso de la biblioteca del proyecto'];
  return { ok: false, errores, avisos: [], notas, resultado: null };
}

// MAR pp. 13–15. Convertir E de GPa a kPa y k de MN/m³ a kN/m³.
function radioRigidez({ h, E = 28, nu = 0.15, k }, errores) {
  if (!enRango(E, 10, 50)) errores.push('E debe estar entre 10 y 50 GPa.');
  if (!positivo(nu) || nu >= 0.5) errores.push('Poisson debe ser mayor que 0 y menor que 0,5.');
  if (!enRango(k, 5, 300)) errores.push('k debe estar entre 5 y 300 MN/m³.');
  if (errores.length) return null;
  return (E * 1e6 * h ** 3 / (12 * (1 - nu ** 2) * k * 1000)) ** 0.25;
}

// MAR p. 21. Se distribuye cos(λ) para evitar la singularidad de tan(λ).
function bradbury(longitud, l) {
  const x = longitud / (l * Math.sqrt(8));
  if (x > 40) return 1; // La corrección exponencial queda por debajo de la precisión numérica.
  const suma = Math.sin(x) * Math.cosh(x) + Math.cos(x) * Math.sinh(x);
  return 1 - 2 * suma / (Math.sin(2 * x) + Math.sinh(2 * x));
}

function calcularLosa(datos) {
  const { h, E = 28, nu = 0.15, k, P, a, L, W, alphaT = 10.8, dTsuperior, dTinferior, Sc } = datos ?? {};
  const salida = salidaLosa(h);
  const { errores, notas } = salida;
  notas.push('Las deflexiones de las fórmulas cerradas difieren de 17 a 30 % de un cálculo por elementos finitos; los esfuerzos, hasta 3 %.',
    'El esfuerzo de alabeo se informa aparte; la fuente no da una regla para sumarlo al de la carga.');
  const l = radioRigidez({ h, E, nu, k }, errores);
  if (!positivo(P)) errores.push('La carga P debe ser positiva en kN.');
  if (!enRango(a, 0.03, 0.40)) errores.push('El radio a debe estar entre 0,03 y 0,40 m.');
  else if (l && 1.772 * a >= l) errores.push('El área de carga es demasiado grande para la losa.');
  const conAlabeo = L !== undefined || dTsuperior !== undefined;
  if (conAlabeo) {
    if (!positivo(L) || !positivo(W)) errores.push('L y W deben ser positivos en m.');
    if (!enRango(alphaT, 5, 14)) errores.push('alphaT debe estar entre 5 y 14 µm/m/°C.');
    if (![dTsuperior, dTinferior].every(Number.isFinite) || Math.abs(dTsuperior - dTinferior) > 40) {
      errores.push('Ingresa las dos temperaturas con una diferencia máxima de 40 °C.');
    }
  }
  if (Sc !== undefined && !enRango(Sc, 2, 7)) errores.push('Sc debe estar entre 2 y 7 MPa.');
  if (errores.length) return salida;

  // MAR pp. 44–48. Esfuerzos en kPa y deflexiones en mm.
  const Ek = E * 1e6, kk = k * 1000;
  const r = a / l, x = Math.SQRT2 * r, c = 1.772 * r;
  const sigma0 = 3 * P / h ** 2, delta0 = P / (kk * l ** 2) * 1000;
  const esquina = {
    sigma: sigma0 * (1 - x ** 0.6), delta: delta0 * (1.1 - 0.88 * x),
    sigmaIoannides: sigma0 * (1 - c ** 0.72), deltaIoannides: delta0 * (1.205 - 0.69 * c),
  };
  const b = a >= 1.724 * h ? a : Math.sqrt(1.6 * a ** 2 + h ** 2) - 0.675 * h;
  const interior = {
    b, sigma: sigma0 * (1 + nu) / (2 * Math.PI) * (Math.log(l / b) + 0.6159),
    delta: delta0 / 8 * (1 + (Math.log(r / 2) - 0.673) * r ** 2 / (2 * Math.PI)),
  };
  const f = 3 * (1 + nu) * P / (Math.PI * (3 + nu) * h ** 2);
  const ln = Math.log(Ek * h ** 3 / (100 * kk * a ** 4));
  const g = Math.sqrt(2 + 1.2 * nu) * P / Math.sqrt(Ek * h ** 3 * kk) * 1000;
  const borde = {
    sigma: f * (ln + 1.84 - 4 * nu / 3 + (1 - nu) / 2 + 1.18 * (1 + 2 * nu) * a / l),
    delta: g * (1 - (0.76 + 0.4 * nu) * r),
    sigmaSemicirculo: f * (ln + 3.84 - 4 * nu / 3 + (1 + 2 * nu) * r / 2),
    deltaSemicirculo: g * (1 - (0.323 + 0.17 * nu) * r),
  };
  const resultado = { l, esquina, interior, borde };
  if (conAlabeo) {
    const dTa = (dTsuperior - dTinferior) / 2;
    const Cx = bradbury(L, l), Cy = bradbury(W, l);
    const s0 = Ek * alphaT * 1e-6 * dTa / (1 - nu ** 2);
    resultado.alabeo = { dTa, Cx, Cy, sigmaXInterior: s0 * (Cx + nu * Cy),
      sigmaYInterior: s0 * (Cy + nu * Cx), sigmaXBorde: s0 * Cx, sigmaYBorde: s0 * Cy };
  }
  if (Sc !== undefined) {
    notas.push('La fatiga usa el esfuerzo de borde de una sola carga; no es el método de espesores de la PCA.');
    const SR = borde.sigma / (Sc * 1000);
    const repeticiones = repeticionesFatiga(SR);
    resultado.fatiga = { SR, repeticiones, ilimitada: SR <= 0.45 };
  }
  return { ...salida, ok: true, resultado };
}

function repeticionesFatiga(SR) {
  if (SR >= 0.55) return 10 ** (11.737 - 12.077 * SR);
  return SR > 0.45 ? (4.2577 / (SR - 0.4325)) ** 3.268 : null;
}

module.exports = { repeticionesFatiga, calcularLosa, salidaLosa, radioRigidez, redondearPar };
