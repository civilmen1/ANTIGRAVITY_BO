const test = require('node:test');
const assert = require('node:assert/strict');
const { casosColector } = require('../tools/casos_agua');
const { calcularSanitario } = require('../src/calc/sanitario');
const { datosLaminaCamara, elegirCamara, laminaCamaraHtml } = require('../src/draw/laminaCamara');
const { formatoBO: fmt } = require('../src/draw/perfilAduccion');

for (const [caso, conCaida] of [['colector_caidas', true], ['colector_largo', false]]) {
  test(`CI-01 para ${caso} conserva cotas calculadas y cuatro vistas`, () => {
    const r = calcularSanitario(casosColector[caso]);
    const c = elegirCamara(r);
    assert.equal(c.profundidad, Math.max(...r.camaras.map((n) => n.profundidad)));
    assert.equal(c.caida > 0, conCaida);
    const datos = datosLaminaCamara(r);
    assert.equal(datos.cajetin.lamina, 'CI-01');
    const filas = new Map(datos.filas);
    assert.equal(filas.get('Cota de fondo'), `${fmt(c.fondo, 3)} m`);
    for (const t of r.tramos) {
      if (t.b === c.id) assert.equal(filas.get(`Entrada ${t.id}`), `${fmt(t.fondoB, 3)} m`);
      if (t.a === c.id) assert.equal(filas.get(`Salida ${t.id}`), `${fmt(t.fondoA, 3)} m`);
    }
    const html = laminaCamaraHtml(r);
    for (const nombre of ['PLANTA', 'CORTE A-A', 'CORTE B-B', '3D']) assert.ok(html.includes(nombre));
    assert.equal(datosLaminaCamara(r, {}, r.camaras[0].id).subtitulo, r.camaras[0].id);
  });
}
