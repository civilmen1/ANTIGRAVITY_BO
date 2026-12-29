const { dimensionesColumna, ejeBarra } = require('./seccion');

function detalleColumna(datos, avisos = [], traccion) {
  const { b, h, circular } = dimensionesColumna(datos);
  const { armado, fc = 21, fy = 420 } = datos;
  const { barrasX, barrasY, barras, diametro: db, recubrimiento = 40 } = armado;
  const d0 = ejeBarra(armado);
  const separacion = circular ? { x: (b - 2 * d0) * Math.sin(Math.PI / barras) - db }
    : { x: (b - 2 * d0) / (barrasX - 1) - db, y: (h - 2 * d0) / (barrasY - 1) - db };
  const separacionMinima = Math.max(1.5 * db, 40);
  const libre = Math.min(...Object.values(separacion));
  const cumpleSeparacion = libre >= separacionMinima;
  const grapas = (n, s) => circular || datos.refuerzoTransversal === 'espiral' ? 0
    : s > 150 ? n - 2 : Math.floor((n - 2) / 2);
  const detalle = { separacion, separacionMinima,
    grapasX: grapas(barrasX, separacion.x), grapasY: grapas(barrasY, separacion.y) };
  if (!cumpleSeparacion) avisos.push('La separación libre entre barras es menor que el mínimo (C.7.6.3, p. 107).');
  if (recubrimiento < 40) avisos.push('Recubrimiento menor de 40 mm (C.7.7.1, pp. 108–109).');
  if (traccion !== undefined) {
    const longitud = traccion
      ? 1.3 * fy * db / ((db <= 20 ? 2.1 : 1.7) * Math.sqrt(fc))
      : (fy <= 420 ? 0.071 * fy : 0.13 * fy - 24) * db * (fc < 21 ? 4 / 3 : 1);
    detalle.empalme = { traccion, longitud: Math.max(300, longitud) };
    if (libre - db < separacionMinima) avisos.push('La separación libre en el empalme es menor que el mínimo (C.7.6.4, p. 107).');
  }
  return { detalle, cumpleSeparacion };
}

module.exports = { detalleColumna };
