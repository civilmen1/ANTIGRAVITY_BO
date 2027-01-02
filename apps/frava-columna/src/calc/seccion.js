// ACI 318-08, según el texto de NSR-10 Título C. Ficha columna.md §10.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');

const { areaCircular, capasCirculares, bloqueCircular } = require('./circular');

const Es = 200000; // MPa, NSR-10 C.8.5.2

function dimensionesColumna({ seccion = 'rectangular', D, b, h }) {
  const circular = seccion === 'circular';
  exigir(circular || seccion === 'rectangular', 'Sección no válida.');
  if (circular) {
    exigir(positivo(D), 'El diámetro de la columna debe ser positivo.');
    return { circular, b: D, h: D };
  }
  exigir([b, h].every(positivo), 'El ancho y la altura deben ser positivos.');
  return { circular, b, h };
}

function ejeBarra({ recubrimiento = 40, estribo = 10, diametro }) {
  return recubrimiento + estribo + diametro / 2;
}

function crearSeccion({ armado, fc = 21, fy = 420, refuerzoTransversal = 'estribos',
  factorPnMax = refuerzoTransversal === 'espiral' ? 0.80 : 0.75, cuantiaMax = 0.04, ...dimensiones }, girada = false) {
  let { b, h, circular } = dimensionesColumna(dimensiones);
  let { barrasX, barrasY, diametro, recubrimiento = 40, estribo = 10 } = armado ?? {};
  exigir(positivo(diametro), 'El diámetro de las barras debe ser positivo.');
  exigir(enRango(fc, 17, 70) && enRango(fy, 280, 550), 'Resistencia del material fuera de rango.');
  exigir(['estribos', 'espiral'].includes(refuerzoTransversal), 'Refuerzo transversal no válido.');
  exigir(enRango(factorPnMax, 0.5, 1), 'El factor de carga máxima debe estar entre 0,5 y 1.');
  exigir(positivo(cuantiaMax), 'La cuantía máxima debe ser positiva.');
  if (!circular) exigir([barrasX, barrasY].every(n => Number.isSafeInteger(n) && n >= 2),
    'Se requieren al menos dos barras por cara y cantidades enteras.');
  exigir([recubrimiento, estribo].every(v => Number.isFinite(v) && v >= 0),
    'El recubrimiento y el diámetro del estribo deben ser no negativos.');
  if (girada && !circular) {
    [b, h] = [h, b];
    [barrasX, barrasY] = [barrasY, barrasX];
  }
  const d0 = ejeBarra(armado);
  exigir(Math.min(b, h) > 2 * d0, 'El armado no cabe en la sección.');
  const Ab = areaCircular(diametro);
  const capas = circular ? capasCirculares(h, d0, armado.barras, Ab, refuerzoTransversal === 'espiral')
    : Array.from({ length: barrasY }, (_, i) => ({
      d: d0 + i * (h - 2 * d0) / (barrasY - 1),
      As: (i === 0 || i === barrasY - 1 ? barrasX : 2) * Ab,
    }));
  const dt = circular ? capas[capas.length - 1].d : h - d0;
  const Ast = circular ? armado.barras * Ab : capas.reduce((suma, capa) => suma + capa.As, 0);
  const Ag = circular ? areaCircular(h) : b * h;
  const cuantia = Ast / Ag;
  const cumpleCuantia = enRango(cuantia, 0.01, cuantiaMax); // C.10.9.1
  const phiC = refuerzoTransversal === 'espiral' ? 0.75 : 0.65;
  // NSR-10 C.10.3.6 (C.10-1 y C.10-2)
  const Po = (0.85 * fc * (Ag - Ast) + fy * Ast) / 1000;
  const phiPnMax = factorPnMax * phiC * Po;
  const beta1 = fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7); // C.10.2.7.3
  const ety = fy / Es;

  function punto(c) {
    // C.10.2 y ficha §10.4. No se descuenta el hormigón desplazado por las barras.
    const a = Math.min(beta1 * c, h);
    const { area, brazo } = circular ? bloqueCircular(h, a) : { area: a * b, brazo: (h - a) / 2 };
    const Cc = 0.85 * fc * area;
    let P = Cc, M = Cc * brazo;
    for (const { d, As } of capas) {
      const fs = Math.max(-fy, Math.min(fy, Es * 0.003 * (c - d) / c));
      P += fs * As;
      M += fs * As * (h / 2 - d);
    }
    const Pn = P / 1000, Mn = M / 1e6;
    const et = 0.003 * (dt - c) / c;
    // NSR-10 C.9.3.2 y C.10.3
    const phi = et <= ety ? phiC : et >= 0.005 ? 0.90
      : phiC + (et - ety) * (0.90 - phiC) / (0.005 - ety);
    return { c, Pn, Mn, et, phi, phiPn: phi * Pn, phiMn: phi * Mn };
  }

  const balanceado = punto(0.003 * dt / (0.003 + ety)); // C.10.3.2
  return { h, dt, fy, Ast, beta1, phiC, balanceado, punto, resumen: { cuantia, cumpleCuantia, Po, phiPnMax } };
}

module.exports = { crearSeccion, dimensionesColumna, ejeBarra };
