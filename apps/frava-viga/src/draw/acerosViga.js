const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { areaBarra, seccionViga } = require('../calc/seccion');

function armadoViga(luz, flexion, cortante) {
  if (!positivo(luz)) throw new Error('La luz de la viga debe ser positiva.');
  for (const salida of [flexion, cortante]) {
    if (!salida.ok) throw new Error(salida.errores.join(' '));
  }
  const f = flexion.resultado, c = cortante.resultado;
  if (f.barras == null) throw new Error('La sección no tiene armado de flexión. Aumente la sección.');
  const d = seccionViga(flexion.entrada), otra = seccionViga(cortante.entrada);
  if (Object.keys(d).some(k => d[k] !== otra[k])) {
    throw new Error('Flexión y cortante deben tener la misma sección y materiales.');
  }
  const rec = d.cc - d.estribo;
  const cantidad = c.s ? Math.floor(luz * 1000 / c.s + 1e-9) + 1 : 0;
  return { luz, d, rec, cantidad, f, c, Mu: flexion.entrada.Mu, Vu: cortante.entrada.Vu };
}

function acerosVigaCsv({ luz, d, rec, cantidad, f }) {
  const filas = [['Inferior', d.diametro, f.barras, luz]];
  if (cantidad) filas.push(['Estribo', d.estribo, cantidad, 2 * (d.b + d.h - 4 * rec) / 1000]);
  const csv = ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg'];
  let total = 0;
  for (const [pos, db, n, largo] of filas) {
    const peso = n * largo * areaBarra(db) / 1e6 * 7850;
    total += peso;
    csv.push([pos, db, n, largo.toFixed(2), peso.toFixed(1)].join(','));
  }
  return [...csv, 'Total,,,,' + total.toFixed(1)].join('\n') + '\n';
}

module.exports = { armadoViga, acerosVigaCsv };
