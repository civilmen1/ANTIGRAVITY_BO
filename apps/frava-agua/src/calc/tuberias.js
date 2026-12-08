const { G } = require('../../../frava-canal/src/calc/canal');

const MATERIALES = {
  pvc: { nombre: 'PVC', C: 140, k_mm: 0.01, vMax: 5, E: null },
  pead: { nombre: 'PEAD', C: 140, k_mm: 0.01, vMax: null, E: null },
  aceroGalv: { nombre: 'Acero galvanizado', C: 125, k_mm: 0.13, vMax: 5, E: 2.10e10 },
  aceroRev: { nombre: 'Acero soldado revestido', C: 130, k_mm: 0.05, vMax: 5, E: 2.10e10 },
  asbesto: { nombre: 'Asbesto cemento', C: 120, k_mm: 0.10, vMax: 5, E: 0.30e10 },
  hfNuevo: { nombre: 'Hierro fundido nuevo', C: 100, k_mm: 1, vMax: 5, E: 1.20e10 },
  hfDuctil: { nombre: 'Hierro dúctil revestido', C: 120, k_mm: 0.50, vMax: 5, E: 1.70e10 },
};

const VISCOSIDAD = [[0, 1.792e-6], [10, 1.308e-6], [15, 1.141e-6], [20, 1.007e-6]];
const DIAMETROS_PVC = [
  ['1/2', 12.7], ['3/4', 19.05], ['1', 25.4], ['1 1/4', 31.75], ['1 1/2', 38.1],
  ['2', 50.8], ['2 1/2', 63.5], ['3', 76.2], ['4', 101.6], ['6', 152.4], ['8', 203.2], ['10', 254],
];
const C_ANCLAJE_CONTINUO = 1 - 0.30 ** 2; // Anexo E, p. 200.
const CLASES_PRESION = [['6', 60], ['9', 90], ['10', 100], ['15', 150]];

function viscosidad(T) {
  if (!Number.isFinite(T) || T < 0 || T > 20) return NaN;
  const i = VISCOSIDAD.findIndex(([t]) => t >= T);
  if (i === 0) return VISCOSIDAD[0][1];
  const [t0, nu0] = VISCOSIDAD[i - 1];
  const [t1, nu1] = VISCOSIDAD[i];
  return nu0 + (nu1 - nu0) * (T - t0) / (t1 - t0);
}

const velocidad = (Q, D) => 4 * Q / (Math.PI * D ** 2);

function perdidaHW({ Q, D, C, L }) {
  return L * (Q / (0.2785 * C * D ** 2.63)) ** (1 / 0.54);
}

function perdidaDW({ Q, D, k, L, nu }) {
  const v = velocidad(Q, D);
  const Re = v * D / nu;
  if (Re === 0) return { hf: 0, f: 0, Re, v };
  let f = 64 / Re;
  if (Re >= 2000) {
    f = 0.25 / Math.log10(k / (3.71 * D) + 5.74 / Re ** 0.9) ** 2;
    for (let i = 0; i < 3; i++) {
      f = (-2 * Math.log10(k / (3.7 * D) + 2.51 / (Re * Math.sqrt(f)))) ** -2;
    }
  }
  return { hf: f * L * v ** 2 / (2 * G * D), f, Re, v };
}

// K y E se reciben en kgf/m²; rho en kg/m³. c representa la condición de anclaje.
function celeridad({ D, e, E, K = 2.10e8, rho = 1000, c = C_ANCLAJE_CONTINUO }) {
  return Math.sqrt(K * 9.80665 / rho / (1 + K * D * c / (E * e)));
}

const tiempoCritico = (L, a) => 2 * L / a;

module.exports = {
  MATERIALES, VISCOSIDAD, DIAMETROS_PVC, CLASES_PRESION, C_ANCLAJE_CONTINUO, viscosidad, velocidad,
  perdidaHW, perdidaDW, celeridad, tiempoCritico,
};
