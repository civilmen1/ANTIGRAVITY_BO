const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { contrastarTransito } = require('./transito');
const { validarEstaciones, promedioAnual, PSI_MPA, CM_IN, validarDiseno, calcularZr, espesorAdoptado } = require('./aashto93');

const MPAM_PCI = 0.2714471;

function reaccion({ k, Mr, subbase, roca, LS = 0 }, avisos) {
  if (k != null) return { kInf: null, kRf: null, k };
  // DAP-04 pp. 22–24. Mr y ESB en psi, espesores en pulgadas y reacción en pci.
  const mrPsi = Mr * PSI_MPA;
  const lM = Math.log(mrPsi);
  let inf = mrPsi / 19.4, EAplicado;
  if (subbase) {
    EAplicado = subbase.tipo === 'tratada' ? subbase.E : Math.min(subbase.E, 4 * Mr);
    if (EAplicado < subbase.E) avisos.push(`ESB/Mr supera 4. Se limita ESB a ${EAplicado.toFixed(2)} MPa (DAP-04 p. 22).`);
    const lD = Math.log(subbase.espesor / CM_IN);
    const lE = Math.log(EAplicado * PSI_MPA);
    inf = Math.min(1500, Math.exp(-2.807 + 0.1253 * lD ** 2 + 1.062 * lM
      + 0.1282 * lD * lE - 0.4114 * lD - 0.0581 * lE - 0.1317 * lD * lM));
  }
  // DAP-04 pp. 25–26. Corrección por capa rígida a menos de 10 pies.
  let rf = null;
  if (roca != null && roca * 100 / CM_IN < 120) {
    const lG = Math.log(roca * 100 / CM_IN);
    rf = Math.exp(5.303 + 0.0710 * lG * lM + 1.366 * Math.log(inf) - 0.9187 * lG - 0.6837 * lM);
  }
  return { EAplicado, kInf: inf * MPAM_PCI, kRf: rf == null ? null : rf * MPAM_PCI, k: perdida(rf ?? inf, LS) };
}

function perdida(pci, LS) {
  // DAP-04 p. 30. Pares de coeficiente y exponente para LS de 0 a 3.
  const [c, p] = [[1, 1], [0.8545, 0.8363], [0.8414, 0.6391], [0.6801, 0.5335]][LS];
  return c * pci ** p * MPAM_PCI;
}

function calcularRigido(datos) {
  const { W18, R, So, pi = 4.5, pt, MR, CV, IQI = 1.10, estaciones, Ec, fc, J, Cd = 1, k, Mr, subbase, roca, LS = 0 } = datos ?? {};
  const salida = validarDiseno(datos ?? {}, pi, 0.30, 0.40);
  const { errores, avisos, notas } = salida;
  notas.push('AASHTO 93 es un método empírico.', 'El Suplemento 1998 no se aplica: no está en la biblioteca.');
  const Sc = MR == null ? datos?.Sc : (MR - 0.2) / (1 - IQI * CV / 100);
  if (MR != null) {
    if (datos.Sc != null || !positivo(MR) || !enRango(CV, 0, 30) || !enRango(IQI, 1.10, 1.24))
      errores.push('Con MR especificado omite Sc e ingresa CV de 0 a 30 % e IQI de 1.10 a 1.24.');
    else notas.push(`La obra debe alcanzar el promedio S’c de ${numeroVisible(Sc)} MPa (DAP-04 pp. 31–32).`);
  }
  if (![Sc, J, Cd].every(positivo)) errores.push('Sc, J y Cd deben ser positivos.');
  if (!positivo(Ec ?? fc)) errores.push('Ingresa Ec o fc positivo en MPa.');
  if (estaciones != null) {
    validarEstaciones(datos, errores);
    if (!errores.length && estaciones.some(e => e.E != null && (!subbase || !positivo(e.E))))
      errores.push('E por estación requiere subbase y debe ser positivo.');
  } else if (!positivo(k ?? Mr)) errores.push('Ingresa k o Mr positivo.');
  if (![0, 1, 2, 3].includes(LS)) errores.push('LS debe ser 0, 1, 2 o 3.');
  if (!['granular', 'tratada'].includes(subbase?.tipo ?? 'granular')) errores.push('Tipo de subbase desconocido.');
  if (k == null && subbase != null && ![subbase.espesor, subbase.E].every(positivo)) {
    errores.push('El espesor y el módulo de la subbase deben ser positivos.');
  }
  if (k == null && roca != null && !positivo(roca)) errores.push('La profundidad de roca debe ser positiva.');
  if (errores.length) return salida;

  const filas = estaciones?.map(({ Mr, meses, E }) => ({
    Mr, meses, E: E ?? subbase?.E,
    ...reaccion({ Mr, roca, subbase: E == null ? subbase : { ...subbase, E } }, avisos),
  }));
  let apoyo, kPci, requerido, adoptado;
  // DAP-04 p. 31.
  const ecPsi = Ec == null ? 57000 * Math.sqrt(fc * PSI_MPA) : Ec * PSI_MPA;
  const Zr = calcularZr(R);
  const Gt = Math.log10((pi - pt) / (4.5 - 1.5));
  // DAP-04 p. 11. D en pulgadas.
  const capacidad = D => {
    const potencia = D ** 0.75;
    const t = Sc * PSI_MPA * Cd * (potencia - 1.132)
      / (215.63 * J * (potencia - 18.42 / (ecPsi / kPci) ** 0.25));
    return Zr * So + 7.35 * Math.log10(D + 1) - 0.06 + Gt / (1 + 1.624e7 / (D + 1) ** 8.46)
      + (4.22 - 0.32 * pt) * Math.log10(t);
  };
  const objetivo = Math.log10(W18);
  // DAP-04 p. 27. Evaluar el daño con la losa candidata antes de aplicar LS.
  for (let D = 3; D <= 40; D += 0.5) {
    if (filas) {
      const n = 4.22 - 0.32 * pt;
      for (const f of filas) {
        const x = D ** 0.75 - 18.42 / (ecPsi / (f.k / MPAM_PCI)) ** 0.25;
        f.ur = x > 0 ? x ** n : NaN;
      }
      const urMedio = promedioAnual(filas, 'ur');
      if (!positivo(urMedio)) continue;
      const efectivo = ecPsi / (18.42 / (D ** 0.75 - urMedio ** (1 / n))) ** 4;
      apoyo = { estaciones: filas, kInf: null, kRf: null, urMedio,
        kEfectivo: efectivo * MPAM_PCI, k: perdida(efectivo, LS) };
    } else apoyo = { ...reaccion(datos, avisos), urMedio: null, kEfectivo: null };
    kPci = apoyo.k / MPAM_PCI;
    requerido = bisecar(capacidad, objetivo, 3, 40);
    if (!filas || (requerido <= D + 1e-9 && Number.isFinite(capacidad(requerido)) && capacidad(40) >= objetivo)) {
      adoptado = filas ? D : espesorAdoptado(requerido, 0.5);
      break;
    }
  }
  if (!adoptado || !positivo(ecPsi) || !positivo(kPci) || !Number.isFinite(capacidad(requerido)) || capacidad(40) < objetivo) {
    errores.push('No se pudo determinar un espesor entre 3 y 40 pulgadas. Revisa los módulos y el tránsito.');
    return salida;
  }
  // DAP-04 p. 41.
  if (!enRango(requerido, 5, 14)) avisos.push('El espesor requerido está fuera de 5–14 pulgadas (DAP-04 p. 41).');
  return contrastarTransito(datos, salida, { Zr, Sc, cumple: enRango(requerido, 5, 14), Ec: ecPsi / PSI_MPA, ...apoyo,
    Dreq: requerido * CM_IN, D: adoptado * CM_IN }, 'rigido', calcularRigido);
}

module.exports = { calcularRigido };
