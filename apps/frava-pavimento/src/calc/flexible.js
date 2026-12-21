const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { PSI_MPA, CM_IN, validarDiseno, calcularZr, espesorAdoptado } = require('./aashto93');

// DAP-03 p. 73. Límite superior de W18, carpeta y base en pulgadas.
const MINIMOS = [
  [50000, 1, 4], [150000, 2, 4], [500000, 2.5, 4],
  [2000000, 3, 6], [7000000, 3.5, 6], [Infinity, 4, 6],
];

function moduloGranular(capa, nombre, salida) {
  const { E, CBR } = capa ?? {};
  if (E != null) {
    if (!positivo(E)) salida.errores.push(`El módulo E de la ${nombre} debe ser positivo.`);
    return E * PSI_MPA;
  }
  if (!positivo(CBR)) {
    salida.errores.push(`Ingresa E o CBR positivo para la ${nombre}.`);
    return NaN;
  }
  // DAP-03 p. 61 y p. 64.
  const base = nombre === 'base';
  const psi = base ? 4511 * CBR ** 0.4189 : 5229 * CBR ** 0.2963;
  const [min, max] = base ? [15, 30] : [10, 20];
  if (!enRango(psi / 1000, min, max)) {
    salida.avisos.push(`El módulo de la ${nombre} estimado por CBR está fuera de ${min}–${max} ksi.`);
  }
  return psi;
}

function calcularFlexible(datos) {
  const { W18, R, So, pi = 4.2, pt, Mr, CBR, carpeta, base, subbase,
    redondeo = 1, subbaseMin = 4 * CM_IN } = datos ?? {}; // DAP-03 p. 77
  const salida = validarDiseno(datos ?? {}, pi, 0.40, 0.50);
  const { errores, avisos } = salida;
  if (!positivo(Mr ?? CBR)) errores.push('Ingresa Mr o CBR positivo para la subrasante.');
  if (Mr == null && CBR >= 10) errores.push('Para CBR ≥ 10 ingresa Mr en MPa (DAP-03 p. 59).');
  if (!positivo(carpeta?.a ?? carpeta?.E)) errores.push('Ingresa a o E positivo para la carpeta.');
  if (!positivo(redondeo) || !Number.isFinite(subbaseMin) || subbaseMin < 0) {
    errores.push('El paso debe ser positivo y el mínimo de subbase no negativo.');
  }
  const Eb = moduloGranular(base, 'base', salida);
  const Es = moduloGranular(subbase, 'subbase', salida);
  if (errores.length) return salida;
  if (Eb > 40000) avisos.push('El módulo de la base supera 40 ksi; el método por capas vale hasta 40 ksi (DAP-03 p. 73).');

  // DAP-03 pp. 59–61 y 64. Módulos internos en psi.
  const MrPsi = Mr == null ? 1500 * CBR : Mr * PSI_MPA;
  const a1 = carpeta.a ?? Math.min(0.44, Math.max(0.20, 0.40 * Math.log10(carpeta.E * PSI_MPA / 435000) + 0.44));
  const a2 = base.a ?? 0.249 * Math.log10(Eb) - 0.977;
  const a3 = subbase.a ?? 0.227 * Math.log10(Es) - 0.839;
  const m2 = base.m ?? 1, m3 = subbase.m ?? 1;
  if (![a1, a2, a3, m2, m3, Eb, Es, MrPsi].every(positivo)) {
    errores.push('Los módulos y los coeficientes a y m deben ser positivos y finitos.');
    return salida;
  }

  // DAP-03 p. 42. El denominador de Gt conserva el PSI inicial de referencia.
  const Zr = calcularZr(R);
  const Gt = Math.log10((pi - pt) / (4.2 - 1.5));
  const objetivo = Math.log10(W18);
  const requeridos = [Eb, Es, MrPsi].map(E => {
    const capacidad = sn => Zr * So + 9.36 * Math.log10(sn + 1) - 0.20
      + Gt / (0.40 + 1094 / (sn + 1) ** 5.19) + 2.32 * Math.log10(E) - 8.07;
    if (capacidad(30) < objetivo) errores.push('El SN requerido supera el intervalo de cálculo de 0 a 30.');
    return capacidad(0) >= objetivo ? 0 : bisecar(capacidad, objetivo, 0, 30);
  });
  if (errores.length) return salida;
  const [SN1, SN2, SN3] = requeridos;

  // DAP-03 pp. 72–73. Descontar el aporte real de las capas ya adoptadas.
  const [, minCA, minBG] = MINIMOS.find(([tope]) => W18 <= tope);
  let SNtotal = 0;
  const capas = [[a1, 1, minCA * CM_IN], [a2, m2, minBG * CM_IN], [a3, m3, subbaseMin]]
    .map(([a, m, minimo], i) => {
      const Dreq = Math.max(0, requeridos[i] - SNtotal) / (a * m) * CM_IN;
      const D = espesorAdoptado(Dreq, redondeo, minimo);
      const SN = a * m * D / CM_IN;
      SNtotal += SN;
      return { a, m, Dreq, D, SN };
    });
  if (!Number.isFinite(SNtotal)) {
    errores.push('Los espesores están fuera del rango numérico.');
    return salida;
  }
  return { ...salida, ok: true, resultado: { Zr, Mr: MrPsi / PSI_MPA, SN1, SN2, SN3,
    capas, SNtotal, cumple: SNtotal >= SN3 } };
}

module.exports = { calcularFlexible };
