const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoZapata, estado, metodoArmado, filasCorte, filasArmado, comprobarArmado } = require('./documentoZapata');

function plantaCabezal(d, { B, L }) {
  const pilotes = [];
  for (let i = 0; i < d.nx; i++) {
    for (let j = 0; j < d.ny; j++) {
      const x = d.borde + i * (d.sx ?? 0), y = d.borde + j * (d.sy ?? 0);
      pilotes.push(`<circle cx="${x}" cy="${y}" r="${d.dp / 2}" fill="#b9dfed"/>`);
    }
  }
  const margen = Math.max(B, L) * 0.04;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="200"
    viewBox="${-margen} ${-margen} ${B + 2 * margen} ${L + 2 * margen}">
    <g stroke="#173749" stroke-width="${margen / 5}">
      <rect width="${B}" height="${L}" fill="#f4f7f8"/>
      ${pilotes.join('')}
      <rect x="${(B - d.cx) / 2}" y="${(L - d.cy) / 2}" width="${d.cx}" height="${d.cy}" fill="#e59a38" fill-opacity="0.65"/>
    </g></svg>`;
}

function resumenCabezal(d, r) {
  const cortes = [['Cortante en X', r.cortanteX], ['Cortante en Y', r.cortanteY],
    ['Punzonamiento de la columna', r.punzonamientoColumna], ['Punzonamiento del pilote', r.punzonamientoPilote]];
  const flexiones = [['Flexión en X', r.flexionX], ['Flexión en Y', r.flexionY]];
  const filas = [
    ['Ancho B', num(r.B, 2), 'm'], ['Largo L', num(r.L, 2), 'm'],
    ['Número de pilotes', num(r.pilotes, 0)], ['Peso del cabezal', num(r.W, 1), 'kN'],
    ['Reacción máxima de servicio', num(r.Rmax, 1), 'kN'], ['Reacción mínima de servicio', num(r.Rmin, 1), 'kN'],
    ['Reacción máxima mayorada', num(r.RuMax, 1), 'kN'], ['Combinación para Ru máxima', r.combinacion],
    ...cortes.flatMap(([nombre, c]) => filasCorte(nombre, c)),
    ['Punzonamiento del pilote: perímetro', num(r.punzonamientoPilote.bo, 0), 'mm'],
    ...flexiones.flatMap(([nombre, f]) => filasArmado(nombre, f)),
    ['Esfuerzo del pilote: límite de servicio', num(r.pilote.limiteServicio, 1), 'kN'],
    ['Esfuerzo del pilote: límite mayorado', num(r.pilote.limiteMayorado, 1), 'kN'],
  ];
  const verificaciones = [
    control('Capacidad admisible · C.15.2.2', r.Rmax, d.Radm, 'kN', r.cumpleCapacidad, false, 1, 'Rmax ≤ ' + num(d.Radm, 1) + ' kN'),
    ['Sin tracción · criterio de proyecto', num(r.Rmin, 1) + ' kN', 'Rmin ≥ 0 kN', estado(r.sinTraccion)],
    ...comprobarArmado(cortes, flexiones, d),
    control('Pilote en servicio · C.15.11.3', r.Rmax, r.pilote.limiteServicio, 'kN', r.Rmax <= r.pilote.limiteServicio,
      false, 1, '0.25f′c·Ag = ' + num(r.pilote.limiteServicio, 1) + ' kN'),
    control('Pilote mayorado · C.15.11.3', r.RuMax, r.pilote.limiteMayorado, 'kN', r.RuMax <= r.pilote.limiteMayorado,
      false, 1, '0.35f′c·Ag = ' + num(r.pilote.limiteMayorado, 1) + ' kN'),
    deDetalle(control('Altura mínima · C.15.7', r.dX + d.diametro / 2, 300, 'mm', r.cumpleAltura, true, 0, 'h − empotramiento − recubrimiento ≥ 300 mm')),
  ];
  return { filas, verificaciones, criterio: 'Rmax ≤ 0.25f′c·Ag y Ru máx ≤ 0.35f′c·Ag · C.15.11.3' };
}

function memoriaCabezalHtml(d, r, meta) {
  const metodo = [
    'NSR-10 C.15.2.2–3, p. 299. La capacidad admisible del pilote proviene del estudio geotécnico. Cabezal rígido, B = (nx − 1)sx + 2·borde y L = (ny − 1)sy + 2·borde.',
    'Reacciones en ejes de pilotes, Ri = P/n + Mx·xi/Σx² + My·yi/Σy². Se omite el término sin separación. En servicio P = PD + PL + γ·B·L·h. En flexión Mu = ΣRu·brazo desde la cara.',
    'C.15.5.3 y C.15.5.4, pp. 301–302. Método seccional. Vu = ΣRu·min(1, max(0, 0.5 + x/dp)), con x positiva fuera de la sección. Para el pilote más cargado Vu = Ru máxima. α = 40 en interior y 20 para el perímetro recortado del pilote.',
    'C.15.7, p. 302. Se descuentan empotramiento y recubrimiento al verificar la altura sobre el refuerzo. NSR-10 C.15.11.3, pp. 306–309, C.15-2 y C.15-3. Ag = π·dp²/4. Límites axiales de servicio y diseño de 0.25 y 0.35 veces f′c del pilote por Ag.',
    ...metodoArmado,
  ];
  const { filas, verificaciones } = resumenCabezal(d, r);
  const croquis = '<figure style="break-inside:avoid">' + plantaCabezal(d, r) +
    '<figcaption>Planta · B horizontal y L vertical. Los círculos indican pilotes y el rectángulo central, la columna.</figcaption></figure>';
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'cabezal', croquis);
}

module.exports = { resumenCabezal, memoriaCabezalHtml, plantaCabezal };
