const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { resolverViga } = require('./observaciones');
const { Es, areaBarra, seccionViga } = require('./seccion');

// McCormac §2.3. Eje neutro por momentos de área, sin acero de compresión.
function seccionAgrietada(b, d, As, n) {
  const area = n * As;
  const x = (Math.sqrt(area ** 2 + 2 * b * area * d) - area) / b;
  return { x, Icr: b * x ** 3 / 3 + area * (d - x) ** 2 };
}

function verificarFlecha(datos) {
  const { b, h, d, fc, fy, diametro, nMaxCapa } = seccionViga(datos);
  const { L, wD, wL = 0, barras, fraccionSostenida = 0, xi = 2, AsCompresion = 0,
    limiteViva: divisorViva = 360, limiteTotal: divisorTotal = 240 } = datos;
  exigir(positivo(L) && positivo(wD), 'La luz y la carga muerta deben ser positivas.');
  exigir(Number.isFinite(wL) && wL >= 0, 'La carga viva debe ser no negativa.');
  exigir(Number.isFinite(barras) && barras >= 2, 'Se requieren al menos dos barras.');
  exigir(enRango(fraccionSostenida, 0, 1), 'La fracción sostenida debe estar entre 0 y 1.');
  exigir(enRango(xi, 1, 2), 'El factor de duración debe estar entre 1 y 2.');
  exigir(Number.isFinite(AsCompresion) && AsCompresion >= 0, 'El área de acero a compresión debe ser no negativa.');
  exigir(positivo(divisorViva) && positivo(divisorTotal), 'Los divisores de flecha deben ser positivos.');

  // NSR-10 C.8.5.1, C.9-9 y C.9-10. Mcr en kN·m.
  const Ec = 4700 * Math.sqrt(fc);
  const n = Es / Ec;
  const Ig = b * h ** 3 / 12;
  const Mcr = 0.62 * Math.sqrt(fc) * Ig / (h / 2) / 1e6;
  const { x, Icr } = seccionAgrietada(b, d, barras * areaBarra(diametro), n);
  const luz = L * 1000;

  // Branson (C.9-8) por nivel de carga. Ficha §10.8, w en kN/m equivale a N/mm.
  function respuestaCarga(w) {
    const Ma = w * L ** 2 / 8;
    const k = Ma <= Mcr ? 1 : (Mcr / Ma) ** 3;
    const Ie = Math.min(Ig, k * Ig + (1 - k) * Icr);
    return { Ma, Ie, flecha: 5 * w * luz ** 4 / (384 * Ec * Ie) };
  }

  const muerta = respuestaCarga(wD);
  const conjunta = respuestaCarga(wD + wL);
  const sostenida = respuestaCarga(wD + fraccionSostenida * wL);
  const flechaViva = conjunta.flecha - muerta.flecha;
  const lambda = xi / (1 + 50 * AsCompresion / (b * d)); // C.9-11
  const flechaDiferida = lambda * sostenida.flecha;
  const flechaTotal = flechaDiferida + flechaViva;
  // NSR-10 tablas C.9.5(a) y (b).
  const hMinimo = luz / 16 * (0.4 + fy / 700);
  const limiteViva = luz / divisorViva, limiteTotal = luz / divisorTotal;
  const cumpleViva = flechaViva <= limiteViva, cumpleTotal = flechaTotal <= limiteTotal;
  return { nMaxCapa, d, Ec, n, Ig, Mcr, x, Icr, MaD: muerta.Ma, MaDL: conjunta.Ma,
    IeD: muerta.Ie, IeDL: conjunta.Ie, IeS: sostenida.Ie, flechaD: muerta.flecha,
    flechaDL: conjunta.flecha, flechaViva, lambda, flechaDiferida, flechaTotal,
    limiteViva, limiteTotal, hMinimo, cumpleViva, cumpleTotal, cumple: cumpleViva && cumpleTotal };
}

const calcularFlecha = datos => resolverViga('flecha', datos, verificarFlecha);
module.exports = { calcularFlecha, seccionAgrietada };
