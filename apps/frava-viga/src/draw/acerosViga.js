const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { diametroPielInicial } = require('../calc/detalle');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { areaBarra, seccionViga } = require('../calc/seccion');
const { seccionT } = require('../calc/seccionT');

// Sólo el motor de cortante usa la altura equivalente. El dibujo conserva h.
function cortanteAlma({ entrada, resultado, ok, errores }, { Vu, fyt, ramas }) {
  if (!ok) throw new Error(errores.join(' '));
  if (!resultado.barras) throw new Error('La sección no tiene armado de flexión. Aumente la sección.');
  const { b, h, d1, fc, fy, estribo, cc, diametro } = seccionT(entrada);
  return { b, h: h - (d1 - resultado.d), fc, fy, estribo, recubrimiento: cc - estribo, diametro, Vu, fyt, ramas };
}

function cantidadEstribos(luz, s) {
  return s ? Math.floor(luz * 1000 / s + 1e-9) + 1 : 0;
}

function armadoViga(luz, flexion, cortante) {
  if (!positivo(luz)) throw new Error('La luz de la viga debe ser positiva.');
  for (const salida of [flexion, cortante]) {
    if (!salida.ok) throw new Error(salida.errores.join(' '));
  }
  const f = flexion.resultado, c = cortante.resultado;
  if (f.barras == null) throw new Error('La sección no tiene armado de flexión. Aumente la sección.');
  const porCapas = Array.isArray(f.barras);
  const d = porCapas ? seccionT(flexion.entrada) : seccionViga(flexion.entrada);
  const esperada = porCapas ? seccionViga(cortanteAlma(flexion, cortante.entrada)) : d;
  const otra = seccionViga(cortante.entrada);
  if (Object.keys(esperada).some(k => esperada[k] !== otra[k])) {
    throw new Error('Flexión y cortante deben tener la misma sección y materiales.');
  }
  const rec = d.cc - d.estribo;
  const cantidad = cantidadEstribos(luz, c.s);
  const [n1, n2] = porCapas ? f.barras : [f.barras, 0];
  return { luz, d, rec, cantidad, n1, n2, f, c, diametroPiel: flexion.entrada.diametroPiel ?? diametroPielInicial, Mu: flexion.entrada.Mu, Vu: cortante.entrada.Vu };
}

function acerosVigaCsv(armado) {
  return planillaViga(armado).csv;
}

function planillaViga(armado) {
  if (armado.sismica || armado.torsion) return planilla(armado.filas, 4);
  const { luz, d, rec, cantidad, n1, n2, f, diametroPiel } = armado;
  const filas = [['Inferior', d.diametro, n1 + n2, luz]];
  if (cantidad) filas.push(['Estribo', d.estribo, cantidad, 2 * (d.b + d.h - 4 * rec) / 1000]);
  if (f.detalle?.piel) filas.push(['Piel', diametroPiel, 2 * f.detalle.piel.n, luz]);
  return planilla(filas, 2);
}

function planilla(filas, decimales) {
  const csv = ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg'];
  let total = 0;
  for (const [pos, db, n, largo] of filas) {
    const peso = n * largo * areaBarra(db) / 1e6 * 7850;
    total += peso;
    csv.push([pos, db, Number(numeroVisible(n)), numeroVisible(largo, decimales), peso.toFixed(1)].join(','));
  }
  return { total, csv: [...csv, 'Total,,,,' + total.toFixed(1)].join('\n') + '\n' };
}

module.exports = { cantidadEstribos, cortanteAlma, armadoViga, planillaViga, acerosVigaCsv };
