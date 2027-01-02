const { enCm } = require('../../../frava-canal/src/draw/numero');
const { control, num, deDetalle } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');

const tipos = { ninguno: 'Ninguno', minimo: 'Mínimos', calculo: 'Calculados' };
const cortante = documentoViga({
  tipo: 'cortante',
  metodo: [
    'C.9.3.2.3 y C.11 (pp. 138, 177–191). φ = 0.75 y R = mín(√f′c; 8.3). Sin estribos si Vu ≤ 0.5·φVc, mínimos si 0.5·φVc < Vu ≤ φVc y calculados si Vu > φVc.',
    'C.11.4.2 y C.11.4.6.1. Se limita fyt a 420 MPa. Para Av,mín se usa la raíz sin limitar (C.11-13).',
    'C.11.4.5.1 y C.11.4.5.3. El máximo de separación se reduce a la mitad si Vs > 0.33·R·b·d. Se redondea hacia abajo a múltiplos de 1 cm.',
    'C.11-1, C.11-2 y C.11-15. La resistencia incluye los estribos provistos. C.11.4.7.9 limita el cortante requerido.',
  ],
  pasos({ b, fc = 21, estribo = 10, ramas = 2, fyt = 420, Vu }, r, filas) {
    const { d, Vc, phiVc, Av, Vs, s, sCalculo, sMaximo, sMinimo } = r;
    const base = `mín(√${fc}; 8.3)·${b}·${d}/1000`;
    const hormigon = 'Hormigón', acero = 'Estribos', resistencia = 'Resistencia a cortante';
    filas.push(
      [hormigon, 'Cortante nominal', 'C.11-3', 'Vc = 0.17·R·b·d/1000', `0.17·${base}`, Vc, 'kN'],
      [hormigon, 'Cortante de diseño', 'C.9.3.2.3', 'φVc = 0.75·Vc', `0.75·${Vc}`, phiVc, 'kN'],
      [hormigon, 'Límite sin estribos', 'C.11.4.6.1', 'Vlim = 0.5·φVc', `0.5·${phiVc}`, 0.5 * phiVc, 'kN'],
      [acero, 'Cortante requerido', 'C.11-1', 'Vs = máx(0; Vu/φ − Vc)',
        `máx(0; ${Vu}/0.75 − ${Vc})`, Vs, 'kN'],
    );
    const fuerza = `${Av}·mín(${fyt}; 420)`;
    if (s != null) {
      const reducido = Vs > r.VsMax / 2;
      filas.push(
        [acero, 'Área transversal', 'C.11.4', 'Av = ramas·π·de²/4', `${ramas}·π·${estribo}²/4`, Av, 'mm²'],
        [acero, 'Por refuerzo mínimo', 'C.11-13', 's1 = Av·fyt/máx(0.062·√f′c·b; 0.35·b)',
          `${fuerza}/máx(0.062·√${fc}·${b}; 0.35·${b})`, sMinimo, 'mm→cm'],
        [acero, 'Máxima permitida', 'C.11.4.5', reducido ? 's2 = mín(d/4; 300)' : 's2 = mín(d/2; 600)',
          reducido ? `mín(${d}/4; 300)` : `mín(${d}/2; 600)`, sMaximo, 'mm→cm']);
      if (sCalculo != null) filas.push([acero, 'Por cálculo', 'C.11-15', 's3 = Av·fyt·d/(Vs·1000)',
        `${fuerza}·${d}/(${Vs}·1000)`, sCalculo, 'mm→cm']);
      const limites = sCalculo == null ? [sMinimo, sMaximo] : [sMinimo, sMaximo, sCalculo];
      filas.push(
        [acero, 'Separación adoptada', 'C.11.4.5', `s = 10·⌊mín(${sCalculo == null ? 's1; s2' : 's1; s2; s3'})/10⌋`,
          `10·⌊mín(${limites.join('; ')})/10⌋`, s, 'mm→cm', red => 10 * Math.floor(Math.min(...limites.map(red)) / 10)],
        [resistencia, 'Resistencia de diseño', 'C.11-2', 'φVn = 0.75·(Vc + Av·fyt·d/s/1000)',
          `0.75·(${Vc} + ${fuerza}·${d}/${s}/1000)`, r.phiVn, 'kN']);
    } else {
      filas.push([resistencia, 'Resistencia sin estribos', 'C.11-2', 'φVn = 0.75·Vc', `0.75·${Vc}`, r.phiVn, 'kN']);
    }
    filas.push([resistencia, 'Cortante máximo', 'C.11.4.7.9', 'Vs,máx = 0.66·R·b·d/1000',
      `0.66·${base}`, r.VsMax, 'kN']);
  },
  filas: r => [
    ['Canto útil d', num(r.d, 1), 'mm'],
    ['Resistencia del hormigón φVc', num(r.phiVc, 1), 'kN'],
    ['Estribos', tipos[r.estribos]],
    ['Cortante que toman los estribos Vs', num(r.Vs, 1), 'kN'],
    ['Separación de estribos', enCm(r.s), 'cm'],
    ['Resistencia de diseño φVn', num(r.phiVn, 1), 'kN'],
  ],
  verificaciones: (d, r) => [
    control('Resistencia · φVn', r.phiVn, d.Vu, 'kN', r.phiVn >= d.Vu, true, 1, '≥ Vu = ' + num(d.Vu, 1) + ' kN'),
    ...(r.s == null ? [] : [deDetalle(control('Separación · C.11.4.5', r.s / 10, r.sMaximo / 10, 'cm', r.s <= r.sMaximo))]),
    control('Cortante máximo · C.11.4.7.9', r.Vs, r.VsMax, 'kN', r.cumple, false, 1, 'Vs ≤ ' + num(r.VsMax, 1) + ' kN'),
  ],
});

module.exports = { cortante, memoriaCortanteHtml: cortante.html };
