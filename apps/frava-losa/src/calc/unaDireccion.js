const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { calcularTramo, aceroRectangular, refuerzoTemperatura, resolverTramo } = require('./tramo');

const divisores = { simple: 20, extremo: 24, interior: 28, voladizo: 10 };

function verificarUnaDireccion(datos) {
  const { h } = datos;
  const { seccion, diametro, momentos, resultado } = calcularTramo(datos,
    { espesorEquivalente: h, diametroMinimo: 8, divisores });
  const { b, d, fy } = seccion;
  const { As: AsMin, sMax: limiteTemperatura } = refuerzoTemperatura(h, fy);
  const fs = 2 * fy / 3;
  const sFisura = Math.min(380 * 280 / fs - 2.5 * (datos.recubrimiento ?? 20), 300 * 280 / fs);
  const sMax = Math.min(3 * h, 450, sFisura); // C.7.6.5 y C.10.5.4
  const areaPorMetro = b * areaBarra(diametro);
  const separar = (ideal, limite) => 10 * Math.floor(Math.min(ideal, limite) / 10 + 1e-9);
  const temperatura = { As: AsMin, s: separar(areaPorMetro / AsMin, limiteTemperatura) };

  function dimensionar(M) {
    if (M === null) return null;
    const AsReq = aceroRectangular(M, seccion);
    const As = AsReq === null ? null : Math.max(AsMin, AsReq);
    const base = { M, d, AsReq, As };
    const sCalculo = As === null ? 0 : areaPorMetro / As;
    const s = separar(sCalculo, sMax);
    if (s <= 0) return { ...base, s: null, cumple: false };
    const AsProvisto = areaPorMetro / s;
    const { et, phiMn } = momentoNominal(seccion, AsProvisto);
    return { ...base, sCalculo, s, AsProvisto, et, phiMn, cumple: phiMn >= M && et >= 0.004 };
  }

  const franjas = Object.fromEntries(Object.entries(momentos).map(([clave, M]) => [clave, dimensionar(M)]));
  return { ...resultado, fs, sFisura, AsMin, sMax, franjas, temperatura };
}

const calcularUnaDireccion = datos => resolverTramo(datos, verificarUnaDireccion);
module.exports = { calcularUnaDireccion };
