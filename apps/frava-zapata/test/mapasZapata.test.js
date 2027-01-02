const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { BASE } = require('../src/ui/datosPilote');
const { calcularPilote } = require('../src/calc/pilote');
const { esquina, bulbo, profundidadDiez } = require('../src/calc/bulbo');
const { mapasZapata } = require('../src/draw/mapasZapata');
const { vistaZapata } = require('../src/draw/planosZapata');
const { memoriaCombinadaHtml } = require('../src/draw/memoriaCombinada');
const cerca = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' ≠ ' + y);
const caso = (tipo, extra = {}) => calcular(tipo, {...inicial[tipo], ...extra });

test('Presión con signo, centrada, biaxial y con despegue en ambos sentidos', () => {
  for (const extra of [{}, { MxD: -30, MyD: 25 }, { MxD: -260 }, { MyD: 260 }]) {
    const c = caso('verificar', extra);
    const [p] = mapasZapata('verificar', c, 'presion');
    const v = p.valores.flat();
    cerca(Math.max(...v), c.resultado.qmax);
    cerca(Math.min(...v), c.resultado.qmin);
    cerca(p.valores.at(-1)[0], c.resultado.qmax);
    if (!c.resultado.contactoTotal) assert.ok(v.filter(x => x === 0).length > 1);
  }
  assert.deepEqual(mapasZapata('verificar', caso('verificar', { B: -1 })), []);
});

test('Dimensiones adoptadas, influencia de esquina y profundidad del 10 %', () => {
  const c = caso('dimensionar'), { B, L, h } = c.resultado;
  const [p, b, u] = mapasZapata('dimensionar', c);
  assert.equal(p.xs.at(-1), B / 2);
  assert.equal(b.ys.at(-1), 3 * B);
  assert.ok(Math.abs(esquina(1, 1) - .1752) < .0001);
  cerca(bulbo(B, L, 0, profundidadDiez(B, L)), .1);
  assert.deepEqual([u.punto.x, u.punto.y], [B, h]);
});

test('Reacciones en pilotes y capacidad en el punto de diseño', () => {
  const c = caso('cabezal', { MxD: -100, MyD: 60 });
  const [m] = mapasZapata('cabezal', c);
  assert.equal(m.contorno.length, 4);
  for (const v of [c.resultado.Rmin, c.resultado.Rmax]) assert.ok(m.nota.includes(v.toFixed(1)));
  const p = { entrada: BASE, ...calcularPilote(BASE) };
  const [q] = mapasZapata('pilote', p);
  cerca(q.valores[q.ys.indexOf(BASE.L)][q.xs.indexOf(BASE.d)], p.resultado.Qadm);
  assert.notEqual(vistaZapata(p, '3d'), vistaZapata(p, '3d', { giro: 20, elevacion: 50 }));
});

test('Geometría sin acero cuando falla la flexión y diagramas con máximos de diseño', () => {
  for (const [tipo, h] of [['verificar', .12], ['combinada', .12], ['cabezal', .21]]) {
    const c = caso(tipo, { h, ...(tipo === 'verificar' ? { PD: 5000 } : {}) });
    for (const vista of ['3d', 'planta', 'perfil']) {
      const svg = vistaZapata(c, vista);
      assert.match(svg, /<polygon/);
      assert.doesNotMatch(svg, /NaN|undefined|#B52323/);
    }
  }
  const { entrada, resultado: r } = caso('combinada');
  const html = memoriaCombinadaHtml(entrada, r);
  assert.match(html, /Verificaciones<\/h2>[\s\S]*Gráficas de diseño[\s\S]*Observaciones<\/h2>/);
  assert.ok(html.includes('Vu máx. a dL de las caras · ' + r.cortante.Vu.toFixed(1)));
  assert.ok(html.includes('Mu máx. inferior ' + r.longitudinalInferior.Mu.toFixed(1)));
});
