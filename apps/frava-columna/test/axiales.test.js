const test = require('node:test');
const assert = require('node:assert/strict');
const { MENU, abrir } = require('../src/ui/menu');
const { calcular, inicial } = require('../src/ui/datos');
const { ejemplos } = require('../src/ui/datosAxiales');
const { memoriaAxialHtml } = require('../src/draw/memoriaAxial');

test('El menú abre los cuatro grupos y ofrece memoria, lámina, DXF y CSV para acero y madera', () => {
  assert.deepEqual([...new Set(MENU.map(o => o.grupo))], ['Hormigón', 'Acero', 'Madera', 'Comparación']);
  assert.equal(abrir('inicio', 'costos'), 'costos');
  for (const id of ['acero-armada', 'madera']) {
    assert.equal(abrir('inicio', id), id);
    assert.deepEqual(MENU.find(o => o.id === id).entregables, ['Memoria', 'Lámina', 'DXF', 'CSV']);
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

const { planoColumnaHtml, planoColumnaDxf } = require('../src/draw/planosColumna');
const { materialesCsv } = require('../src/draw/materialesAxial');

test('Sin resistencia B4.1 o sin tramo libre entre placas se explica el bloqueo', () => {
  const caso = { tipo: 'acero-armada', altura: 6, datos: inicial['acero-armada'] };
  for (const generar of [planoColumnaHtml, planoColumnaDxf, materialesCsv]) {
    assert.throws(() => generar({ ...caso, datos: { ...caso.datos, espesor: 6 } }), /B4\.1/);
    assert.throws(() => generar({ ...caso, altura: 0.5 }), /placas extremas/);
    assert.throws(() => generar({ ...caso, altura: 0 }), /positiva/);
  }
});

test('La altura física gobierna el volumen y el peso sin modificar las longitudes libres', () => {
  const caso = { tipo: 'madera', altura: 4, datos: { ...inicial.madera, densidad: 800, areaApoyo: 20000 } };
  assert.match(materialesCsv(caso), /Volumen de madera,0.090,m3,,\nTotal,,,,72.00/);
  const html = planoColumnaHtml(caso);
  assert.match(html, /Volumen de madera · 0\.090 m³/);
  for (const texto of ['H = 4.00 m', 'Apoyo · ONUDI', 'No cumple']) assert.ok(html.includes(texto));
  assert.doesNotMatch(html, /NaN|undefined/);
});
