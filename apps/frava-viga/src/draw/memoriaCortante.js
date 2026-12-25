const { control, num, deDetalle } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');

const tipos = { ninguno: 'Ninguno', minimo: 'Mínimos', calculo: 'Calculados' };
const cortante = documentoViga({
  tipo: 'cortante',
  metodo: [
    'C.9.3.2.3 y C.11 (pp. 135–137, 177–191). φ = 0.75, R = min(√f’c, 8.3), Vc = 0.17·R·b·d (C.11-3). Sin estribos si Vu ≤ 0.5·φVc, mínimos si 0.5·φVc < Vu ≤ φVc y calculados si Vu > φVc.',
    'C.11.4.2 y C.11.4.6.1. Av = ramas·π·estribo²/4, fyt limitado a 420 MPa. Av,mín = max(0.062√f’c, 0.35)·b·s/fyt (C.11-13). Vs requerido = max(0, Vu/φ − Vc).',
    'C.11.4.5.1 y C.11.4.5.3. s ≤ min(d/2, 600 mm), reducido a la mitad si Vs > 0.33·R·b·d. Se toma la menor separación por mínimo, máximo y cálculo (Av·fyt·d/Vs si Vs > 0), redondeada hacia abajo a múltiplos de 10 mm.',
    'C.11-1, C.11-2 y C.11-15. φVn = φ·(Vc + Vs provisto), con Vs provisto = Av·fyt·d/s o cero sin estribos. C.11.4.7.9 exige Vs requerido ≤ 0.66·R·b·d.',
  ],
  filas: r => [
    ['Canto útil d', num(r.d, 1), 'mm'],
    ['Resistencia del hormigón φVc', num(r.phiVc, 1), 'kN'],
    ['Estribos', tipos[r.estribos]],
    ['Cortante que toman los estribos Vs', num(r.Vs, 1), 'kN'],
    ['Separación de estribos', num(r.s, 0), 'mm'],
    ['Resistencia de diseño φVn', num(r.phiVn, 1), 'kN'],
  ],
  verificaciones: (d, r) => [
    control('Resistencia · φVn', r.phiVn, d.Vu, 'kN', r.phiVn >= d.Vu, true, 1, '≥ Vu = ' + num(d.Vu, 1) + ' kN'),
    ...(r.s == null ? [] : [deDetalle(control('Separación · C.11.4.5', r.s, r.sMaximo, 'mm', r.s <= r.sMaximo, false, 1))]),
    control('Cortante máximo · C.11.4.7.9', r.Vs, r.VsMax, 'kN', r.cumple, false, 1, 'Vs ≤ ' + num(r.VsMax, 1) + ' kN'),
  ],
});

module.exports = { cortante, memoriaCortanteHtml: cortante.html };
