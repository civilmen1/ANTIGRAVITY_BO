const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { diagramaSvg, graficoVerificacion } = require('../src/draw/diagramaSvg');
const { casos, memorias } = require('../tools/memorias_columna');

test('El factor sigue al refuerzo hasta editarlo y admite coma decimal', () => {
  const espiral = { ...inicial.diagrama, refuerzoTransversal: 'espiral' };
  const base = calcular('diagrama', espiral);
  assert.equal(base.entrada.factorPnMax, 0.8);
  const { entrada, resultado } = calcular('diagrama', { ...espiral, factorPnMax: '0,79' });
  assert.equal(entrada.factorPnMax, 0.79);
  assert.match(memorias.diagrama(entrada, resultado), /factorPnMax<\/td><td>0.79<\/td><td><\/td><td>Usuario/);
});

test('Los campos borrados impiden emitir una memoria, incluso si el motor tiene valor por defecto', () => {
  for (const [tipo, campo] of [['diagrama', 'recubrimiento'], ['verificar', 'Muy'], ['esbeltez', 'betaDns']]) {
    const salida = calcular(tipo, { ...inicial[tipo], [campo]: '' });
    assert.equal(salida.ok, false);
    assert.ok(salida.errores.length);
    assert.match(salida.notas[0], /NSR-10/);
  }
});

test('Avisos independientes de cuantía, resistencia y amplificación', () => {
  const v = calcular('verificar', { ...inicial.verificar, cuantiaMax: 0.012, Pu: 5000 });
  assert.match(v.avisos.join(' '), /cuantía.*Pu es mayor/);
  assert.match(calcular('esbeltez', inicial.esbeltez).avisos.join(' '), /δ supera 1,4/);
  const corta = calcular('esbeltez', { ...inicial.esbeltez, lu: 1000 });
  assert.deepEqual(corta.avisos, []);
  assert.doesNotMatch(memorias.esbeltez(corta.entrada, corta.resultado), /Carga crítica Pc|No cumple/);
});

test('El tope axial es horizontal y el gráfico conserva los puntos del motor', () => {
  const { resultado } = calcular('diagrama', inicial.diagrama);
  const original = structuredClone(resultado);
  const svg = diagramaSvg(resultado);
  const curvas = [...svg.matchAll(/<polyline points="([^"]+)"/g)];
  assert.equal(curvas.length, 2);
  const [a, b] = curvas[1][1].split(' ').map(p => p.split(',').map(Number));
  assert.equal(a[1], b[1]);
  assert.ok(b[0] > a[0]);
  assert.deepEqual(resultado, original);
});

for (const [id, [tipo, datos]] of Object.entries(casos)) {
  test(id + ' · memoria con historial y observaciones', () => {
    const { entrada, resultado } = calcular(tipo, datos);
    const html = memorias[tipo](entrada, resultado, { revisiones: [{ rev: 1, motivo: 'A & B' }] });
    assert.ok(html.includes('A &amp; B'));
    for (const texto of [...resultado.avisos, ...resultado.notas]) assert.ok(html.includes(texto));
    assert.doesNotMatch(html, /undefined|NaN|Infinity|FRAVA Canal/);
    if (tipo === 'diagrama') assert.equal((html.match(/<td>Punto \d+<\/td>/g) || []).length, 26);
    if (id === 'columna-uniaxial') assert.ok(html.includes(graficoVerificacion(entrada)));
  });
}
