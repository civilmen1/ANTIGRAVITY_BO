const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial, inicialV2, motores } = require('../src/ui/datos');
const { mapasViga } = require('../src/draw/mapasViga');
const { vistasViga, elastica } = require('../src/draw/vistasViga');
const { graficasViga } = require('../src/draw/graficasViga');
const { memorias } = require('../tools/memorias_viga');

for (const [tipo, d] of Object.entries({ ...inicial, ...inicialV2 })) {
  test(tipo + ' · el diseño coincide con el motor y las figuras siguen al veredicto', () => {
    const caso = calcular(tipo, d);
    const r = caso.resultado;
    const [m] = mapasViga(tipo, caso);
    const v = m.valores[m.ys.indexOf(m.punto.y)][m.xs.indexOf(m.punto.x)];
    const esperado = r.filas ? Math.min(...r.filas.filter(f => f.estado === 'cumple').map(f => f.h))
      : r.AsReq ?? r.Vs ?? Math.max(r.flechaViva / r.limiteViva, r.flechaTotal / r.limiteTotal);
    assert.equal(v, esperado);
    if (r.filas) assert.ok(m.niveles.every(n => n % 50 === 0));
    assert.deepEqual(mapasViga(tipo, { ok: false }), []);
    const html = memorias[tipo](caso.entrada, r);
    const orden = ['Verificaciones</h2>', 'Esquema de diseño', 'Gráficas de diseño', m.titulo, 'Observaciones</h2>'];
    const indices = orden.map(t => html.indexOf(t));
    assert.ok(indices.every((n, i) => n >= 0 && (!i || n > indices[i - 1])));
    assert.doesNotMatch(html, /NaN|Infinity|undefined|null/);
  });
}

test('Las vistas sólo evalúan el mapa al abrirlo y el giro modifica la proyección', t => {
  const caso = calcular('flecha', inicial.flecha);
  const motor = t.mock.method(motores, 'flecha');
  const vistas = vistasViga('flecha', caso);
  assert.deepEqual(vistas.map(v => v.id), ['3d', 'planta', 'perfil', 'seccion', 'flecha']);
  assert.notEqual(vistas[0].generar().xml, vistas[0].generar({ giro: 80 }).xml);
  assert.ok(vistas[2].generar().xml.includes(caso.resultado.flechaTotal.toFixed(2)));
  assert.equal(motor.mock.callCount(), 0);
  vistas.at(-1).generar();
  assert.ok(motor.mock.callCount() >= 81);
});

test('Flecha que no cumple y extremos de la deformada para ambos apoyos', () => {
  const caso = calcular('flecha', { ...inicial.flecha, L: 9 });
  assert.equal(caso.resultado.cumple, false);
  const [m] = mapasViga('flecha', caso);
  assert.ok(m.valores[8][8] > m.limite.valor);
  const html = graficasViga('flecha', caso);
  assert.ok(html.includes('Total máxima · ' + caso.resultado.flechaTotal.toFixed(2)));
  assert.ok(html.includes('Extremo con signo (kN·m) · ' + caso.resultado.MaDL.toFixed(2)));
  assert.equal(elastica(false)[20][1], 1);
  assert.equal(elastica(false).at(-1)[1], 0);
  assert.equal(elastica(true).at(-1)[1], 1);
});

test('Sin armado o sin alternativa se conserva sólo la información conocida', () => {
  const f = calcular('flexion', { ...inicial.flexion, Mu: 10000 });
  assert.equal(f.resultado.cumple, false);
  assert.match(graficasViga('flexion', f), /Sin armado definido/);
  assert.doesNotMatch(graficasViga('flexion', f), /Momento flector|<circle/);
  const a = calcular('alternativas', { ...inicialV2.alternativas, alturaMaxima: 100 });
  assert.ok(mapasViga('alternativas', a)[0].valores.flat().every(v => v === null));
  assert.match(graficasViga('alternativas', a), /Ninguna alternativa cumple/);
});

test('Sólo Vu no determina el bloque de flexión ni la luz', () => {
  const c = calcular('cortante', { ...inicial.cortante, Vu: 0 });
  const [m] = mapasViga('cortante', c);
  assert.ok(m.xs[0] === 0 && m.xs[1] > 0);
  const g = graficasViga('cortante', c);
  assert.match(g, /φVs provisto/);
  assert.doesNotMatch(g, /Momento flector|Eje neutro/);
});

test('El plano proyecta las barras y todos los estribos en planta y perfil', () => {
  const { armadoViga } = require('../src/draw/acerosViga');
  const f = calcular('flexion', inicial.flexion);
  const armado = armadoViga(6, f, calcular('cortante', inicial.cortante));
  const vistas = vistasViga('plano', { ...f, entrada: { ...f.entrada, L: 6 }, armado });
  assert.deepEqual(vistas.map(v => v.id), ['3d', 'planta', 'perfil', 'seccion']);
  const acero = i => vistas[i].generar().xml.match(/stroke="#B52323"/g).length;
  assert.equal(acero(1), armado.n1 + armado.cantidad);
  assert.equal(acero(2), 1 + armado.cantidad);
});

test('El voladizo tiene momento negativo en el empotramiento y flecha máxima en la punta', () => {
  const caso = calcular('flechaT', { ...inicial.flecha, forma: 'rectangular', barras: [4, 0],
    L: 3, apoyo: 'voladizo' });
  const g = graficasViga('flechaT', caso);
  assert.ok(g.includes('Extremo con signo (kN·m) · ' + (-caso.resultado.MaDL).toFixed(2)));
  assert.ok(g.includes('Flecha máxima ' + caso.resultado.flechaTotal.toFixed(2)));
  assert.ok(g.includes((caso.resultado.IeDL / 1e6).toFixed(1)));
});
