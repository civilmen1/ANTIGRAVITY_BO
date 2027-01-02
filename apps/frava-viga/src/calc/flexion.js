const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { resolverViga } = require('./observaciones');
const { espesorAdoptado: redondearArriba } = require('../../../frava-pavimento/src/calc/aashto93');
const { Es, areaBarra, seccionViga } = require('./seccion');
const { desarrolloBase, detalleFlexion } = require('./detalle');

function factorBeta1(fc) {
  return fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7);
}

function momentoNominal({ b, d, fc, fy }, As) {
  // NSR-10 C.10.2.3 y C.10.2.7, McCormac §2.4. Mn en kN·m.
  const beta1 = factorBeta1(fc);
  const a = As * fy / (0.85 * fc * b);
  const c = a / beta1;
  const et = 0.003 * (d - c) / c;
  const Mn = As * fy * (d - a / 2) / 1e6;
  // NSR-10 C.9.3.2.2 y C.10.3.3–4, sección con estribos.
  const ety = fy / Es;
  const phi = et <= ety ? 0.65 : et >= 0.005 ? 0.90 : 0.65 + (et - ety) * 0.25 / (0.005 - ety);
  return { a, c, et, phi, Mn, phiMn: phi * Mn };
}

function verificarFlexion(datos) {
  const seccion = seccionViga(datos);
  const { b, d, fc, fy, diametro, nMaxCapa, separacionMinima, sMaxFisuracion, anchoUtil } = seccion;
  const { Mu } = datos;
  exigir(positivo(Mu), 'El momento Mu debe ser positivo.');
  // NSR-10 C.10-3.
  const AsMin = Math.max(0.25 * Math.sqrt(fc), 1.4) * b * d / fy;

  // Ficha §10.4. Raíz menor de φMn = Mu con φ = 0,90, racionalizada.
  const k = fy / (1.7 * fc * b);
  const demanda = Mu * 1e6 / 0.9 / fy;
  const disc = d ** 2 - 4 * k * demanda;
  if (disc < 0 && datos.barras === undefined) {
    return { d, AsMin, ld: desarrolloBase(seccion).ld, AsReq: null, As: null, barras: null, cumple: false };
  }
  const AsReq = disc < 0 ? null : 2 * demanda / (d + Math.sqrt(disc));
  const minimo = AsReq === null ? AsMin : Math.min(AsMin, 4 * AsReq / 3); // C.10.5.3
  const As = AsReq === null ? null : Math.max(AsReq, minimo);
  const area = areaBarra(diametro);
  const barras = datos.barras === undefined ? redondearArriba(As / area, 1, 2) : datos.barras;
  exigir(Number.isInteger(barras) && barras >= 2, 'Se requieren al menos dos barras en cantidad entera.');
  const AsProvisto = barras * area;
  const resistencia = momentoNominal(seccion, AsProvisto);

  // NSR-10 C.10.6.4 (C.10-4), separación entre ejes.
  const separacion = anchoUtil / (barras - 1);
  const separacionLibre = separacion - diametro;
  const cumpleCabida = barras <= nMaxCapa;
  const detalle = detalleFlexion(seccion, separacion, datos.diametroPiel);
  const cumpleResistencia = resistencia.phiMn >= Mu;
  const cumpleDuctilidad = resistencia.et >= 0.004; // C.10.3.5
  const cumpleMinimo = AsProvisto >= minimo - 1e-6;
  const cumpleFisuracion = separacion <= sMaxFisuracion;
  return { d, AsMin, ld: detalle.ld, detalle, nMaxCapa, separacionMinima, separacionLibre, cumpleCabida,
    AsReq, As, barras, AsProvisto, ...resistencia, separacion, sMaxFisuracion,
    cumpleResistencia, cumpleDuctilidad, cumpleMinimo, cumpleFisuracion,
    cumple: cumpleCabida && cumpleResistencia && cumpleDuctilidad && cumpleMinimo && cumpleFisuracion };
}

const calcularFlexion = datos => resolverViga('flexion', datos, verificarFlexion);
module.exports = { calcularFlexion, momentoNominal, factorBeta1 };
