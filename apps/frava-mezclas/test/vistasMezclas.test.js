const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularObra, ejemplo } = require('../src/ui/datos');
const { entradaAsfalto, ejemploAsfalto } = require('../src/ui/datosAsfalto');
const { calcularAsfalto } = require('../src/calc/asfalto');
const { mapasMezclas } = require('../src/draw/mapasMezclas');
const { vistasMezclas } = require('../src/draw/vistasMezclas');
const { documentoAsfalto } = require('../src/draw/documentoAsfalto');
const { documentoMezclas } = require('../src/draw/documentoMezclas');
const { graficasAsfalto } = require('../src/draw/graficasAsfalto');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');
const d = entradaAsfalto(ejemploAsfalto);

function revisarMemoria(html) {
  assert.match(html, /Verificaciones[\s\S]*Esquema de diseño[\s\S]*Gráficas de diseño[\s\S]*Observaciones/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
}

test('El TMN usa el retenido acumulado y el desarrollo numera desde uno', () => {
  const a = d.aridos[0];
  const entrada = { ...d, aridos: [{ ...a, pasa: { ...a.pasa, 12.5: 94, 9.5: 87 } }] };
  const caso = calcularAsfalto(entrada);
  assert.equal(caso.resultado.tmn, 12.5);
  const html = documentoAsfalto(entrada, caso);
  assert.match(html, /retenido acumulado.*9.5 mm.*12.5 mm/);
  assert.match(html, /G1 = A\/V/);
  assert.doesNotMatch(html, /G0 =/);
});

for (const cumple of [true, false]) {
  test('Hormigón con regla CBH y cumplimiento ' + cumple, () => {
    const { casos } = calcularObra('diseno', { ...ejemplo, regla: 'cbh', exposicion: { S: cumple ? 'S0' : 'S2' } });
    const [c] = casos;
    assert.equal(c.resultado.cumple, cumple);
    for (const [id, campo] of [['cemento', 'cemento'], ['arena', 'arenaSeca']]) {
      const mapas = mapasMezclas('diseno', c, id);
      assert.equal(mapas.length, 1);
      const [{ xs, ys, valores, punto }] = mapas;
      assert.equal(valores[ys.indexOf(punto.y)][xs.indexOf(punto.x)], c.resultado.dosificaciones.cbh[campo]);
    }
    const html = documentoMezclas(casos);
    revisarMemoria(html);
    assert.match(html, /Curva tabulada/);
    assert.match(html, /Volúmenes absolutos/);
    assert.match(html, /Cemento por regla/);
    const [vista] = vistasMezclas('diseno', casos);
    assert.notEqual(vista.generar().xml, vista.generar({ giro: 0 }).xml);
  });

  test('Marshall con cumplimiento ' + cumple, () => {
    const entrada = { ...d, area: 120, espesor: 5, limites: cumple ? {} : { estabilidadMin: 15 } };
    const caso = { entrada, ...calcularAsfalto(entrada) };
    const r = caso.resultado;
    assert.equal(r.cumple, cumple);
    const mapas = mapasMezclas('asfalto', caso);
    assert.deepEqual(mapas.map(m => m.limite.valor), [4, r.limites.vmaMin, r.limites.vfaMax]);
    for (const m of mapas) {
      assert.deepEqual(m.contorno[0], r.contenidos.map(t => [t.pb, t.gmb]));
      assert.ok(m.valores.flat().includes(null));
      assert.ok(m.xs.includes(r.diseno.pb) && m.ys.includes(r.diseno.gmb));
    }
    assert.equal(graficasAsfalto(entrada, r).match(/<svg/g).length, 10);
    const html = documentoAsfalto(entrada, caso);
    revisarMemoria(html);
    assert.deepEqual(circulares(revisar('mezclas-asfalto-0', html)), []);
    assert.match(html, /espesor 5.00 cm/);
    assert.match(html, /Máx. medio/);
  });
}

test('El catálogo separa escalas y no produce mapas', () => {
  const { casos } = calcularObra('catalogo', ejemplo);
  assert.deepEqual(mapasMezclas('catalogo', casos[0]), []);
  assert.deepEqual(mapasMezclas('diseno', { ok: false }), []);
  const html = documentoMezclas(casos);
  revisarMemoria(html);
  assert.match(html, /Cemento por grado/);
  assert.match(html, /Relación a\/c por grado/);
  assert.match(vistasMezclas('catalogo', casos)[0].generar().xml, /H-35/);
});

test('Sin cruce de Va no se inventa una briqueta de diseño ni se pierden los ensayos', () => {
  const entrada = { ...d, briquetas: d.briquetas.slice(0, 9) };
  const caso = { entrada, ...calcularAsfalto(entrada) };
  assert.equal(caso.ok, true);
  assert.deepEqual(mapasMezclas('asfalto', caso), []);
  const html = documentoAsfalto(entrada, caso);
  revisarMemoria(html);
  assert.match(html, /Sin dosificación de diseño/);
  assert.match(html, /Granulometría combinada/);
});

test('La vista previa no evalúa las mallas al abrir el cubo', () => {
  const { casos } = calcularObra('diseno', ejemplo);
  let lecturas = 0;
  const entrada = { ...ejemplo, get fc() { lecturas++; return ejemplo.fc; } };
  const vistas = vistasMezclas('diseno', [{ ...casos[0], entrada }]);
  for (const v of vistas.filter(v => !v.mapa)) assert.match(v.generar().xml, /<svg/);
  assert.equal(lecturas, 0);
  assert.match(vistas.find(v => v.id === 'arena').generar().xml, /Módulo de finura/);
  assert.ok(lecturas > 0);
});
