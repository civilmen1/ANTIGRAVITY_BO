const { pasosFlecha } = require('./desarrolloViga');
const { control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');

const flecha = documentoViga({
  tipo: 'flecha',
  pasos: pasosFlecha,
  metodo: [
    'C.8.5 (p. 124) y C.9.5 (pp. 140–146). Viga simplemente apoyada con carga uniforme. La fisuración se evalúa según C.9-9 y C.9-10.',
    'McCormac, 10.ª ed., §2.3, pp. 43–49. El eje neutro agrietado se obtiene por equilibrio de momentos estáticos sin acero de compresión.',
    'Branson (C.9-8). Se usa la inercia bruta hasta la fisuración y la efectiva en cada etapa posterior. Para la flecha inmediata, 1 kN/m equivale a 1 N/mm.',
    'C.9-11. El acero de compresión interviene en el multiplicador diferido. A la flecha diferida se suma el incremento inmediato por carga viva.',
    'Tabla C.9.5(a). La altura mínima es una referencia si se omite el cálculo de flechas. Tabla C.9.5(b). Los límites de carga viva y total son editables según el uso, inicialmente L/360 y L/240.',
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
