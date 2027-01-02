const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { resolverViga } = require('./observaciones');
const { detalleFlexion } = require('./detalle');
const { momentoNominal } = require('./flexion');
const { seccionT, armado } = require('./seccionT');

// C.10.2. Raíz menor de Mn = Mu/0.90, primero en el ala y luego en el alma.
function aceroRequerido({ fc, fy, bf, bw, hf }, d, Mu) {
  const esfuerzo = 0.85 * fc;
  const mn = Mu * 1e6 / 0.90;
  const disc = d ** 2 - 2 * mn / (esfuerzo * bf);
  if (disc >= 0) {
    const a = 2 * mn / (esfuerzo * bf * (d + Math.sqrt(disc)));
    if (a <= hf + 1e-9) return esfuerzo * bf * a / fy;
  }
  const Cf = esfuerzo * (bf - bw) * hf;
  const mw = mn - Cf * (d - hf / 2);
  const discAlma = d ** 2 - 2 * mw / (esfuerzo * bw);
  if (discAlma < 0) return null;
  return (Cf + esfuerzo * bw * (d - Math.sqrt(discAlma))) / fy;
}

function verificarArreglo(s, barras, Mu) {
  const { bf, bw, hf, fc, fy, d1: dt, nMaxCapa, anchoUtil, sMaxFisuracion } = s;
  const { d, AsProvisto } = armado(s, barras);
  const T = AsProvisto * fy;
  const enAla = T / (0.85 * fc * bf) <= hf + 1e-9;
  // Las alas salientes aportan Cf. El bloque restante determina c y la deformación en dt.
  const Cf = enAla ? 0 : 0.85 * fc * (bf - bw) * hf;
  const { a, c, et, phi } = momentoNominal({ b: enAla ? bf : bw, d: dt, fc, fy }, (T - Cf) / fy);
  const Mn = (Cf * (d - hf / 2) + (T - Cf) * (d - a / 2)) / 1e6;
  const phiMn = phi * Mn;
  const AsMin = Math.max(0.25 * Math.sqrt(fc), 1.4) * bw * d / fy;
  const AsReq = aceroRequerido(s, d, Mu);
  const minimo = AsReq === null ? AsMin : Math.min(AsMin, 4 * AsReq / 3);
  const separacion = anchoUtil / (barras[0] - 1);
  const cumpleResistencia = phiMn >= Mu, cumpleDuctilidad = et >= 0.004;
  const cumpleMinimo = AsProvisto >= minimo - 1e-6;
  const cumpleFisuracion = separacion <= sMaxFisuracion, cumpleCabida = barras[0] <= nMaxCapa;
  return { bf, d, dt, nMaxCapa, AsMin, AsReq, barras, AsProvisto, a, c, et, phi, Mn, phiMn, enAla,
    separacion, sMaxFisuracion, cumpleResistencia, cumpleDuctilidad, cumpleMinimo, cumpleFisuracion, cumpleCabida,
    cumple: cumpleResistencia && cumpleDuctilidad && cumpleMinimo && cumpleFisuracion && cumpleCabida };
}

function* candidatosFlexion(s, Mu) {
  const max = s.nMaxCapa;
  if (max < 2) return;
  for (let n = 2; n <= (s.d2 > 0 ? 2 * max : max); n++) {
    const n1 = Math.min(n, max);
    const r = verificarArreglo(s, [n1, n - n1], Mu);
    if (r.cumpleResistencia && r.cumpleMinimo && r.cumpleFisuracion) yield r;
  }
}

function resolverFlexionT(datos) {
  const s = seccionT(datos);
  const { Mu, barras } = datos;
  exigir(positivo(Mu), 'El momento Mu debe ser positivo.');
  const r = barras !== undefined ? verificarArreglo(s, barras, Mu) : candidatosFlexion(s, Mu).next().value;
  if (r) return { ...r, detalle: detalleFlexion(s, r.separacion, datos.diametroPiel) };
  return { bf: s.bf, nMaxCapa: s.nMaxCapa, barras: null, cumple: false };
}

const calcularFlexionT = datos => resolverViga('flexionT', datos, resolverFlexionT);
module.exports = { calcularFlexionT, candidatosFlexion };
