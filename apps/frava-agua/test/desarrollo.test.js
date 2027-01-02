const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');
const { casos, casosObras, casosRed, casoVertiente, casosColector, casoPluvial, casosColectorTabla, casoPluvialTabla } = require('../tools/casos_agua');
const { calcularPoblacion, indiceDesdeCensos, METODOS } = require('../src/calc/poblacion');
const { calcularVertiente } = require('../src/calc/captacion');
const { calcularRed } = require('../src/calc/red');
const { calcularAduccion } = require('../src/calc/aduccion');
const { calcularSumidero } = require('../src/calc/sumideros');
const { calcularSanitario } = require('../src/calc/sanitario');
const { calcularPluvial } = require('../src/calc/pluvial');
const { memoriaPluvialHtml, memoriaSumideroHtml } = require('../src/draw/memoriaPluvial');
const { memoriaPoblacionHtml } = require('../src/draw/memoriaPoblacion');
const { memoriaCaptacionHtml } = require('../src/draw/memoriaCaptacion');
const { memoriaRedHtml } = require('../src/draw/memoriaRed');
const { memoriaAduccionHtml } = require('../src/draw/memoriaAduccion');
const { memoriaTanqueHtml } = require('../src/draw/memoriaTanque');
const { memoriaRompePresionHtml } = require('../src/draw/memoriaRompePresion');
const { memoriaSanitarioHtml } = require('../src/draw/memoriaSanitario');

function comprobar(id, caso, r, memoria) {
  test(id + ' · ' + caso, () => {
    assert.ok(r.ok, r.errores.join());
    const html = memoria(r);
    const pasos = revisar('agua-' + id + '-0', html, { sinControles: true });
    assert.deepEqual(circulares(pasos), []);
    assert.ok(pasos.every(p => p[3] !== "−0"));
    if (r.tramos?.length > 8) assert.match(html, /casos críticos/);
  });
}

for (const metodo of Object.keys(METODOS)) {
  const censos = { P1: 1500, P2: 2000, t1: 10 };
  const i = indiceDesdeCensos({ ...censos, metodo, n: 10 });
  comprobar('poblacion', metodo, calcularPoblacion({ metodo, censos, i, Po: 1000, t: 20,
    zona: 'valles', Do: 70, d: 1, k1: 1.3, densidad: 80, incendio: 'si' }), memoriaPoblacionHtml);
}
for (const tipo of ['ladera','fondo']) comprobar('captacion', tipo,
  calcularVertiente({ ...casoVertiente, tipo, cSol: 0.1, tSol: 5 }), memoriaCaptacionHtml);
for (const [nombre, calcular, d] of casosObras) {
  const r = calcular(d);
  comprobar(r.obra, nombre, r, r.obra === 'tanque' ? memoriaTanqueHtml : memoriaRompePresionHtml);
}
for (const [nombre, d] of Object.entries({ ...casos, automatico: { ...casos.corto, D: undefined },
  altitud: { perfil: [[0, 3000], [600, 2940], [700, 2945], [1600, 2850], [1700, 2853], [4000, 2670]], Q: 4.5, D: 0.0762 },
  darcy: { ...casos.diametros, metodo: 'dw', E: 2.1e10, e: 0.004 } })) {
  comprobar('aduccion', nombre, calcularAduccion(d), memoriaAduccionHtml);
}
for (const [nombre, d] of Object.entries(casosRed)) comprobar('red', nombre, calcularRed(d), memoriaRedHtml);
comprobar('sanitario', 'red extensa', calcularSanitario(casosColector.colector_largo), memoriaSanitarioHtml);
for (const metodo of ['harmon','babbit','flores','k1k2','popel']) {
  comprobar('sanitario', metodo, calcularSanitario({ ...casosColector.colector_caidas, metodo, k1: 1.3, k2: 1.6 }), memoriaSanitarioHtml);
}
for (const metodo of ['FAA','Kerby','SCS','Kirpich']) {
  comprobar('pluvial', metodo, calcularPluvial({ ...casoPluvial, escurrimiento: { metodo, L: 30, S: 0.02, m: 0.1, a: 2, urbano: true } }), memoriaPluvialHtml);
}
for (const I of [0.01,0.075,0.1]) comprobar('sumidero', 'pendiente ' + I, calcularSumidero({ I }), memoriaSumideroHtml);
for (const tipoBajo of ['ventana','reja','combinado']) {
  for (const y of [0.1,0.13]) comprobar('sumidero', tipoBajo + ' bajo ' + y, calcularSumidero({ tipoBajo, puntoBajo: true, y }), memoriaSumideroHtml);
}

const porArea = casosColectorTabla.colector_caidas;
comprobar('sanitario', 'aporte por área', calcularSanitario({
  ...porArea, tramos: porArea.tramos.map(t => ({ ...t, area_ha: 0.3 })),
}), memoriaSanitarioHtml);
comprobar('pluvial', 'IDF propia con aporte sanitario', calcularPluvial({
  ...casoPluvialTabla, estacion: 'propia', ecuacion: { c: 120, m: 0.6, n: 0.85 }, factorClimatico: 1.1,
  tramos: casoPluvialTabla.tramos.map(t => ({ ...t, Qsanitario: 3 })),
}), memoriaPluvialHtml);
comprobar('sumidero', 'calle ancha con barras transversales', calcularSumidero({
  calle: 24, I: 0.075, transversalBarras: true,
}), memoriaSumideroHtml);

const largo = casosColector.colector_largo;
for (const [tipo, calcular, datos, memoria, limites] of [
  ['sanitario', calcularSanitario, largo, memoriaSanitarioHtml, ['Velocidad', 'Llenado']],
  ['pluvial', calcularPluvial, { camaras: largo.camaras, tramos: largo.tramos.replace(/$/gm, ' 0.3 0.6') },
    memoriaPluvialHtml, ['Velocidad', 'Tensión tractiva']],
  ['red', calcularRed, { Pf: 2500, tramos: largo.tramos,
    nudos: largo.camaras.split('\n').map((fila, i) => i ? fila + ' 1' : 'C1 0 0 120 R').join('\n') },
    memoriaRedHtml, ['Velocidad máxima', 'Velocidad mínima']],
]) {
  test(tipo + ' · verificaciones completas y desarrollo de incumplimientos repetidos', () => {
    const r = calcular(datos);
    assert.ok(r.ok && r.tramos.length > 8, r.errores.join());
    revisar('agua-' + tipo + '-0', memoria(r));
    // Simular dos incumplimientos en la salida del motor, solo uno de ellos extremo.
    const fallos = r.tramos.slice(10, 12);
    fallos[0].v = 7;
    fallos[1].v = 6;
    const nudos = (r.nudos ?? []).filter(n => !n.reservorio);
    const baja = nudos.slice(10, 12);
    baja.forEach((n, i) => { n.presion = r.presionMin - 2 + i; });
    const html = memoria(r);
    const tabla = html.split('<table class="controles">')[1].split('</table>')[0];
    const filas = [...tabla.matchAll(/<tr><td>(.*?) · (.*?) · .*?<\/td><td>.*?<\/td><td>.*?<\/td><td[^>]*>(.*?)<\/td>/g)];
    const esperadas = [...r.tramos.flatMap(t => limites.map(l => t.id + ' · ' + l)),
      ...nudos.flatMap(n => [n.id + ' · Presión', n.id + ' · Estática'])];
    assert.deepEqual(filas.map(([, id, limite]) => id + ' · ' + limite).sort(), esperadas.sort());
    for (const { id } of [...fallos, ...baja]) {
      const nudo = baja.some(n => n.id === id);
      assert.ok(filas.some(([, elemento, limite, estado]) => elemento === id &&
        limite === (nudo ? 'Presión' : limites[0]) && estado === 'No cumple'));
      const grupo = nudo ? 'Nudo ' + id : tipo === 'red' ? 'Tramo ' + id + ' · caudal final' : 'Colector ' + id;
      assert.ok(html.includes('>' + grupo + '</th></tr><tr data-paso>'), grupo);
    }
  });
}
