// ACI 318-08, según el texto de NSR-10 Título C. Ficha columna.md §10.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');

const Es = 200000; // MPa, NSR-10 C.8.5.2

function crearSeccion({ b, h, armado, fc = 21, fy = 420, refuerzoTransversal = 'estribos',
  factorPnMax = refuerzoTransversal === 'espiral' ? 0.80 : 0.75, cuantiaMax = 0.04 }, girada = false) {
  let { barrasX, barrasY, diametro, recubrimiento = 40, estribo = 10 } = armado ?? {};
  exigir([b, h, diametro].every(positivo), 'El ancho, la altura y el diámetro deben ser positivos.');
  exigir(enRango(fc, 17, 70) && enRango(fy, 280, 550), 'Resistencia del material fuera de rango.');
  exigir(['estribos', 'espiral'].includes(refuerzoTransversal), 'Refuerzo transversal no válido.');
  exigir(enRango(factorPnMax, 0.5, 1), 'El factor de carga máxima debe estar entre 0,5 y 1.');
  exigir(positivo(cuantiaMax), 'La cuantía máxima debe ser positiva.');
  exigir([barrasX, barrasY].every(n => Number.isSafeInteger(n) && n >= 2),
    'Se requieren al menos dos barras por cara y cantidades enteras.');
  exigir([recubrimiento, estribo].every(v => Number.isFinite(v) && v >= 0),
    'El recubrimiento y el diámetro del estribo deben ser no negativos.');
  if (girada) {
    [b, h] = [h, b];
    [barrasX, barrasY] = [barrasY, barrasX];
  }
  const d0 = recubrimiento + estribo + diametro / 2;
  exigir(Math.min(b, h) > 2 * d0, 'El armado no cabe en la sección.');
  const Ab = Math.PI * diametro ** 2 / 4;
  const capas = Array.from({ length: barrasY }, (_, i) => ({
    d: d0 + i * (h - 2 * d0) / (barrasY - 1),
    As: (i === 0 || i === barrasY - 1 ? barrasX : 2) * Ab,
  }));
  const dt = h - d0;
  const Ast = capas.reduce((suma, capa) => suma + capa.As, 0);
  const Ag = b * h;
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
    const Cc = 0.85 * fc * a * b;
    let P = Cc, M = Cc * (h - a) / 2;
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

module.exports = { crearSeccion };
