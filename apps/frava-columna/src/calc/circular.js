const { exigir } = require('../../../frava-muro/src/calc/empujes');

function areaCircular(D) {
  return Math.PI * D ** 2 / 4;
}

function capasCirculares(D, d0, barras, Ab, espiral) {
  exigir(Number.isSafeInteger(barras) && barras >= (espiral ? 6 : 4),
    'Se requieren cantidades enteras de al menos 4 barras con estribos y 6 con espiral (C.10.9.2).');
  const R = D / 2, radioAcero = R - d0;
  // La primera barra está del lado comprimido. Con un número impar no hay barra diametralmente opuesta.
  return Array.from({ length: barras }, (_, i) => ({
    d: R - radioAcero * Math.cos(2 * Math.PI * i / barras), As: Ab,
  })).sort((a, b) => a.d - b.d);
}

function bloqueCircular(D, a) {
  const R = D / 2;
  if (a >= D) return { area: areaCircular(D), brazo: 0 };
  const theta = Math.acos((R - a) / R);
  const seno = Math.sin(theta);
  const segmento = theta - seno * Math.cos(theta);
  return {
    area: R ** 2 * segmento,
    brazo: segmento > 0 ? 2 * R * seno ** 3 / (3 * segmento) : 0,
  };
}

module.exports = { areaCircular, capasCirculares, bloqueCircular };
