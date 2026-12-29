const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoColumna, estado } = require('./documentoColumna');

function filasTransversal(r) {
  if (r.cumpleSeparacion !== undefined) return [
    ['Diámetro mínimo del estribo', num(r.diametroMinimo, 0), 'mm'],
    ['Separación máxima de los estribos', num(r.separacionMaxima, 0), 'mm'],
  ];
  return [
    ['Diámetro mínimo de la espiral', num(r.diametroMinimo, 0), 'mm'],
    ['Diámetro del núcleo', num(r.nucleo, 0), 'mm'],
    ['Cuantía volumétrica mínima', num(100 * r.cuantiaMinima, 3), '%'],
    ['Cuantía volumétrica provista', num(100 * r.cuantia, 3), '%'],
    ['Paso máximo por cuantía', num(r.pasoMaximoPorCuantia, 1), 'mm'],
    ['Paso libre', num(r.pasoLibre, 0), 'mm'],
  ];
}

function controlesTransversal(d, r) {
  const espiral = d.refuerzoTransversal === 'espiral';
  const controles = [control('Diámetro · ' + (espiral ? 'C.7.10.4' : 'C.7.10.5'),
    d.diametroTransversal, r.diametroMinimo, 'mm', r.cumpleDiametro, true, 0)];
  if (espiral) {
    controles.push(['Paso libre · C.7.10.4', Number(num(r.pasoLibre, 3)) + ' mm', '25 a 75 mm', estado(r.cumplePaso)],
      control('Cuantía · C.10.9.3', 100 * r.cuantia, 100 * r.cuantiaMinima, '%', r.cumpleCuantia, true, 3),
      control('Paso · C.10.9.3', d.separacion, r.pasoMaximoPorCuantia, 'mm', r.cumpleCuantia, false, 1));
  } else {
    controles.push(control('Separación · C.7.10.5', d.separacion, r.separacionMaxima, 'mm', r.cumpleSeparacion,
      false, 0, '≤ ' + Number(num(r.separacionMaxima, 3)) + ' mm'));
  }
  return controles.map(deDetalle);
}

function memoriaTransversalHtml(d, r, meta) {
  const metodo = d.refuerzoTransversal === 'espiral' ? [
    'C.7.10.4, pp. 114–115. Diámetro transversal dt ≥ 10 mm. Para el paso entre ejes s, el paso libre s − dt debe estar entre 25 y 75 mm.',
    'C.10.9.3, p. 161. Diámetro exterior del núcleo Dc = D − 2·recubrimiento. Ag/Ach = (D/Dc)². ρs,mín = 0.45·(Ag/Ach − 1)·f′c/mín(fyt, 700 MPa).',
    'Área de la barra At = π·dt²/4. Cuantía provista ρs = 4·At·(Dc − dt)/(Dc²·s). Paso máximo por cuantía = 4·At·(Dc − dt)/(Dc²·ρs,mín).',
  ] : [
    'C.7.10.5, pp. 115–116. Con diámetro longitudinal dl ≤ 32 mm, el diámetro del estribo dt debe ser al menos 10 mm. Para dl > 32 mm se requieren 12 mm.',
    'Separación máxima = mín(16·dl, 48·dt, menor dimensión de la sección).',
  ];
  return documentoColumna('transversal', d, r, meta, metodo, filasTransversal(r), '', controlesTransversal(d, r));
}

module.exports = { filasTransversal, controlesTransversal, memoriaTransversalHtml };
