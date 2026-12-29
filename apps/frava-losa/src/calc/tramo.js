const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { notasTramo } = require('./notas');

// Divisores de wu·ln² (C.13.5.5.3 en vanos continuos) y factor de wu·ln.
function esfuerzos({ tramo, ln, vanos = 3, apoyoExterior = 'viga' }, wu, muerta, viva) {
  const M = wu * ln ** 2;
  const V = wu * ln;
  if (tramo === 'simple') return { positivo: M / 8, negativoInterior: null, negativoExterior: null, Vu: V / 2 };
  if (tramo === 'voladizo') return { positivo: null, negativoInterior: M / 2, negativoExterior: null, Vu: V };

  const interior = tramo === 'interior';
  exigir(interior || tramo === 'extremo', 'Tramo desconocido.');
  exigir(Number.isInteger(vanos) && vanos >= (interior ? 3 : 2),
    interior ? 'Se requieren al menos tres vanos para un tramo interior.' : 'Se requieren al menos dos vanos.');
  exigir(viva <= 3 * muerta, 'La carga viva supera tres veces la muerta con peso propio (C.13.5.5.3).');
  const divisor = ln <= 3 ? 12 : interior ? 11 : vanos === 2 ? 9 : 10;
  const negativoInterior = M / divisor;
  if (interior) return { positivo: M / 16, negativoInterior, negativoExterior: null, Vu: V / 2 };

  exigir(['libre', 'viga', 'columna'].includes(apoyoExterior), 'Apoyo exterior desconocido.');
  const libre = apoyoExterior === 'libre';
  return { positivo: M / (libre ? 11 : 14), negativoInterior,
    negativoExterior: libre ? null : M / (apoyoExterior === 'viga' ? 24 : 16), Vu: 1.15 * V / 2 };
}

// Anchos y espesores en mm. La carga lineal corresponde a un metro o a un nervio.
function calcularTramo(datos, { espesorEquivalente, pesoAdicional = 0, anchoCarga = 1000,
  b = 1000, aumento = 1, diametroMinimo, divisores }) {
  const { h, ln, tramo, fc = 21, fy = 420, diametro = 10, recubrimiento = 20,
    cargaMuerta = 0, cargaViva, pesoHormigon = 24, factorMuerta = 1.2, factorViva = 1.6 } = datos;
  exigir([ln, h, recubrimiento, pesoHormigon, factorMuerta, factorViva].every(positivo),
    'La luz, el espesor, el recubrimiento, el peso del hormigón y los factores deben ser positivos.');
  exigir(enRango(cargaMuerta, 0, Infinity) && enRango(cargaViva, 0, Infinity), 'Las cargas deben ser no negativas.');
  exigir(enRango(fc, 17, 70), 'La resistencia del hormigón debe estar entre 17 y 70 MPa.');
  exigir(enRango(fy, 280, 550), 'La fluencia del acero debe estar entre 280 y 550 MPa.');
  exigir(enRango(diametro, diametroMinimo, 25), 'El diámetro debe estar entre ' + diametroMinimo + ' y 25 mm.');
  const d = h - recubrimiento - diametro / 2;
  exigir(d > 0, 'El espesor no alcanza para el recubrimiento y la barra.');
  const pesoPropio = pesoHormigon * espesorEquivalente / 1000 + pesoAdicional;
  const muerta = pesoPropio + cargaMuerta;
  const qu = factorMuerta * muerta + factorViva * cargaViva;
  const wu = qu * anchoCarga / 1000;
  const { Vu, ...momentos } = esfuerzos(datos, wu, muerta, cargaViva);
  const phiVc = 0.75 * aumento * 0.17 * Math.min(Math.sqrt(fc), 8.3) * b * d / 1000;
  const hMinimo = ln * 1000 / divisores[tramo] * (0.4 + fy / 700); // Tabla C.9.5(a)
  return { seccion: { b, d, fc, fy }, diametro, recubrimiento, momentos, wu,
    resultado: { pesoPropio, qu, d, Vu, phiVc, hMinimo, cumpleEspesor: h >= hMinimo - 1e-9, cumpleCortante: Vu <= phiVc } };
}

// Raíz menor de φMn = M con φ = 0,90. M en kN·m, área en mm².
function aceroRectangular(M, { b, d, fc, fy }) {
  const demanda = M * 1e6 / (0.9 * fy);
  const disc = d ** 2 - 4 * demanda * fy / (1.7 * fc * b);
  return disc < 0 ? null : 2 * demanda / (d + Math.sqrt(disc));
}

function refuerzoTemperatura(h, fy) {
  const cuantia = fy < 420 ? 0.002 : Math.max(0.0014, 0.0018 * 420 / fy);
  return { As: cuantia * 1000 * h, sMax: Math.min(5 * h, 450) };
}

function resolverTramo(datos, verificar) {
  const salida = resolverCaso(datos, verificar);
  const { resultado: r, avisos, notas } = salida;
  notas.push(...notasTramo(datos?.tramo));
  if (r) {
    const armado = r.franjas || r.nervio;
    r.cumpleFlexion = Object.values(armado).every(f => f === null || f.cumple);
    r.cumple = r.cumpleFlexion && r.cumpleEspesor && r.cumpleCortante && (r.geometria?.cumple ?? true);
    if (!r.cumpleEspesor) avisos.push('El espesor es insuficiente según la tabla C.9.5(a). Se exige el mínimo porque no se calculan flechas.');
    if (!r.cumpleCortante) avisos.push('El cortante supera la resistencia disponible.');
    if (!r.cumpleFlexion) avisos.push('El armado no cumple a flexión.');
  }
  return salida;
}

module.exports = { calcularTramo, aceroRectangular, refuerzoTemperatura, resolverTramo };
