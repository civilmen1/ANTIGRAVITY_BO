const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { calcularSinVigas } = require('../src/calc/sinVigas');
const { camposEstribo, seccionExterior } = require('../src/calc/estribosSinVigas');
const { armadoSinVigas } = require('../src/draw/planoSinVigas');
const { acerosLosaCsv } = require('../src/draw/acerosLosa');
const { datosPlanoLosa, planoLosaDxf } = require('../src/draw/planosLosa');
const { memoriaSinVigasHtml, resumenSinVigas } = require('../src/draw/memoriaSinVigas');
const { mapasLosa } = require('../src/draw/mapasLosa');
const { alternativaLosa } = require('../src/ui/datosCostos');
const { revisar } = require('../../frava-canal/test/desarrollo');

const pantalla = cambios => calcular('sinVigas', { ...inicial.sinVigas, ...cambios });
const caso = cambios => pantalla({ estribos: 'si', h: 210, cargaViva: 4, ...cambios });
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8);

test('Pantalla inicial, campos ocultos, datos incompletos y cambio a ábaco', () => {
  const inicio = pantalla();
  assert.equal(inicial.sinVigas.estribos, 'no');
  assert.equal(inicio.resultado.estribos, null);
  assert.equal(inicio.resultado.dPunzonamiento, 188);
  assert.deepEqual(pantalla({ sEstribo: '', fyEstribo: 500 }), inicio);
  assert.deepEqual(pantalla({ abaco: 'si', estribos: 'si', ramasEstribo: '' }), pantalla({ abaco: 'si' }));
  for (const k of camposEstribo) {
    assert.ok(!(k in inicio.entrada));
    assert.equal(caso({ [k]: '' }).ok, false);
    const p = { ...caso().entrada };
    delete p[k];
    assert.equal(calcularSinVigas(p).ok, false);
  }
  assert.equal(calcularSinVigas({ ...caso().entrada, hAbaco: 80 }).ok, false);
  assert.ok(!acerosLosaCsv(armadoSinVigas(inicio)).includes('Estribo'));
  const holgada = pantalla({ estribos: 'si' });
  assert.ok(holgada.resultado.columnas.every(c => c.estribos === null));
  assert.equal(alternativaLosa('sinVigas', inicio).origen, alternativaLosa('sinVigas', holgada).origen);
});

test('Límites inclusivos de canto, paso y separación transversal', () => {
  const limite = { h: 190, diametroEstribo: 8, ramasEstribo: 2, separacionRamas: 300, sEstribo: 75 };
  assert.equal(caso(limite).resultado.dPunzonamiento, 150);
  for (const fuera of [{ h: 189.99 }, { sEstribo: 75.01 }, { separacionRamas: 300.01 }])
    assert.equal(caso({ ...limite, ...fuera }).ok, false);
  assert.equal(caso({ h: 202, separacionRamas: 150 }).resultado.dPunzonamiento, 160);
  assert.equal(caso({ h: 201.99, sEstribo: 70 }).ok, false);
  assert.equal(caso({ separacionRamas: 150.01 }).ok, false);
});

test('La losa conserva el cálculo con el recubrimiento de barras y solo arma el apoyo necesario', () => {
  const { resultado: r } = caso();
  const q = pantalla({ h: 210, cargaViva: 4, recubrimiento: 30 }).resultado;
  assert.deepEqual(r.direcciones, q.direcciones);
  assert.equal(r.columnas[1].estribos, null);
  assert.equal(r.columnas[0].estribos.filas, 6);
  assert.ok(!q.cumplePunzonamiento && r.cumplePunzonamiento);
  assert.equal(caso({ vano2: 'extremo', cargaViva: 12 }).resultado.columnas.at(-1).estribos, null);
});

test('Más ramas o menor paso no reducen la resistencia y se respeta el tope', () => {
  const resistencia = (ramasEstribo, sEstribo) => caso({ diametroEstribo: 8, fyEstribo: 250,
    separacionRamas: 60, ramasEstribo, sEstribo }).resultado.columnas[0].estribos.phiVn;
  for (const n of [2, 4, 6]) for (const s of [80, 60, 40]) {
    const v = resistencia(n, s);
    assert.ok(v <= .75 * .5 * Math.sqrt(25));
    assert.ok(v <= resistencia(n + 2, s));
    assert.ok(v <= resistencia(n, s - 10));
  }
});

test('En la interior baja vu al extender el brazo y se escoge la primera fila que cumple', () => {
  const { entrada: d, resultado: r } = caso();
  const c = r.columnas[0], e = c.estribos;
  let anterior = Infinity;
  for (let i = Math.ceil(r.dPunzonamiento / d.sEstribo); i <= e.filas + 2; i++) {
    const x = seccionExterior(d, c, r.dPunzonamiento, r.qu, i * d.sEstribo);
    assert.ok(x.vuMax <= anterior);
    assert.equal(x.cumple, i >= e.filas);
    anterior = x.vuMax;
  }
  const pesada = caso({ h: 205, cargaViva: 18, l1: 7, l2: 7, sEstribo: 70 });
  assert.equal(pesada.resultado.columnas[0].estribos.filas, 28);
  assert.equal(pesada.resultado.cumplePunzonamiento, false);
  assert.match(pesada.avisos.join(' '), /Fuera de los estribos/);
});

test('Girar el panel rectangular conserva el control del borde y de la interior', () => {
  const a = caso({ h: 220, c1: 700, c2: 400, cargaViva: 8 }).resultado;
  const b = caso({ h: 220, c1: 400, c2: 700, l1: 5.5, l2: 6, vano1: 'interior', vano2: 'extremo', cargaViva: 8 }).resultado;
  cerca(a.uso, b.uso);
  a.columnas.forEach(({ estribos: e }, i) => {
    const f = b.columnas[i].estribos;
    assert.equal(e.filas, f.filas);
    for (const k of ['area', 'bo', 'Vu', 'vuMax']) cerca(e.exterior[k], f.exterior[k]);
  });
});

test('Memoria, mapa, planilla y DXF con los tres tipos reforzables', () => {
  const calculo = caso({ vano2: 'extremo', cargaViva: 8 });
  const { resultado: r, entrada: d } = calculo;
  const m = armadoSinVigas(calculo), plano = datosPlanoLosa(m);
  const html = memoriaSinVigasHtml(d, r);
  revisar('losa-sinVigas-0', html);
  assert.equal(resumenSinVigas(d, r).controles.every(f => f[2]), r.cumple);
  cerca(mapasLosa('sinVigas', calculo)[0].valores[6][6], r.uso);
  assert.equal(m.refuerzo.length, 9);
  assert.match(planoLosaDxf(m, {}), /Ø10 c\/8 cm · 4 ramas/);
  assert.ok(plano.complemento.textos.every(t => t.p[1] < 236));
  assert.match(acerosLosaCsv(m), /Peso_kg,Separacion_cm/);
  assert.match(acerosLosaCsv(m), /^Estribo I,.*?,8$/m);
  assert.match(acerosLosaCsv(m), /^Portaestribo D1 B1,12,8,/m);
});
