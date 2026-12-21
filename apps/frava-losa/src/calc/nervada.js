const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { calcularTramo, aceroRectangular, refuerzoTemperatura, resolverTramo } = require('./tramo');
const { notasNervada } = require('./notas');

const divisores = { simple: 16, extremo: 18.5, interior: 21, voladizo: 8 };

function geometriaNervada({ h, hf, bw, s, aligeramiento }) {
  exigir(['permanente', 'removible'].includes(aligeramiento), 'Aligeramiento desconocido.');
  exigir([h, hf, bw, s].every(positivo) && s > bw && h > hf,
    'La separación debe superar el ancho del nervio y la altura total debe superar el espesor de la loseta.');
  const libre = s - bw;
  const losetaMinima = aligeramiento === 'permanente' ? Math.max(40, libre / 20) : Math.max(50, libre / 12);
  const alturaMaxima = 5 * bw, separacionMaxima = Math.min(2.5 * h, 1200);
  const limites = { cumpleAncho: bw >= 100, cumpleAltura: h <= alturaMaxima,
    cumpleSeparacion: s <= separacionMaxima, cumpleLoseta: hf >= losetaMinima };
  return { anchoMinimo: 100, alturaMaxima, separacionMaxima, losetaMinima, ...limites,
    cumple: Object.values(limites).every(Boolean) };
}

function armadoInferior(M, seccion, bf, hf, minimo, diametro, nMax) {
  if (M === null) return null;
  const { b, d, fc, fy } = seccion;
  const ala = { ...seccion, b: bf };
  // Si el bloque supera hf, separar los voladizos del ala y resolver el alma rectangular.
  const fuerzaAlas = 0.85 * fc * (bf - b) * hf;
  const areaAlas = fuerzaAlas / fy;
  const momentoAlas = fuerzaAlas * (d - hf / 2) / 1e6;
  let AsReq = aceroRectangular(M, ala);
  if (AsReq !== null && AsReq * fy > 0.85 * fc * bf * hf) {
    const areaAlma = aceroRectangular(M - 0.9 * momentoAlas, seccion);
    AsReq = areaAlma === null ? null : areaAlas + areaAlma;
  }
  const base = { M, d, bf, AsReq };
  if (AsReq === null) return { ...base, barras: null, cumple: false };
  const AsMin = Math.min(minimo, 4 * AsReq / 3); // C.10.5.3
  const area = areaBarra(diametro);
  for (let barras = 1; barras <= nMax; barras++) {
    const AsProvisto = barras * area;
    if (AsProvisto < AsMin - 1e-6) continue;
    const bloque = momentoNominal(ala, AsProvisto);
    const enAlma = bloque.a > hf;
    const { et, phi, Mn } = enAlma ? momentoNominal(seccion, AsProvisto - areaAlas) : bloque;
    const phiMn = phi * (enAlma ? Mn + momentoAlas : Mn);
    if (phiMn >= M) return { ...base, AsMin, barras, AsProvisto, et, phiMn, cumple: et >= 0.004 };
  }
  return { ...base, AsMin, barras: null, cumple: false };
}

function armadoSuperior(M, seccion, minimo) {
  if (M === null) return null;
  const { d } = seccion;
  const AsReq = aceroRectangular(M, seccion);
  if (AsReq === null) return { M, d, AsReq, As: null, cumple: false };
  const As = Math.max(AsReq, Math.min(minimo, 4 * AsReq / 3));
  const { et, phiMn } = momentoNominal(seccion, As);
  return { M, d, AsReq, As, et, phiMn, cumple: phiMn >= M - 1e-9 && et >= 0.004 };
}

function verificarNervada(datos) {
  const { h, hf, bw, s, ln, tramo, pesoAligeramiento = 0 } = datos;
  const geometria = geometriaNervada(datos);
  exigir(enRango(pesoAligeramiento, 0, Infinity), 'El peso del aligeramiento debe ser no negativo.');
  const { seccion, diametro, recubrimiento, momentos, wu, resultado } = calcularTramo(datos, {
    espesorEquivalente: hf + bw * (h - hf) / s, pesoAdicional: pesoAligeramiento,
    anchoCarga: s, b: bw, aumento: 1.10, diametroMinimo: 10, divisores,
  });
  const { d, fc, fy } = seccion;
  const util = bw - 2 * recubrimiento - diametro;
  exigir(d > hf && util >= 0, 'El nervio no alcanza para el recubrimiento y la barra.');
  const nMax = 1 + Math.floor(util / (diametro + Math.max(diametro, 25)) + 1e-9);
  const bf = Math.min(s, ln * 1000 / 4, bw + 16 * hf); // C.8.12.2
  const minimo = Math.max(0.25 * Math.sqrt(fc), 1.4) * bw * d / fy;
  const minimoSuperior = tramo === 'voladizo' ? minimo * Math.min(2 * bw, bf) / bw : minimo; // C.10.5.2
  const nervio = {
    positivo: armadoInferior(momentos.positivo, seccion, bf, hf, minimo, diametro, nMax),
    negativoInterior: armadoSuperior(momentos.negativoInterior, seccion, minimoSuperior),
    negativoExterior: armadoSuperior(momentos.negativoExterior, seccion, minimoSuperior),
  };
  const separacionRiostras = Math.min(10 * h, 4000);
  const riostras = Math.max(0, Math.ceil(ln * 1000 / separacionRiostras - 1e-9) - 1);
  return { ...resultado, geometria, separacionRiostras, riostras, wu, bf, nMax, nervio,
    loseta: refuerzoTemperatura(hf, fy) };
}

function calcularNervada(datos) {
  const salida = resolverTramo(datos, verificarNervada);
  salida.notas.push(...notasNervada);
  if (salida.resultado && !salida.resultado.geometria.cumple) {
    salida.avisos.push('La geometría no cumple C.8.13. Se debe diseñar como losa y vigas (C.8.13.4).');
  }
  return salida;
}

module.exports = { calcularNervada };
