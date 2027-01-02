// NAVFAC DM 7.2 según la ayuda de GEO5. El primer tramo de α parte de cero.
const phi = [26, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40];
const nq = {
  hincado: [10, 15, 21, 24, 29, 35, 42, 50, 62, 77, 86, 120, 145],
  excavado: [5, 8, 10, 12, 14, 17, 21, 25, 30, 38, 43, 60, 72],
};
const cu = [0, 12, 24, 48, 96, 192];
const acero = [0, 1, .92, .70, .36, .19];
const otros = [0, 1, .96, .75, .48, .33];

function interpolar(xs, ys, x) {
  const i = xs.findIndex(v => v >= x);
  if (i < 0 || x < xs[0]) return null;
  if (i === 0) return ys[0];
  return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
}

// null indica que el estudio debe proporcionar el coeficiente.
function coeficientes({ instalacion, material, d, kdc }, e) {
  const excavado = instalacion === 'excavado', metal = material === 'acero';
  if (e.tipo === 'cohesivo') return {
    alfa: e.negativa ? 1 : e.alfa ?? (excavado ? .45 : interpolar(cu, metal ? acero : otros, e.cu)),
    cuResidual: e.cuResidual ?? e.cu,
  };
  return {
    K: e.K ?? (excavado ? (d < .7 ? .7 : null) : metal ? .5 : 1),
    delta: e.delta ?? (metal ? 20 : .75 * e.phi),
    Nq: e.Nq ?? interpolar(phi, nq[instalacion], Math.min(e.phi, 40)),
    zCritica: d * (kdc ?? (e.phi < 30 ? 10 : e.phi <= 36 ? 15 : 20)),
  };
}

module.exports = { coeficientes };
