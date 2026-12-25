const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { casos, memorias } = require('../tools/memorias_viga');

test('Barras opcionales, coma decimal y campos obligatorios borrados', () => {
  const s = calcular('flexion', { ...inicial.flexion, Mu: '150,5', barras: '' });
  assert.equal(s.entrada.Mu, 150.5);
  assert.ok(!('barras' in s.entrada));
  assert.ok(s.resultado.cumple);
  for (const tipo of Object.keys(inicial)) {
    for (const k of Object.keys(inicial[tipo])) {
      const invalido = calcular(tipo, { ...inicial[tipo], [k]: '' });
      assert.equal(invalido.ok, false, tipo + ' ' + k);
      assert.ok(invalido.errores.length && invalido.notas.length >= 2);
    }
  }
});

test('Flexión identifica dispensa, sección insuficiente y fallas de barras adoptadas', () => {
  const caso = cambios => calcular('flexion', { ...inicial.flexion, ...cambios });
  assert.match(caso({ Mu: 20 }).avisos.join(), /4\/3/);
  const s = caso({ Mu: 900 });
  assert.match(s.avisos.join(), /Aumente la sección/);
  const html = memorias.flexion(s.entrada, s.resultado);
  assert.match(html, /Acero requerido As<\/td><td>—/);
  assert.doesNotMatch(html, /NaN|undefined|null/);
  const avisos = caso({ b: 500, barras: 2 }).avisos.join();
  for (const texto of ['φMn', 'mínimo', 'fisuración']) assert.ok(avisos.includes(texto));
  assert.match(caso({ barras: 8, diametro: 25 }).avisos.join(), /εt/);
});

test('Cortante distingue los tres regímenes y el exceso de Vs', () => {
  for (const [Vu, tipo] of [[25, 'Ninguno'], [70, 'Mínimos'], [180, 'Calculados']]) {
    const s = calcular('cortante', { ...inicial.cortante, Vu });
    const html = memorias.cortante(s.entrada, s.resultado);
    assert.ok(html.includes(tipo));
    if (Vu === 25) assert.match(html, /Separación de estribos<\/td><td>—/);
  }
  assert.match(calcular('cortante', { ...inicial.cortante, Vu: 520 }).avisos.join(), /Vs/);
});

test('Flecha avisa por altura y por cada límite superado', () => {
  const s = calcular('flecha', { ...inicial.flecha, L: 10, wL: 50 });
  assert.equal(s.avisos.length, 3);
  assert.match(s.avisos.join(), /C\.9\.5\(a\)/);
});

test('Control documental y observaciones de los cuatro ejemplos', () => {
  for (const [id, datos] of Object.entries(casos)) {
    const tipo = id.split('-')[1];
    const { entrada, resultado } = calcular(tipo, datos);
    const html = memorias[tipo](entrada, resultado, { proyecto: 'A & B' });
    assert.match(html, /A &amp; B/);
    const secciones = ['Datos de entrada', 'Método y ecuaciones'];
    if (tipo === 'flexion' || tipo === 'cortante') secciones.push('Desarrollo numérico');
    secciones.push('Resultados', 'Verificaciones', 'Observaciones', 'Control del documento');
    assert.deepEqual(Array.from(html.matchAll(/<h2>(.*?)<\/h2>/g), m => m[1]),
      secciones.map((titulo, i) => `${i + 1}. ${titulo}`));
    assert.match(html, /Cálculo: FRAVA Viga v1\.1\.0/);
    assert.doesNotMatch(html, /FRAVA Canal|FRAVA Muro/);
    const observaciones = html.split(`<h2>${secciones.length - 1}. Observaciones</h2>`)[1].split('<h2>')[0];
    for (const m of [...resultado.notas, ...resultado.avisos]) assert.ok(observaciones.includes(m));
  }
});
