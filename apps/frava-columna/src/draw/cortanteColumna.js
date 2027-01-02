const { detalleEnCm } = require('./cuantiasColumna');
const { resistenciaCortante } = require('../../../frava-viga/src/calc/cortante');
const { control } = require('../../../frava-canal/src/draw/controlDocumento');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { limiteEstribos } = require('../calc/transversal');

function pasosCortante(filas, controles, datos, { cortante, detalle }, s, enLo = false) {
  const { x, y, separacionMaxima } = cortante;
  const v = { fc: 21, estribo: 10, fyt: 420, Vux: 0, Vuy: 0, ...datos, s };
  const p = grupoPasos(filas, 'Refuerzo transversal para cortante', v);
  v.ft = p('Fluencia de diseño', 'C.11.4.2, p. 186', 'ft = mín(fyt; 420)', Math.min(v.fyt, 420), 'MPa');
  const limites = [];
  if (v.refuerzoTransversal !== 'espiral') {
    v.sc = p('Confinamiento', 'C.7.10.5.2, p. 115', 'sc = mín(16·diametro; 48·estribo; b; h)',
      limiteEstribos(v.diametro, v.estribo, v.b, v.h), 'mm→cm');
    limites.push('sc');
  }
  for (const [eje, t] of [['X', x], ['Y', y]]) {
    if (!t) continue;
    const nombre = (v.circular ? 'resultante' : eje) + (enLo ? ' en Lo' : '');
    const w = { ...v, ...t, s, g: detalle['grapas' + eje], φVc: t.phiVc };
    const paso = grupoPasos(filas, 'Cortante ' + nombre, w);
    paso('Demanda', 'Solicitación', v.circular ? 'Vu = √(Vux² + Vuy²)' : 'Vu = √(Vu' + eje.toLowerCase() + '²)', t.Vu, 'kN');
    const bw = v.circular ? 'D' : eje === 'X' ? 'b' : 'h';
    paso('Altura efectiva', v.circular ? 'C.11.2.3, p. 182' : 'Geometría',
      v.circular ? 'd = 0.8·D' : eje === 'X' ? 'd = h − d0' : 'd = b − d0', t.d, 'mm');
    paso('Área transversal', 'C.11.4.7, p. 190', 'Av = (2 + g)·π·estribo²/4', t.Av, 'mm²');
    if (!enLo) paso('Hormigón', 'C.11.2.1.2, p. 181', 'Vc = 0.17·(1 + Pu·1000/(14·Ag))·mín(√fc; 8.3)·' + bw + '·d/1000', t.Vc, 'kN');
    paso(enLo ? 'Resistencia reducida con Vc = 0' : 'Resistencia reducida', enLo ? 'C.21.6.5.2, p. 395' : 'C.9.3.2.3, p. 138', 'φVc = 0.75·Vc', t.phiVc, 'kN');
    paso(t.s == null ? 'Sin mínimo por cortante' : 'Se exige refuerzo mínimo', 'C.11.4.6, pp. 187–189',
      'Vlim = 0.5·φVc', 0.5 * t.phiVc, 'kN');
    paso('Aporte requerido', 'C.11-1', 'Vs = máx(0; Vu/0.75 − Vc)', t.Vs, 'kN');
    paso('Aporte límite', 'C.11.4.7.9, p. 191', 'VsMax = 0.66·mín(√fc; 8.3)·' + bw + '·d/1000', t.VsMax, 'kN');
    if (t.s != null) {
      paso('Por refuerzo mínimo', 'C.11-13', 'sMinimo = Av·ft/máx(0.062·√fc·' + bw + '; 0.35·' + bw + ')', t.sMinimo, 'mm→cm');
      paso('Por geometría', 'C.11.4.5, p. 187', t.Vs > t.VsMax / 2 ? 'sMaximo = mín(d/4; 300)' : 'sMaximo = mín(d/2; 600)', t.sMaximo, 'mm→cm');
      if (t.sCalculo != null) paso('Por resistencia', 'C.11-15', 'sCalculo = Av·ft·d/(Vs·1000)', t.sCalculo, 'mm→cm');
      const clave = 's' + eje;
      v[clave] = paso('Separación por cortante', 'Redondeo a 1 cm',
        clave + ' = 10·⌊mín(sMinimo; sMaximo' + (t.sCalculo == null ? '' : '; sCalculo') + ')/10⌋', t.s, 'mm→cm');
      limites.push(clave);
    }
    if (enLo && !s) continue; // Sin paso positivo, no se puede calcular Av/s.
    const { aporte, phiVn } = resistenciaCortante(t, v.fyt, s, t.VsMax);
    w.Vsp = paso('Aporte con separación de obra', 'C.11.4.7.2, p. 190', 'Vsp = Av·ft·d/(s·1000)', aporte, 'kN');
    paso('Resistencia de diseño', 'C.11.4.7.9', 'φVn = 0.75·(Vc + mín(Vsp; VsMax))',
      phiVn, 'kN');
    controles.push(control('Cortante ' + nombre + ' · Vu ≤ φVn', t.Vu, phiVn, 'kN', t.Vu <= phiVn));
  }
  if (limites.length) {
    grupoPasos(filas, 'Separación transversal', v)('Máxima admisible', 'Redondeo a 1 cm',
      'slim = 10·⌊' + (limites.length === 1 ? limites[0] : 'mín(' + limites.join('; ') + ')') + '/10⌋', separacionMaxima, 'mm→cm');
    if (s > 0) controles.push(detalleEnCm(enLo ? 'Separación en Lo · C.21.6.5.2' : 'Separación de obra · C.11 y confinamiento', s, separacionMaxima, s <= separacionMaxima));
  }
}

module.exports = { pasosCortante };
