const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { dimensionarCortante } = require('../../../frava-viga/src/calc/cortante');
const { areaCircular } = require('./circular');
const { dimensionesColumna, ejeBarra } = require('./seccion');
const { limiteEstribos } = require('./transversal');

function cortanteColumna(datos, detalle, avisos, sinVc = false) {
  const { Pu, Vux = 0, Vuy = 0, fc = 21, fyt = 420, armado, refuerzoTransversal } = datos;
  exigir([Vux, Vuy].every(Number.isFinite), 'Los cortantes deben ser números finitos.');
  if (!Vux && !Vuy) return;
  const { diametro, estribo = 10 } = armado;
  exigir(positivo(fyt) && positivo(estribo), 'La fluencia y el diámetro transversal deben ser positivos.');
  const { circular, b, h } = dimensionesColumna(datos);
  const Ag = circular ? areaCircular(b) : b * h;
  const d0 = ejeBarra(armado);
  const limites = refuerzoTransversal === 'espiral' ? [] : [limiteEstribos(diametro, estribo, b, h)];
  function direccion(eje, Vu, bw, d, grapas) {
    if (!Vu) return null;
    // C.11.2.1.2 y C.11.1.2. Pu en kN, Ag en mm².
    const Vc = sinVc ? 0 : 0.17 * (1 + Pu * 1000 / (14 * Ag)) * Math.min(Math.sqrt(fc), 8.3) * bw * d / 1000;
    const Av = (2 + grapas) * areaCircular(estribo);
    const t = dimensionarCortante({ bw, d, Vc, Av, Vu, fc, fyt });
    if (t.s != null) limites.push(t.s);
    const zona = sinVc ? 'En Lo (C.21.6.5.2), ' : '';
    if (t.Vs > t.VsMax) avisos.push(zona + 'Cortante ' + eje + ' supera la resistencia máxima (C.11.4.7.9). Aumente la sección.');
    if (t.s === 0) avisos.push(zona + 'Cortante ' + eje + ' requiere una separación inferior a 10 mm. Revise el armado.');
    return { Vu, bw, sMinimo: null, sMaximo: null, sCalculo: null, ...t };
  }
  const x = circular ? direccion('resultante', Math.hypot(Vux, Vuy), b, 0.8 * b, 0)
    : direccion('X', Math.abs(Vux), b, h - d0, detalle.grapasX);
  const y = circular ? null : direccion('Y', Math.abs(Vuy), h, b - d0, detalle.grapasY);
  return { x, y, separacionMaxima: limites.length ? 10 * Math.floor(Math.min(...limites) / 10 + 1e-9) : null };
}

module.exports = { cortanteColumna };
