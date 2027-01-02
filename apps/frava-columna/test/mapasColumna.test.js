const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { mapasColumna } = require('../src/draw/mapasColumna');
const { vistaColumna } = require('../src/draw/planosColumna');
const { memorias } = require('../tools/memorias_columna');

for (const [tipo, datos] of Object.entries(inicial)) test(tipo + ' · vistas y valores de diseño', () => {
  const caso = calcular(tipo, datos);
  assert.deepEqual(mapasColumna(tipo, { ok: false }), []);
  const mapas = mapasColumna(tipo, caso);
  assert.equal(mapas.length, tipo === 'verificar' ? 2 : 1);
  for (const m of mapas) {
    assert.deepEqual(mapasColumna(tipo, caso, m.id), [m]);
    const valor = m.valores[m.ys.indexOf(m.punto.y)][m.xs.indexOf(m.punto.x)];
    const r = caso.resultado;
    assert.ok(Math.abs(valor - (r.relacion ?? r.delta ?? (r.separacionMaxima == null ? 1 : r.separacionMaxima / 10))) < 1e-8);
    if (m.id === 'interaccion') {
      assert.ok(m.xs[0] > 0 && m.ys[0] > 0 && m.contorno[0].length > 5);
    }
  }
  const iso = vistaColumna(tipo, caso, '3d');
  assert.notEqual(iso, vistaColumna(tipo, caso, '3d', { giro: 30, elevacion: 15 }));
  for (const id of ['planta', 'perfil', '3d']) {
    const svg = vistaColumna(tipo, caso, id);
    if (tipo === 'esbeltez' && id === 'planta') assert.equal(svg, '');
    else assert.match(svg, /^<svg/);
    assert.doesNotMatch(svg, /undefined|NaN|Infinity/);
  }
});

for (const Pu of [200, 500]) test('Amplificación y memoria con Pu = ' + Pu, () => {
  const caso = calcular('esbeltez', { ...inicial.esbeltez, Pu });
  assert.equal(caso.resultado.cumple, Pu === 200);
  const [m] = mapasColumna('esbeltez', caso);
  assert.equal(m.limite.valor, 1.4);
  const html = memorias.esbeltez(caso.entrada, caso.resultado);
  assert.match(html, /Verificaciones[\s\S]*Esquema de diseño[\s\S]*Gráficas de diseño[\s\S]*Observaciones/);
  assert.ok(html.includes('● Diseño (' + Pu.toFixed(2) + ', ' + caso.resultado.delta.toFixed(2) + ')'));
  assert.ok(html.includes((.75 * caso.resultado.Pc).toFixed(1) + ' kN'));
});

test('El perfil de esfuerzos usa cada eje verificado y el armado cambia con el paso', () => {
  const caso = calcular('verificar', { ...inicial.verificar, Muy: 60 });
  const html = memorias.verificar(caso.entrada, caso.resultado);
  for (const eje of ['X', 'Y']) assert.ok(html.includes('Flexión · eje ' + eje + ' · Esfuerzos'));
  assert.notEqual(vistaColumna('verificar', caso, '3d'),
    vistaColumna('verificar', { ...caso, separacionEstribos: 80 }, '3d'));
});

test('Los puntos inestables se dejan en blanco y el dato de diseño conserva su valor', () => {
  const caso = calcular('esbeltez', { ...inicial.esbeltez, seccion: 'circular' });
  const [mapa] = mapasColumna('esbeltez', caso);
  assert.ok(mapa.valores.flat().includes(null));
  assert.equal(mapa.valores[mapa.ys.indexOf(mapa.punto.y)][mapa.xs.indexOf(mapa.punto.x)], caso.resultado.delta);
});

test('Pared esbelta · la vista conserva la sección sin inventar resistencia', () => {
  const { ejemplos } = require('../src/ui/datosAxiales');
  const tipo = 'acero-armada';
  const caso = calcular(tipo, { ...ejemplos.cajon, espesor: 4 });
  assert.equal(caso.resultado.cumpleParedes, false);
  assert.deepEqual(mapasColumna(tipo, caso), []);
  assert.match(vistaColumna(tipo, caso, 'planta'), /Cajón/);
  assert.match(memorias[tipo](caso.entrada, caso.resultado), /Sin curva de resistencia/);
});

test('Cargas circulares · la espiral usa el paso por cuantía y la interacción se restringe a compresión positiva', () => {
  const trans = calcular('transversal', { ...inicial.transversal, seccion: 'circular', refuerzoTransversal: 'espiral', separacion: 50 });
  const [paso] = mapasColumna('transversal', trans);
  assert.equal(paso.valores[8][8], trans.resultado.pasoMaximoPorCuantia / 10);
  assert.equal(paso.limite.valor, 5);
  const caso = calcular('verificar', { ...inicial.verificar, seccion: 'circular', Mux: -25, Muy: 10 });
  const [pm, biaxial] = mapasColumna('verificar', caso);
  assert.ok(pm.xs.every(x => x > 0) && pm.ys.every(y => y > 0));
  assert.equal(pm.punto, undefined);
  assert.equal(biaxial.punto.x, -25);
});

test('Con Cm bajo el mapa cruza el límite a la longitud de diseño', () => {
  const caso = calcular('esbeltez', { ...inicial.esbeltez, M1: -40, Pu: 100 });
  const [m] = mapasColumna('esbeltez', caso);
  const fila = m.valores[m.ys.indexOf(m.punto.y)];
  assert.equal(m.decimales, 3);
  assert.ok(m.xs.at(-1) <= .75 * caso.resultado.Pc);
  assert.ok(fila.some(v => v > m.limite.valor));
  assert.equal(fila[m.xs.indexOf(100)], caso.resultado.delta);
});
