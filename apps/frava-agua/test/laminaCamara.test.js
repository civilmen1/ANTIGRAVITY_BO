const test = require('node:test');
const assert = require('node:assert/strict');
const { casosColector } = require('../tools/casos_agua');
const { calcularSanitario } = require('../src/calc/sanitario');
const { datosLaminaCamara, elegirCamara, laminaCamaraHtml } = require('../src/draw/laminaCamara');
const { assertRotulosSeparados } = require('./planosCaptacion.test');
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
    const longitudinal = datos.grupos[2];
    assertRotulosSeparados([longitudinal]);
    const ticks = longitudinal.trazos.filter(({ capa, puntos: [a, b, ...resto] }) =>
      capa === 'C-ANNO-DIMS' && b && !resto.length && a[1] === b[1] &&
      a[0] === longitudinal.centro[0] + 29.5 && b[0] === longitudinal.centro[0] + 32.5);
    const salidaIgualFondo = r.tramos.some((t) => t.a === c.id && fmt(t.fondoA, 3) === fmt(c.fondo, 3));
    assert.equal(ticks.length, salidaIgualFondo ? 3 : 4);
    const corte = datos.figura((x, y) => [x, y]);
    assert.ok(corte.includes(`Terreno ${fmt(c.terreno, 3)} m`));
    assert.ok(corte.includes(`Fondo${salidaIgualFondo ? ' = salida' : ''} ${fmt(c.fondo, 3)} m`));
    const entrada = r.tramos.find((t) => t.b === c.id);
    const salida = r.tramos.find((t) => t.a === c.id);
    if (entrada) assert.ok(corte.includes(`Entrada ${fmt(entrada.fondoB, 3)} m`));
    if (salida && !salidaIgualFondo) assert.ok(corte.includes(`Salida ${fmt(salida.fondoA, 3)} m`));
    const html = laminaCamaraHtml(r);
    for (const nombre of ['PLANTA', 'CORTE A-A', 'CORTE B-B', '3D']) assert.ok(html.includes(nombre));
    assert.equal(datosLaminaCamara(r, {}, r.camaras[0].id).subtitulo, r.camaras[0].id);
  });
}
