function tieneArmado(r) {
  return r?.longitudinalInferior
    ? [r.longitudinalInferior, r.longitudinalSuperior, r.transversal1, r.transversal2].every(f => f.cumple)
    : Boolean(r?.flexionX?.cumple && r.flexionY.cumple);
}

// El tanteo devuelve las dimensiones adoptadas en el resultado.
function armadoZapata({ entrada: d, resultado: r }) {
  if (!tieneArmado(r)) throw new Error('La sección no cumple a flexión.');
  const B = r.B ?? d.B, L = r.L ?? d.L, h = r.h ?? d.h;
  const rec = d.recubrimiento ?? 75, db = d.diametro ?? 16;
  if (r.longitudinalInferior) {
    const barras = [
      ['Longitudinal inferior', r.longitudinalInferior],
      ['Longitudinal superior', r.longitudinalSuperior],
      ['Transversal columna 1', r.transversal1],
      ['Transversal columna 2', r.transversal2],
    ].map(([eje, f]) => ({
      eje, cantidad: f.barras, separacion: f.separacion, ancho: f.ancho,
      longitud: (f.ancho == null ? L : B) - 2 * rec / 1000,
    }));
    return { B, L, h, rec, db, barras };
  }
  const barras = [r.flexionX, r.flexionY].map((f, i) => ({
    eje: i ? 'Y' : 'X', cantidad: f.barras, separacion: f.separacion,
    longitud: (i ? L : B) - 2 * rec / 1000,
  }));
  return { B, L, h, rec, db, barras, Df: Math.max(d.Df ?? h, h), cx: d.cx, cy: d.cy };
}

function acerosZapataCsv(caso) {
  const { db, barras } = armadoZapata(caso);
  const kgPorMetro = Math.PI * (db / 1000) ** 2 / 4 * 7850;
  const filas = ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg'];
  let total = 0;
  for (const { eje, cantidad, longitud } of barras) {
    const peso = cantidad * longitud * kgPorMetro;
    total += peso;
    filas.push([eje, db, cantidad, longitud.toFixed(2), peso.toFixed(1)].join(','));
  }
  filas.push('Total,,,,' + total.toFixed(1));
  return filas.join('\n') + '\n';
}

module.exports = { tieneArmado, armadoZapata, acerosZapataCsv };
