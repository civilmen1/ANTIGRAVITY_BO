const test = require('node:test');
const assert = require('node:assert/strict');
const { MENU, abrir } = require('../src/ui/menu');
const { calcular, inicial } = require('../src/ui/datos');
const { ejemplos } = require('../src/ui/datosAxiales');
const { memoriaAxialHtml } = require('../src/draw/memoriaAxial');

test('El menú abre los tres grupos y ofrece solamente memorias para acero y madera', () => {
  assert.deepEqual([...new Set(MENU.map(o => o.grupo))], ['Hormigón', 'Acero', 'Madera']);
  for (const id of ['acero-armada', 'madera']) {
    assert.equal(abrir('inicio', id), id);
    assert.deepEqual(MENU.find(o => o.id === id).entregables, ['Memoria']);
  }
});

test('La sección activa excluye campos ocultos y rechaza factores borrados', () => {
  const d = { ...ejemplos['dos-canales'], ...ejemplos.cajon, angulo: '', Kx: '0,8' };
  const { entrada, ok } = calcular('acero-armada', d);
  assert.ok(ok);
  assert.equal(entrada.Kx, 0.8);
  assert.ok(!('angulo' in entrada || 'area' in entrada));
  assert.equal(calcular('acero-armada', { ...d, Ky: '' }).ok, false);
});

test('Las recomendaciones de celosía y calidad se distinguen del rechazo por pared esbelta', () => {
  const d = { ...inicial['acero-armada'], ancho: 550, angulo: 40, Fy: 345 };
  const { avisos, resultado } = calcular('acero-armada', d);
  for (const aviso of ['60°', '400 mm', 'certificado', 'nudos']) assert.ok(avisos.join(' ').includes(aviso));
  assert.equal(resultado.caras.length, 2);
  const esbelta = calcular('acero-armada', { ...d, espesor: 6 });
  assert.equal(esbelta.resultado.phiPn, null);
  assert.match(esbelta.avisos.join(' '), /ala.*λr/);
});

test('Madera usa densidad y longitud física independientes del pandeo y verifica apoyo', () => {
  const { entrada, resultado } = calcular('madera', { ...inicial.madera, densidad: 800, longitudFisica: 4000, areaApoyo: 20000 });
  assert.equal(resultado.peso, 18);
  assert.equal(resultado.pesoTotal, 72);
  assert.equal(resultado.apoyo.cumple, false);
  const html = memoriaAxialHtml(entrada, resultado);
  assert.match(html, /Apoyo · ONUDI/);
  assert.doesNotMatch(html, /NSR-10/);
  assert.equal(calcular('madera', inicial.madera).resultado.peso, null);
});
