const { espesorAdoptado: redondearArriba } = require('../../../frava-pavimento/src/calc/aashto93');

const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');

const raizFc = fc => Math.min(8.3, Math.sqrt(fc)); // C.11.1.2 y C.12.1.2
const COMBINACIONES = [['1.4D', 1.4, 0], ['1.2D + 1.6L', 1.2, 1.6]];

function materiales({ fc = 21, fy = 420, recubrimiento: rec = 75, diametro: db = 16 }) {
  exigir(enRango(fc, 17, 70) && enRango(fy, 280, 550) && enRango(db, 10, 32) && positivo(rec),
    'Se requiere fc de 17 a 70 MPa, fy de 280 a 550 MPa, diámetro de 10 a 32 mm y recubrimiento positivo.');
  return { fc, fy, rec, db };
}

function cantos(h, rec, db, empotramiento = 0) {
  const base = h * 1000 - empotramiento - rec;
  const dx = base - db / 2, dy = base - 1.5 * db, d = base - db;
  exigir(dy > 0, 'La altura no alcanza para el recubrimiento y las barras.');
  return { base, dx, dy, d };
}

// NSR-10 C.7.12.2.1, p. 116.
function aceroMinimo(ancho, h, fy = 420) {
  const rho = fy < 420 ? 0.0020 : Math.max(0.0014, 0.0018 * 420 / fy);
  return rho * 1000 * h * 1000 * ancho;
}

// NSR-10 C.11.11.1.1 y C.11-3. Vu y φVc en kN.
function cortante(Vu, ancho, d, fc) {
  const phiVc = 0.75 * (0.17 * raizFc(fc) * (ancho * 1000) * d / 1000);
  return { Vu, phiVc, cumple: Vu <= phiVc };
}

// NSR-10 C.11.11.2.1 (C.11-31 a C.11-33), bo y d en mm.
function punzonamiento(Vu, bo, cx, cy, d, fc, alfa = 40) {
  const beta = Math.max(cx, cy) / Math.min(cx, cy);
  const r = raizFc(fc) * bo * d / 1000;
  const phiVc = 0.75 * Math.min(0.17 * (1 + 2 / beta) * r, 0.083 * (alfa * d / bo + 2) * r, 0.33 * r);
  return { bo, Vu, phiVc, cumple: Vu <= phiVc };
}

function flexion(Mu, ancho, d, h, fc, fy, rec, db) {
  // NSR-10 C.15.4.2 y C.10.2.7. Momento en la cara, bloque rectangular.
  const Mn = Mu * 1e6 / 0.9;
  const b = ancho * 1000, k = fy / (1.7 * fc * b);
  const disc = d ** 2 - 4 * k * Mn / fy;
  // NSR-10 C.10.5.4 y C.7.12.2.1.
  const AsMin = aceroMinimo(ancho, h, fy);
  if (disc < 0) {
    return { Mu, AsReq: null, AsMin, As: null, barras: null, separacion: null, cumple: false };
  }
  const AsReq = (d - Math.sqrt(disc)) / (2 * k), As = Math.max(AsReq, AsMin);
  const util = b - 2 * rec - db, smax = Math.min(3 * h * 1000, 450);
  const barras = Math.max(2, redondearArriba(As / (Math.PI * db ** 2 / 4), 1),
    redondearArriba(util / smax, 1) + 1);
  return { Mu, AsReq, AsMin, As, barras, separacion: util / (barras - 1), cumple: true };
}

// Los avisos informativos se agregan después de decidir el cumplimiento.
function comprobar(resultado, pruebas) {
  // En la combinada, el mínimo por metro fuera de las franjas tiene la misma cuantía.
  if (resultado.transversal1) {
    const { AsMin, ancho } = resultado.transversal1;
    resultado = { ...resultado, transversalMinimo: AsMin / ancho };
  }
  const avisos = pruebas.filter(([cumple]) => !cumple).map(([, mensaje]) => mensaje);
  return { ...resultado, cumple: avisos.length === 0, avisos };
}

function documentar(salida, notas) {
  salida.notas.push('Norma: ACI 318-08, según el texto de NSR-10 Título C.', ...notas);
  if (salida.ok) {
    salida.avisos = salida.resultado.avisos;
    salida.resultado.notas = salida.notas;
  }
  return salida;
}

module.exports = { raizFc, COMBINACIONES, materiales, cantos, aceroMinimo, cortante, punzonamiento, flexion, comprobar, documentar };
