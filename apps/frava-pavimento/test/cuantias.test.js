const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular, camposPasadores } = require('../src/ui/datos');
const { camposEnCm } = require('../../frava-canal/src/draw/numero');
const { camposPiso, filasPiso } = require('../src/draw/memoriaPiso');
const { cuantiaAmarre, memoriaAmarreHtml } = require('../src/draw/memoriaAmarre');
const { calcularJuntasPlano, planillaJuntas } = require('../src/draw/planillaJuntas');

test('Amarre verifica solo la cuantía mínima por metro de junta', () => {
  const { entrada, resultado } = calcular('amarre', inicial.amarre);
  const { fila, colocada, minima } = cuantiaAmarre(entrada, resultado);
  assert.equal(fila[0], 'Cuantía mínima · barras de amarre · MAR p. 32');
  assert.equal(fila[3], 'Cumple');
  assert.ok(Math.abs(colocada - Math.PI * entrada.diametro ** 2 / (4 * 1.2 * 10000 * entrada.h)) < 1e-12);
  assert.equal(minima, resultado.Ar / (10000 * entrada.h));
  const html = memoriaAmarreHtml(entrada, resultado);
  assert.ok(html.includes(fila[0]));
  assert.doesNotMatch(html, /Cuantía máxima/);
});

test('Piso solo informa la cuantía cuando se calcula la retracción', () => {
  for (const retraccion of [inicial.piso.retraccion, null]) {
    const { resultado } = calcular('piso', { ...inicial.piso, retraccion });
    const fila = filasPiso(resultado).find(f => f[0].startsWith('Cuantía'));
    if (!retraccion) assert.equal(fila, undefined);
    else {
      assert.equal(fila[2], '%');
      assert.equal(fila.length, 3);
      assert.ok(Math.abs(Number(fila[1].replace(',', '.')) - resultado.aceroRetraccion / (10 * resultado.h)) < 0.0005);
    }
  }
});

test('Pasadores y lámina editan cm y entregan metros a sus motores', () => {
  const d = camposPasadores(inicial.pasadores);
  assert.equal(d.separacion, '30');
  const pasadores = camposPasadores({ ...d, separacion: '27,5' }, true);
  const caso = calcular('pasadores', pasadores);
  assert.equal(caso.entrada.separacion, 0.275);
  assert.equal(caso.resultado.pasadores, 13);
  const plano = calcularJuntasPlano({ via: { carriles: 2, anchoCarril: 3.6 }, L: 4.5, pasadores, amarre: inicial.amarre });
  assert.equal(plano.resultado.pasador.separacion, 0.275);
  assert.match(planillaJuntas(plano.resultado), /Separacion_cm.*\r\nPasadores,31.8,27.5,/);
  for (const separacion of ['', ',']) assert.equal(calcular('pasadores', camposPasadores({ ...d, separacion }, true)).ok, false);
});

test('Piso conserva mm en el diseño y convierte solo la separación de pasadores', () => {
  const d = camposEnCm(inicial.piso.junta, camposPiso);
  assert.equal(d.separacion, '30');
  const junta = camposEnCm({ ...d, separacion: '27,5' }, camposPiso, true);
  const caso = calcular('piso', { ...inicial.piso, junta });
  assert.ok(caso.ok);
  assert.equal(caso.entrada.junta.separacion, 275);
  assert.equal(caso.entrada.junta.pasador, inicial.piso.junta.pasador);
  assert.equal(inicial.piso.junta.separacion, 300);
});
