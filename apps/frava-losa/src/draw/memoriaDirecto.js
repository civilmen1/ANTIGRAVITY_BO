const { deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { controlLosa, documentoLosa } = require('./documentoLosa');

function resumenDirecto(d, r) {
  const filas = [
    ['Luz libre efectiva', num(r.lnEfectiva, 2), 'm'], ['Momento estático total Mo', num(r.Mo, 1), 'kN·m'],
    ['Ancho de la franja de columna', num(r.anchoFranjaColumna, 2), 'm'],
    ['Ancho de la franja central', num(r.anchoFranjaCentral, 2), 'm'],
  ];
  for (const [grupo, titulo] of [['momentos', 'Momento total'], ['franjaColumna', 'Franja de columna'], ['franjaCentral', 'Franja central']]) {
    for (const [k, nombre] of [['negInterior', 'negativo interior'], ['positivo', 'positivo'], ['negExterior', 'negativo exterior']]) {
      filas.push([titulo + ': ' + nombre, num(r[grupo][k], 1), 'kN·m']);
    }
  }
  const relacion = d.l2 / d.l1;
  const controles = [
    ['Relación l2/l1 · C.13.6.1.2', '0.5 ≤ l2/l1 ≤ 2', relacion >= 0.5 && relacion <= 2, num(relacion)],
    deDetalle(controlLosa('Luz libre ingresada · C.13.6.2', d.ln, 0.65 * d.l1, 'm', d.ln >= r.lnEfectiva, true, 3, 'ln ≥ 0.65·l1 = ' + num(0.65 * d.l1, 3) + ' m')),
  ];
  return { filas, controles };
}

function memoriaDirectoHtml(d, r, meta) {
  const factores = Object.values(r.momentos).map(m => m == null ? '—' : num(m / r.Mo, 2));
  return documentoLosa('directo', d, r, meta, resumenDirecto(d, r), [
    'Método directo · NSR-10 C.13.6, pp. 271–278. Sin vigas interiores (αf1 = 0). Verificar en el proyecto las demás condiciones de C.13.6.1, incluidos tres vanos continuos por dirección y cargas gravitacionales uniformes.',
    'C.13-4. ln efectiva = max(ln, 0.65·l1). Mo = qu·l2·(ln efectiva)²/8.',
    'C.13.6.3. Momentos negativo interior, positivo y negativo exterior = Mo × (' + factores.join(', ') + ').',
    'C.13.2.1 y C.13.6.4. Ancho de columna = 0.5·min(l1, l2). La franja de columna toma 75 % del negativo interior, 60 % del positivo y una fracción 1 − 0.25·min(βt, 2.5)/2.5 del negativo exterior, por interpolación lineal. La franja central toma el resto.',
  ]);
}

module.exports = { resumenDirecto, memoriaDirectoHtml };
