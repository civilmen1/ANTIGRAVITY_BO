const { conObservaciones } = require('./observaciones');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { crearSeccion } = require('./seccion');

// Ficha §10.5. Intersección con el rayo de excentricidad e en mm.
function capacidad({ h, punto, resumen: { phiPnMax } }, Pu, Mu) {
  const e = Math.abs(Mu) * 1000 / Pu;
  if (e <= 1e-9) return { phiPn: phiPnMax, phiMn: 0 };
  const diferencia = c => {
    const { Pn, Mn } = punto(c);
    return e * Pn - 1000 * Mn;
  };
  const bajo = 0.001 * h, alto = 20 * h;
  exigir(diferencia(bajo) < 0 && diferencia(alto) > 0,
    'No se halla el punto del diagrama para esa excentricidad.');
  const { phiPn, phiMn } = punto(bisecar(diferencia, 0, bajo, alto));
  return { phiPn: Math.min(phiPn, phiPnMax), phiMn };
}

function verificarColumna(datos) {
  const avisos = [];
  const caso = resolverCaso(datos, d => {
    const { Pu, Mux = 0, Muy = 0 } = d;
    exigir(positivo(Pu), 'Solo se admite compresión. Pu debe ser positivo.');
    exigir([Mux, Muy].every(Number.isFinite), 'Los momentos deben ser números finitos.');
    const sx = crearSeccion(d);
    const circular = d.seccion === 'circular';
    const Mu = circular ? Math.hypot(Mux, Muy) : Mux;
    const x = capacidad(sx, Pu, Mu);
    const resultado = { ...sx.resumen, biaxial: !circular && Muy !== 0 };
    if (circular) resultado.Mu = Mu;
    if (!resultado.biaxial) {
      Object.assign(resultado, x);
    } else {
      // Bresler, NSR-10 CR10.3.6–CR10.3.7 con resistencias de diseño (ficha §10.6).
      const sy = crearSeccion(d, true);
      const phiPnx = x.phiPn, phiPny = capacidad(sy, Pu, Muy).phiPn;
      const phiPo = sx.phiC * resultado.Po;
      const phiPn = Math.min(resultado.phiPnMax, 1 / (1 / phiPnx + 1 / phiPny - 1 / phiPo));
      Object.assign(resultado, { phiPnx, phiPny, phiPn });
      if (phiPnx < sx.balanceado.phiPn || phiPny < sy.balanceado.phiPn) {
        avisos.push('Bresler pierde precisión porque una resistencia axial está por debajo del punto balanceado.');
      }
    }
    const relacion = Pu / resultado.phiPn;
    return { ...resultado, relacion, cumple: relacion <= 1 && resultado.cumpleCuantia };
  });
  return conObservaciones({ ...caso, avisos }, false, datos?.seccion);
}

module.exports = { verificarColumna };
