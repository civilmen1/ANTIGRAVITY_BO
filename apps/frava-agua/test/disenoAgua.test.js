const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularRed } = require('../src/calc/red');
const { calcularPluvial } = require('../src/calc/pluvial');
const { calcularTanque } = require('../src/calc/tanque');
const { casoRedTabla, casoPluvialTabla } = require('../tools/casos_agua');
const { mapasAgua, casoAgua } = require('../src/draw/mapasAgua');
const { vistasAgua, sinRed } = require('../src/draw/vistasAgua');
const { graficasAgua } = require('../src/draw/graficasAgua');
const { memoriaTanqueHtml } = require('../src/draw/memoriaTanque');

test('Tanque con regulación en el tope, punto exacto y figuras antes de observaciones', () => {
  const r = calcularTanque({ Qmaxd: 13.885, C: 25, Dentrada: .1524, Dsalida: .1524 });
  const [m] = mapasAgua('tanque', casoAgua(r));
  assert.equal(m.valores[m.ys.indexOf(25)][m.xs.indexOf(13.885)], r.volumen);
  const html = memoriaTanqueHtml(r);
  const orden = ['Verificaciones</h2>', 'Esquema de diseño', 'Gráficas de diseño', 'Observaciones</h2>'].map(t => html.indexOf(t));
  assert.ok(orden.every((k, i) => k >= 0 && (!i || k > orden[i - 1])));
  assert.match(html, /Regulación.*Incendio.*Reserva/s);
  assert.deepEqual(mapasAgua('tanque', casoAgua(calcularTanque({ Qmaxd: -1 }))), []);
});

test('Red sin presión suficiente conserva vistas y gráficas de verificación', () => {
  const r = calcularRed({ ...casoRedTabla, nudos: casoRedTabla.nudos.map(n => n.reservorio ? n : { ...n, cota: 99 }) });
  assert.equal(r.ok, false);
  assert.ok(r.errores.some(t => t.includes('presión dinámica')));
  assert.deepEqual(mapasAgua('red', casoAgua(r)), []);
  const graficas = graficasAgua('red', r);
  assert.equal(graficas.length, 3);
  assert.match(graficas[0].xml, /Mínima/);
  for (const vista of vistasAgua('red', r)) assert.doesNotMatch(vista.generar(), /NaN|undefined|Infinity/);
});

test('Red triangular interpola el plano y deja en blanco el exterior', () => {
  const nudos = [[0, 0], [2, 0], [0, 2]].map(([x, y], id) => ({ id, x, y, presion: 5 + x + y }));
  const r = { ok: true, nudos, tramos: [], presionMin: 5 };
  const [m] = mapasAgua('red', casoAgua(r), 'presion');
  assert.equal(m.valores[10][10], 7);
  assert.equal(m.valores[18][18], null);
  const alineada = { ...r, nudos: nudos.map(n => ({ ...n, y: 0 })) };
  assert.deepEqual(mapasAgua('red', casoAgua(alineada)), []);
  assert.ok(vistasAgua('red', alineada).find(v => v.id === 'presion').generar().includes(sinRed));
});

test('Pluvial calcula una pestaña a la vez y separa las tres verificaciones y la IDF', () => {
  const r = calcularPluvial(casoPluvialTabla);
  const mapas = mapasAgua('pluvial', casoAgua(r), 'llenado');
  assert.equal(mapas.length, 1);
  const [m] = mapas;
  assert.equal(m.limite.valor, r.entrada.yDmax);
  assert.ok(Math.abs(m.valores[6][6] - Math.max(...r.tramos.map(t => t.yD))) < 1e-9);
  const graficas = graficasAgua('pluvial', r);
  assert.equal(graficas.length, 4);
  for (const { xml } of graficas) {
    assert.match(xml, /Máx\./);
    assert.doesNotMatch(xml, /NaN|undefined|Infinity/);
  }
});

test('Captación mantiene la geometría calculada si falta un rebose admisible', () => {
  const { calcularVertiente, DIAMETROS } = require('../src/calc/captacion');
  const d = { Qdis: 1.5, QminFuente: 2, QmaxFuente: 3, Dc: 63.5 };
  const [m] = mapasAgua('captacion', casoAgua(calcularVertiente(d)));
  assert.deepEqual(m.xs.filter((_, i) => m.valores.some(f => f[i] != null)), DIAMETROS.slice(0, -1));
  const r = calcularVertiente({ ...d, QmaxFuente: 500 });
  assert.equal(r.ok, false);
  for (const v of vistasAgua('captacion', r)) {
    const xml = v.generar();
    assert.match(xml, /<svg/);
    assert.doesNotMatch(xml, /NaN|Infinity|undefined/);
  }
});

test('Aducción con diámetro automático usa el diámetro adoptado en ambos mapas', () => {
  const { calcularAduccion } = require('../src/calc/aduccion');
  const r = calcularAduccion({ perfil: [[0, 100], [250, 95], [500, 94]], Q: 5 });
  const [p, v] = mapasAgua('aduccion', casoAgua(r));
  assert.equal(p.punto.x, r.D * 1000);
  assert.equal(p.valores[6][6], r.puntos.at(-1).pDin);
  assert.equal(v.valores[6][6], r.tramos[0].v);
  assert.match(graficasAgua('aduccion', r)[0].xml, /Caudal \(L\/s\)/);
});

test('Sumidero usa los mismos grupos para la vista aislada y la lámina', () => {
  const { calcularSumidero, INICIAL_SUMIDERO } = require('../src/calc/sumideros');
  const { datosLaminaSumidero } = require('../src/draw/esquemasPluvial');
  const { svgGrupo } = require('../../frava-canal/src/draw/vista3d');
  const { render } = require('../src/draw/planosAgua');
  for (const I of [.01, .07, .10]) {
    const r = calcularSumidero({ ...INICIAL_SUMIDERO, I });
    const vistas = vistasAgua('sumidero', r);
    const { grupos } = datosLaminaSumidero(r);
    for (const [id, indice] of [['planta', 0], ['perfil', 2]]) {
      assert.equal(vistas.find(v => v.id === id).generar(), svgGrupo(grupos[indice], render));
    }
  }
});

test('Vaciado separa el nivel y la descarga, y no se ofrece para ventosas', () => {
  const { casosPurga } = require('../tools/casos_agua');
  for (const [, calcular, entrada] of casosPurga) {
    const r = calcular(entrada);
    const figuras = graficasAgua('camarasPurga', r);
    assert.equal(figuras.length, r.vaciado ? 2 : 0);
    if (r.vaciado) {
      assert.match(figuras[0].xml, /Descarga \(L\/s\)/);
      assert.match(figuras[1].xml, /Nivel \(m\)/);
    } else assert.deepEqual(mapasAgua('camarasPurga', casoAgua(r)), []);
  }
});
