const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { resolverViga } = require('./observaciones');
const { Es } = require('./seccion');
const { seccionAgrietada } = require('./flecha');
const { seccionT, armado, validarForma } = require('./seccionT');

function parametrosServicio({ L, apoyo = 'simple', fy = 420, wD, wL = 0, fraccionSostenida = 0,
  xi = 2, limiteViva = 360, limiteTotal = 240 }) {
  exigir(positivo(L) && positivo(wD) && Number.isFinite(wL) && wL >= 0, 'Revise la luz y las cargas de servicio.');
  exigir(enRango(fraccionSostenida, 0, 1) && enRango(xi, 1, 2), 'Revise la fracción sostenida y el factor de duración.');
  exigir(positivo(limiteViva) && positivo(limiteTotal), 'Los divisores de flecha deben ser positivos.');
  const simple = apoyo === 'simple';
  const luz = L * 1000;
  return { L, luz, wD, wL, fraccionSostenida, xi, km: simple ? 1 / 8 : 1 / 2,
    kd: simple ? 5 / 384 : 1 / 8, hMinimo: luz / (simple ? 16 : 8) * (0.4 + fy / 700),
    limiteViva: luz / limiteViva, limiteTotal: luz / limiteTotal };
}

function inerciaBruta({ bw, bf, h, hf }) {
  const alma = bw * h, alas = (bf - bw) * hf;
  const y = (alma * h + alas * hf) / (2 * (alma + alas));
  const Ig = alma * (h ** 2 / 12 + (h / 2 - y) ** 2) + alas * (hf ** 2 / 12 + (hf / 2 - y) ** 2);
  return { Ig, yt: h - y };
}

function inerciaAgrietada({ bf, bw, hf }, d, As, n) {
  const ala = seccionAgrietada(bf, d, As, n);
  if (ala.x <= hf || bf === bw) return ala;
  // Equilibrio de momentos estáticos sobre el eje neutro situado en el alma.
  const alas = (bf - bw) * hf;
  const B = alas + n * As;
  const C = alas * hf / 2 + n * As * d;
  const x = 2 * C / (B + Math.sqrt(B ** 2 + 2 * bw * C));
  const Icr = (bf * x ** 3 - (bf - bw) * (x - hf) ** 3) / 3 + n * As * (d - x) ** 2;
  return { x, Icr };
}

function flechaSeccion(s, { d, AsProvisto }, servicio) {
  const { L, luz, km, kd, wD, wL, fraccionSostenida, xi, hMinimo, limiteViva, limiteTotal } = servicio;
  const Ec = 4700 * Math.sqrt(s.fc);
  const n = Es / Ec;
  const { Ig, yt } = inerciaBruta(s);
  const Mcr = 0.62 * Math.sqrt(s.fc) * Ig / yt / 1e6;
  const { x, Icr } = inerciaAgrietada(s, d, AsProvisto, n);

  // Branson (C.9-8) para cada nivel de carga uniforme, en N/mm.
  function respuestaServicio(w) {
    const Ma = km * w * L ** 2;
    const k = Ma <= Mcr ? 1 : (Mcr / Ma) ** 3;
    const Ie = Math.min(Ig, k * Ig + (1 - k) * Icr);
    return { Ma, Ie, flecha: kd * w * luz ** 4 / (Ec * Ie) };
  }
  const muerta = respuestaServicio(wD);
  const conjunta = respuestaServicio(wD + wL);
  const sostenida = respuestaServicio(wD + fraccionSostenida * wL);
  const flechaViva = conjunta.flecha - muerta.flecha;
  const flechaDiferida = xi * sostenida.flecha;
  const flechaTotal = flechaViva + flechaDiferida;
  const cumpleViva = flechaViva <= limiteViva, cumpleTotal = flechaTotal <= limiteTotal;
  return { d, Ec, n, Ig, yt, Mcr, x, Icr, MaD: muerta.Ma, MaDL: conjunta.Ma, IeD: muerta.Ie,
    IeDL: conjunta.Ie, IeS: sostenida.Ie, flechaD: muerta.flecha, flechaDL: conjunta.flecha,
    flechaViva, lambda: xi, flechaDiferida, flechaTotal, limiteViva, limiteTotal, hMinimo,
    cumpleViva, cumpleTotal, cumple: cumpleViva && cumpleTotal };
}

const calcularFlechaT = datos => resolverViga('flechaT', datos, entrada => {
  validarForma(entrada.forma, entrada.apoyo);
  const s = seccionT(entrada);
  return { nMaxCapa: s.nMaxCapa, ...flechaSeccion(s, armado(s, entrada.barras), parametrosServicio(entrada)) };
});
module.exports = { calcularFlechaT, flechaSeccion, parametrosServicio };
