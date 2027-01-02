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
    assertRotulosSeparados(datos.grupos, []);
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
    const [cx, cy] = longitudinal.centro;
    const k = 1000 / datos.escala;
    const piso = cy - c.profundidad * k / 2;
    const rasante = piso + c.profundidad * k;
    const macizos = longitudinal.trazos.filter(({ relleno }) => relleno);
    const trazosTubo = longitudinal.trazos.filter(({ capa }) => capa === 'C-CANL-AGUA');
    const bordes = trazosTubo.filter(({ puntos }) => puntos.length === 2);
    assert.equal(bordes.length, 4);
    const bordesEntrada = bordes.filter(({ puntos }) => puntos.every(([x]) => x < cx));
    const bordesSalida = bordes.filter(({ puntos }) => puntos.every(([x]) => x > cx));
    assert.equal(bordesEntrada.length, 2);
    assert.equal(bordesSalida.length, 2);
    for (const [i, { puntos: [[x0, y0], [, y1]] }] of bordesEntrada.entries()) {
      assert.equal(y0, y1);
      assert.ok(Math.abs(y0 - (piso + (entrada.fondoB + i * entrada.D - c.fondo) * k)) < 1e-9);
      assert.ok(x0 < cx - 0.8 * k);
    }
    const fondoSalida = piso + (salida.fondoA - c.fondo) * k;
    for (const [i, { puntos: [[x0, y0], [x1, y1]] }] of bordesSalida.entries()) {
      assert.equal(y0, y1);
      assert.ok(Math.abs(y0 - fondoSalida - i * salida.D * k) <= 1);
      assert.ok(x0 < cx + 0.6 * k);
      assert.ok(Math.abs(x1 - (cx + 1.6 * k)) < 1e-9);
    }
    const paredesDerechas = macizos.filter(({ puntos }) => puntos.every(([x]) => x > cx))
      .map(({ puntos }) => {
        const alturas = puntos.map(([, y]) => y);
        return [Math.min(...alturas), Math.max(...alturas)];
      }).sort(([a], [b]) => a - b);
    const huecoSuperior = fondoSalida + (salida.D + 0.04) * k;
    const intervalos = fondoSalida > piso ? [[piso, fondoSalida], [huecoSuperior, rasante]]
      : [[huecoSuperior, rasante]];
    assert.equal(paredesDerechas.length, intervalos.length);
    for (const [i, intervalo] of paredesDerechas.entries()) {
      assert.ok(intervalo.every((y, j) => Math.abs(y - intervalos[i][j]) < 1e-9));
    }
    const canaleta = longitudinal.trazos.find(({ puntos }) =>
      puntos.length === 3 && puntos[1][0] === cx && puntos[1][1] === piso &&
      puntos.at(-1)[0] === bordesSalida[0].puntos[0][0]);
    assert.ok(canaleta);
    assert.ok(Math.abs(canaleta.puntos.at(-1)[1] - fondoSalida) < 1e-9);
    const arranque = conCaida ? trazosTubo.filter(({ puntos }) => puntos.length === 3).at(-1).puntos.at(-1)
      : bordesEntrada[0].puntos.at(-1);
    assert.deepEqual(canaleta.puntos[0], arranque);
    const transversal = datos.grupos[3];
    const radio = salida.D * k / 2;
    const arco = transversal.trazos.find(({ puntos }) => puntos.length === 25);
    assert.ok(arco);
    const pisoTransversal = transversal.centro[1] - c.profundidad * k / 2;
    for (const [x, y] of arco.puntos) {
      assert.ok(y >= pisoTransversal);
      assert.ok(Math.abs(Math.hypot(x - transversal.centro[0], y - pisoTransversal - radio) - radio) < 1e-9);
    }
    const bajante = trazosTubo.filter(({ puntos }) => puntos.length > 2);
    assert.equal(bajante.length, conCaida ? 2 : 0);
    for (const { puntos: [inicio, codo, fin] } of bajante) {
      assert.ok(bordes.some(({ puntos }) => puntos[1].every((v, i) => v === inicio[i])));
      assert.ok(inicio[0] < codo[0] && codo[0] < cx);
      assert.equal(fin[0], codo[0]);
      assert.ok(fin[1] < codo[1] && fin[1] >= piso - 1e-9);
    }
    if (conCaida) assert.ok(corte.includes(`Caída ${fmt(c.caida, 3)} m`));
    if (entrada) assert.ok(corte.includes(`Entrada ${fmt(entrada.fondoB, 3)} m`));
    if (salida && !salidaIgualFondo) assert.ok(corte.includes(`Salida ${fmt(salida.fondoA, 3)} m`));
    const html = laminaCamaraHtml(r);
    for (const nombre of ['PLANTA', 'CORTE A-A', 'CORTE B-B', '3D']) assert.ok(html.includes(nombre));
    assert.equal(datosLaminaCamara(r, {}, r.camaras[0].id).subtitulo, r.camaras[0].id);
  });
}
