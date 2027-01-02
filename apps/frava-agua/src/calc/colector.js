const { propiedades } = require('../../../frava-canal/src/calc/secciones');

const G = 9.81;
const RHO = 1000;

function seccionParcial(D, y) {
  if (!Number.isFinite(D) || D <= 0 || !Number.isFinite(y) || y < 0 || y > D) {
    throw new RangeError('Diámetro o tirante fuera de rango.');
  }
  const { A, P, R, T } = propiedades('circular', { D }, y);
  return { theta: 2 * P / D, A, P, RH: y === 0 ? 0 : R, T };
}

const tension = (RH, S) => RHO * G * RH * S;
const velocidadCritica = (RH) => 6 * Math.sqrt(G * RH);

// Resultado en m/m. NB 688, Tabla 2.11 y 2.4.5: S es proporcional a τ.
function pendienteMinima(D, { tau = 1, relacion = 0.15 } = {}) {
  const coef = { 0.1: 0.7976, 0.15: 0.6684, 0.25: 0.5379, 0.35: 0.4687 }[relacion];
  if (!coef || !Number.isFinite(D) || D <= 0 || !Number.isFinite(tau) || tau <= 0) {
    throw new RangeError('Parámetros fuera del rango de la Tabla 2.11.');
  }
  return coef * tau / (1000 * D);
}

// Para una función creciente y un objetivo contenido entre los extremos.
function bisecar(evaluar, objetivo, bajo, alto) {
  for (let i = 0; i < 55; i += 1) {
    const medio = (bajo + alto) / 2;
    if (evaluar(medio) < objetivo) bajo = medio;
    else alto = medio;
  }
  return (bajo + alto) / 2;
}

function manning({ D, S, n = 0.013, Q }) {
  if (![D, S, n].every((v) => Number.isFinite(v) && v > 0) || !Number.isFinite(Q) || Q < 0) {
    throw new RangeError('Datos de Manning fuera de rango.');
  }
  const factor = Math.sqrt(S) / n;
  const Vll = 0.397 * D ** (2 / 3) * factor;
  const Qll = 0.312 * D ** (8 / 3) * factor;
  const caudal = (y) => {
    const { A, RH } = seccionParcial(D, y);
    return A * RH ** (2 / 3) * factor;
  };
  // Máximo de A·RH^(2/3) para una sección circular.
  const pico = 0.938181216 * D;
  if (Q > caudal(pico)) throw new RangeError('El caudal supera la capacidad máxima del colector.');
  const y = Q === 0 ? 0 : bisecar(caudal, Q, 0, pico);
  const { A, RH } = seccionParcial(D, y);
  return { y, yD: y / D, v: Q === 0 ? 0 : Q / A, RH, tau: tension(RH, S), Qll, Vll };
}

module.exports = { seccionParcial, manning, tension, pendienteMinima, velocidadCritica, bisecar };
