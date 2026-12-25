const { control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');

const flecha = documentoViga({
  tipo: 'flecha',
  metodo: [
    'C.8.5 (p. 124) y C.9.5 (pp. 140–146). Ec = 4700√f’c, n = 200000/Ec, Ig = b·h³/12. Mcr = 0.62√f’c·Ig/(h/2) (C.9-9 y C.9-10).',
    'McCormac, 10.ª ed., §2.3, pp. 43–49. Sección agrietada sin acero de compresión. b·x²/2 = n·As·(d − x), Icr = b·x³/3 + n·As·(d − x)².',
    'Branson (C.9-8). En cada nivel de carga, Ma = w·L²/8, k = min(1, (Mcr/Ma)³), Ie = min(Ig, k·Ig + (1 − k)·Icr).',
    'Por resistencia de materiales, δ(w) = 5·w·L⁴/(384·Ec·Ie), con L en mm y w en N/mm. δviva = δ(wD + wL) − δ(wD).',
    'C.9-11. λΔ = ξ/(1 + 50·As′/(b·d)), δdiferida = λΔ·δ(wD + fracción sostenida·wL). δtotal = δdiferida + δviva.',
    'Tabla C.9.5(a). hmín = (L/16)·(0.4 + fy/700) si se omite el cálculo de flechas. Tabla C.9.5(b). Los límites de carga viva y total se editan según el uso, con valores iniciales L/360 y L/240.',
  ],
  filas: r => [
    ['Módulo de elasticidad Ec', num(r.Ec, 0), 'MPa'],
    ['Momento de fisuración Mcr', num(r.Mcr, 2), 'kN·m'],
    ['Inercia bruta Ig', num(r.Ig / 1e6, 1), '10⁶ mm⁴'],
    ['Inercia agrietada Icr', num(r.Icr / 1e6, 1), '10⁶ mm⁴'],
    ['Inercia efectiva con D', num(r.IeD / 1e6, 1), '10⁶ mm⁴'],
    ['Inercia efectiva con D + L', num(r.IeDL / 1e6, 1), '10⁶ mm⁴'],
    ['Inercia efectiva con carga sostenida', num(r.IeS / 1e6, 1), '10⁶ mm⁴'],
    ['Flecha inmediata con D', num(r.flechaD, 2), 'mm'],
    ['Flecha inmediata con D + L', num(r.flechaDL, 2), 'mm'],
    ['Flecha inmediata por carga viva', num(r.flechaViva, 2), 'mm'],
    ['Factor de flecha diferida λΔ', num(r.lambda)],
    ['Flecha diferida', num(r.flechaDiferida, 2), 'mm'],
    ['Flecha diferida más la de carga viva', num(r.flechaTotal, 2), 'mm'],
    ['Límite para la flecha por carga viva', num(r.limiteViva, 2), 'mm'],
    ['Límite para la flecha total', num(r.limiteTotal, 2), 'mm'],
    ['Altura mínima sin calcular flechas', num(r.hMinimo, 0), 'mm'],
  ],
  verificaciones: (d, r) => [
    control('Carga viva · C.9.5(b)', r.flechaViva, r.limiteViva, 'mm', r.cumpleViva, false, 2, '≤ L/' + d.limiteViva + ' = ' + num(r.limiteViva, 2) + ' mm'),
    control('Flecha total · C.9.5(b)', r.flechaTotal, r.limiteTotal, 'mm', r.cumpleTotal, false, 2, '≤ L/' + d.limiteTotal + ' = ' + num(r.limiteTotal, 2) + ' mm'),
  ],
});

module.exports = { flecha, memoriaFlechaHtml: flecha.html };
