// Coordenadas en mm desde la cara izquierda. El mismo despiece alimenta
// las proyecciones, las dos secciones y la planilla.
function estaciones(luz, r) {
  const { totalEstribos: total, estribosPorExtremo: n, separacionConfinada: sc, resto } = r;
  return Array.from({ length: total }, (_, i) => {
    if (!n) return 50 + i * (luz - 100) / (total - 1);
    if (i < n) return 50 + i * sc;
    if (i >= total - n) return luz - 50 - (total - 1 - i) * sc;
    return 50 + (n - 1) * sc + (i - n + 1) * resto / (total - 2 * n + 1);
  });
}

function armadoSismico(d, r) {
  const { c1, b, h, recubrimiento: rec, estribo, ramas } = d;
  const luz = d.ln * 1000, filas = [], barras = [], aros = [];
  const posiciones = estaciones(luz, r);
  for (const [cara, signo, nombre] of [[r.superior, 1, 'Superior'], [r.inferior, -1, 'Inferior']]) {
    const { apoyo, centro, diametro: db, anchoUtil } = cara;
    const n = Math.max(apoyo, centro), continuas = Math.min(apoyo, centro);
    const ejes = new Set(Array.from({ length: continuas }, (_, j) => Math.round(j * (n - 1) / (continuas - 1))));
    const corte = luz / 4 + cara.d;
    filas.push([nombre + ' continua', db, continuas, (luz + 2 * c1) / 1000]);
    if (apoyo > centro) filas.push(['Superior apoyo', db, 2 * (apoyo - centro), (c1 + corte) / 1000]);
    if (centro > apoyo) filas.push(['Inferior centro', db, centro - apoyo, luz / 2000]);
    for (let i = 0; i < n; i++) {
      const y = anchoUtil * (i / (n - 1) - 0.5), z = signo * (cara.d - h / 2);
      const continua = ejes.has(i);
      const tramos = continua ? [[-c1, luz + c1]] : signo > 0
        ? [[-c1, corte], [luz - corte, luz + c1]] : [[luz / 4, 3 * luz / 4]];
      for (const [inicio, fin] of tramos) barras.push({ inicio, fin, y, z, db, continua, signo });
    }
  }
  const x = b / 2 - rec, z = h / 2 - rec;
  aros.push([[-x, -z], [x, -z], [x, z], [-x, z], [-x, -z]]);
  // C.7.10.5.3. Las ramas interiores abrazan barras de la cara que más ramas exige en el apoyo.
  const guia = r.superior.ramas >= r.inferior.ramas ? r.superior : r.inferior;
  for (let j = 1; j < ramas - 1; j++) {
    const parte = j / (ramas - 1), i = Math.round(parte * (guia.apoyo - 1));
    const y = ramas > guia.apoyo ? x * (2 * parte - 1) : guia.anchoUtil * (i / (guia.apoyo - 1) - 0.5);
    aros.push([[y, -z], [y, z]]);
  }
  if (posiciones.length) {
    filas.push(['Estribo', estribo, posiciones.length, 4 * (x + z) / 1000]);
    if (ramas > 2) filas.push(['Rama interior', estribo, (ramas - 2) * posiciones.length, 2 * z / 1000]);
  }
  return { sismica: true, d, r, luz, filas, barras, aros, posiciones };
}

module.exports = { armadoSismico };
