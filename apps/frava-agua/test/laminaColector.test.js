const assert = require('node:assert/strict');
const test = require('node:test');
const { casosColector } = require('../tools/casos_agua');
const { calcularSanitario, ROTULO } = require('../src/calc/sanitario');
const { laminaColectorHtml, dxfColector, dibujoHojaColector } = require('../src/draw/laminaColector');
const { IZQUIERDA } = require('../src/draw/perfilComun');
const { ORIGEN_VISTAS } = require('../../frava-canal/src/draw/laminaA3');
const { geometriaCamara, vista3dCamara } = require('../src/draw/vista3dCamara');

test('perfil de 30 cámaras sin huecos ni solapes de guitarra', () => {
  const r = calcularSanitario(casosColector.colector_largo);
  assert.ok(r.ok);
  const { hojas, html } = laminaColectorHtml(r);
  assert.ok(hojas.length > 1 && hojas.length <= 8);
  assert.equal(hojas[0].desde, 0);
  assert.equal(hojas.at(-1).hasta, r.tramos.reduce((suma, t) => suma + t.L, 0));
  assert.deepEqual(hojas.flatMap((h) => h.camaras.map((c) => c.id)), r.camaras.map((c) => c.id));
  assert.ok(html.includes(ROTULO));
  assert.doesNotMatch(html, /preliminar/i);
  for (const [i, hoja] of hojas.entries()) {
    if (i) assert.equal(hoja.desde, hojas[i - 1].hasta);
    const { guitarra, grupo } = dibujoHojaColector(hoja);
    for (const c of hoja.camaras) {
      const x = IZQUIERDA + (c.x - hoja.desde) * 1000 / hoja.escalaH;
      const columna = guitarra.find(({ fila, valor }) => fila === 0 && valor === c.id);
      assert.ok(Math.abs(columna.centro - x) < 0.5);
      const llamadas = grupo.trazos.filter(({ contorno }) => contorno === '#50626D');
      assert.ok(llamadas.some(({ puntos }) => Math.abs(puntos[0][0] + ORIGEN_VISTAS[0] - x) < 0.5));
      assert.ok(llamadas.every(({ puntos }) => puntos[0][0] === puntos[1][0]));
    }
    const continuacion = guitarra.find(({ fila, valor }) => fila === 0 && valor.endsWith('(cont.)'));
    if (continuacion) assert.equal(continuacion.centro, IZQUIERDA);
    assert.ok(hoja.exageracion <= 20);
    for (const [j, a] of guitarra.entries()) {
      for (const b of guitarra.slice(j + 1)) {
        assert.ok(a.derecha <= b.izquierda || b.derecha <= a.izquierda || a.abajo <= b.arriba || b.abajo <= a.arriba);
      }
    }
    assert.ok(dxfColector(r, {}, i + 1).includes(ROTULO));
  }
  assert.equal(laminaColectorHtml(r, { inicio: 'C26' }).hojas[0].camaras[0].id, 'C26');
});

test('la cámara usa la profundidad calculada y diámetros geométricos de 1,20 y 0,60 m', () => {
  const r = calcularSanitario(casosColector.colector_caidas);
  const c = r.camaras.find((camara) => camara.caida > 0 && camara.id !== r.camaras.at(-1).id);
  assert.ok(c);
  const { caras } = geometriaCamara(r, c.id);
  const base = caras.filter(({ parte }) => parte === 'cilindro').map(({ puntos3d }) => puntos3d[0]);
  const boca = caras.filter(({ parte }) => parte === 'boca').map(({ puntos3d }) => puntos3d[0]);
  const diametroX = (puntos) => Math.max(...puntos.map(([x]) => x)) - Math.min(...puntos.map(([x]) => x));
  assert.equal(diametroX(base), 1.2);
  assert.equal(diametroX(boca), 0.6);
  assert.ok(boca.every(([, , z]) => z === c.profundidad));
  for (const parte of ['caída', 'canaleta', 'entrada', 'salida']) assert.ok(caras.some((cara) => cara.parte === parte));
  const svg = vista3dCamara(r, c.id);
  assert.ok(svg.includes(ROTULO));
  assert.notEqual(vista3dCamara(r, c.id, { giro: 15, elevacion: 30 }), svg);
  assert.notEqual(vista3dCamara(r, c.id, { zoom: 2 }), svg);
});
