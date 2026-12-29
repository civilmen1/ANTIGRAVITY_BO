const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { contrastarTransito } = require('./transito');
const { validarEstaciones, promedioAnual, PSI_MPA, CM_IN, validarDiseno, calcularZr, espesorAdoptado } = require('./aashto93');

// DAP-03 p. 73. Límite superior de W18, carpeta y base en pulgadas.
const MINIMOS = [
  [50000, 1, 4], [150000, 2, 4], [500000, 2.5, 4],
  [2000000, 3, 6], [7000000, 3.5, 6], [Infinity, 4, 6],
];

// Pendiente, intercepto, límites de a, intervalo de E (ksi) y página de DAP-03.
const materiales = {
  carpeta: [0.40, 0.44, 0.20, 0.44, 100, 450, 60],
  base: [0.249, -0.977, 0.06, 0.20, 15, 30, 61],
  subbase: [0.227, -0.839, 0.06, 0.20, 10, 20, 64],
  cemento: [0.52, 0.08, 0.10, 0.28, 530, 940, 67],
  asfalto: [0.30, 0.33, 0.10, 0.30, 100, 400, 68],
};
const KN_LB = 0.0044482216;

function coeficienteCapa(capa, tipo, { errores, avisos }) {
  const [p, t, min, max, bajo, alto, pagina] = materiales[tipo];
  const granular = tipo === 'base' || tipo === 'subbase';
  const { E, CBR, estabilidad, Qc, a } = capa ?? {};
  const fuente = 'DAP-03 p. ' + pagina;
  let psi = null;
  const ensayo = granular ? 'CBR' : tipo === 'cemento' ? 'Qc' : 'estabilidad';
  if (['CBR', 'Qc', 'estabilidad'].some(k => k !== ensayo && capa?.[k] != null))
    errores.push(`Para ${tipo} solo se admite E o ${ensayo} como fuente del módulo.`);
  if (E != null && capa?.[ensayo] != null) errores.push(`Elige E o ${ensayo} para ${tipo}.`);
  if (E != null && positivo(E)) psi = E * PSI_MPA;
  else if (E == null && granular && positivo(CBR)) {
    psi = tipo === 'base' ? 4511 * CBR ** 0.4189 : 5229 * CBR ** 0.2963;
  } else if (E == null && tipo === 'cemento' && positivo(Qc)) {
    psi = 452689 * Math.exp(0.0007 * Qc * PSI_MPA);
  } else if (E == null && ['carpeta', 'asfalto'].includes(tipo) && positivo(estabilidad)) {
    const lb = estabilidad / KN_LB;
    psi = tipo === 'carpeta' ? 0.0428 * lb ** 2 + 92.452 * lb + 74683 : 83962 * Math.exp(0.0009 * lb);
  } else if (tipo !== 'carpeta' || a == null || E != null || estabilidad != null) {
    errores.push('Ingresa un módulo o ensayo positivo para ' + tipo + '.');
  }
  if (psi != null && !positivo(psi)) errores.push('Módulo fuera del rango numérico.');
  if (granular && psi > 40000) errores.push('La ' + tipo + ' supera 40 ksi (DAP-03 pp. 72–73).' +
    (tipo === 'base' ? ' Elige el tratamiento de la base.' : ''));
  if (psi != null && (!granular || E == null) && !enRango(psi / 1000, bajo, alto))
    avisos.push(`El módulo de ${tipo} está fuera de ${bajo}–${alto} ksi (${fuente}).`);
  const bruto = psi == null ? null : p * Math.log10(psi / (granular ? 1 : 435000)) + t;
  if (a != null && !enRango(a, min, max)) avisos.push(`El a de ${tipo} está fuera de ${min}–${max} (${fuente}).`);
  if (a == null && bruto != null && bruto < min - 1e-12)
    errores.push(`El coeficiente de ${tipo} es menor que ${min} (${fuente}). Ingresa a de un ensayo o usa un material mejor.`);
  return { psi, a: a ?? Math.min(max, bruto), bruto, max, fuente, p, t, granular };
}

function suelo({ estaciones, Mr, CBR }) {
  if (!estaciones) return { MrPsi: Mr == null ? 1500 * CBR : Mr * PSI_MPA, ufMedio: null };
  const filas = estaciones.map(e => ({ ...e, uf: 1.18e8 * (e.Mr * PSI_MPA) ** -2.32 }));
  const ufMedio = promedioAnual(filas, 'uf');
  return { MrPsi: (ufMedio / 1.18e8) ** (-1 / 2.32), ufMedio, estaciones: filas };
}

function calcularFlexible(datos) {
  const { W18, R, So, pi = 4.2, pt, Mr, CBR, carpeta, base, subbase,
    redondeo = 1, subbaseMin = 4 * CM_IN } = datos ?? {}; // DAP-03 p. 77
  const salida = validarDiseno(datos ?? {}, pi, 0.40, 0.50);
  const { errores, avisos } = salida;
  if (datos?.estaciones != null) validarEstaciones(datos, errores);
  else if (!positivo(Mr ?? CBR)) errores.push('Ingresa Mr o CBR positivo para la subrasante.');
  if (Mr == null && CBR >= 10) errores.push('Para CBR ≥ 10 ingresa Mr en MPa (DAP-03 p. 59).');
  const tratamiento = base?.tratamiento ?? 'granular';
  if (!['granular', 'cemento', 'asfalto'].includes(tratamiento)) errores.push('Tratamiento de base desconocido.');
  const tratada = tratamiento !== 'granular';
  if (tratada && (base.m ?? 1) !== 1) errores.push('La base tratada requiere m = 1 (DAP-03 p. 70).');
  if (tratada && carpeta?.espesor != null && !positivo(carpeta.espesor)) errores.push('El espesor debe ser positivo.');
  if (tratada) avisos.push(`Base tratada con ${tratamiento}. La carpeta usa espesor constructivo sin SN1 (DAP-03 pp. 72–73). La fisuración refleja no está evaluada.`);
  if (!positivo(redondeo) || !Number.isFinite(subbaseMin) || subbaseMin < 0) {
    errores.push('El paso debe ser positivo y el mínimo de subbase no negativo.');
  }
  if (errores.length) return salida;
  const materialesCapa = [coeficienteCapa(carpeta, 'carpeta', salida),
    coeficienteCapa(base, tratada ? tratamiento : 'base', salida), coeficienteCapa(subbase, 'subbase', salida)];
  if (errores.length) return salida;
  const [{ a: a1 }, { a: a2, psi: Eb }, { a: a3, psi: Es }] = materialesCapa;
  const { MrPsi, ...estacional } = suelo(datos);
  const m2 = base.m ?? 1, m3 = subbase.m ?? 1;
  if (![a1, a2, a3, m2, m3, Eb, Es, MrPsi].every(positivo)) {
    errores.push('Los módulos y los coeficientes a y m deben ser positivos y finitos.');
    return salida;
  }

  // DAP-03 p. 42. El denominador de Gt conserva el PSI inicial de referencia.
  const Zr = calcularZr(R);
  const Gt = Math.log10((pi - pt) / (4.2 - 1.5));
  const objetivo = Math.log10(W18);
  const requeridos = [Eb, Es, MrPsi].map((E, i) => {
    if (tratada && i === 0) return null;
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
      const constructivo = tratada && i === 0;
      const Dreq = constructivo ? Math.max(minimo, carpeta.espesor ?? 0) : Math.max(0, requeridos[i] - SNtotal) / (a * m) * CM_IN;
      const D = constructivo ? Dreq : espesorAdoptado(Dreq, redondeo, minimo);
      const SN = a * m * D / CM_IN;
      SNtotal += SN;
      return { a, m, Dreq, D, SN };
    });
  if (!Number.isFinite(SNtotal)) {
    errores.push('Los espesores están fuera del rango numérico.');
    return salida;
  }
  return contrastarTransito(datos, salida, { Zr, ...estacional, materialesCapa, Mr: MrPsi / PSI_MPA, SN1, SN2, SN3,
    capas, SNtotal, cumple: SNtotal >= SN3 - 1e-9 }, 'flexible', calcularFlexible);
}

module.exports = { calcularFlexible, MINIMOS, KN_LB };
