const assert = require('node:assert/strict');
const test = require('node:test');
const { calcularTanque } = require('../src/calc/tanque');
const { DIAMETROS_PVC } = require('../src/calc/tuberias');
const { memoriaTanqueHtml } = require('../src/draw/memoriaTanque');
const { laminaAguaHtml, dxfAgua } = require('../src/draw/planosAgua');
const { casosObras } = require('../tools/casos_agua');

const base = { Qmaxd: 16.66186 };
const cerca = (a, b, tolerancia = 1e-8) => assert.ok(Math.abs(a - b) < tolerancia, `${a} ≈ ${b}`);

test('tanque: mayor volumen, dos unidades y geometría circular', () => {
  const r = calcularTanque(base);
  assert.ok(r.ok);
  cerca(r.Vr, 359.895, 0.002);
  cerca(r.Vre, 239.93, 0.01);
  assert.equal(r.volumen, r.Vr);
  assert.equal(r.unidades, 2);
  cerca(r.D, 9.573, 0.001);
  cerca(r.alturaTotal, 2.7);
  cerca(r.tuberias.entrada.Q, base.Qmaxd);
  const poblacion = { ...base, Qi: 16, duracionIncendio: 2 };
  cerca(calcularTanque({ poblacion, incendio: true }).Vi, 115.2);
});

test('tanque: dimensiones rectangulares y controles hidráulicos', () => {
  const Dsalida = 0.2032;
  const r = calcularTanque({ ...base, forma: 'rectangular', relacion: 2, Dentrada: 0.2032, Dsalida,
    unidades: 3, nivelFreatico: 8.8, cotaFondo: 9 });
  assert.ok(r.ok);
  cerca(r.B * r.L * r.H, r.volumenUnidad);
  cerca(r.L / r.B, 2);
  assert.equal(r.tuberias.rebose.D, 0.2032);
  cerca(r.tuberias.salida.alturaMin, 0.10);
  cerca(r.tuberias.salida.alturaMax, 0.1016);
  assert.ok(r.tuberias.limpieza.D > Dsalida);
  cerca(r.tuberias.entrada.Q, base.Qmaxd / 2);
  assert.match(r.avisos.join(' '), /nivel freático/i);
});

test('tanque: límites normativos y catálogo insuficiente', () => {
  for (const datos of [{ C: 35 }, { alimentacion: 'bombeo', C: 26 }, { tiempoLimpieza: 5 },
    { H: 0 }, { H: -1 }, { t: 0.99 }, { unidades: 1 }, { revancha: 0.19 }, { pendienteFondo: 0.99 },
    { incendio: true, Qi: 16, duracionIncendio: 4.1 }, { Dentrada: 0.3 }]) {
    const r = calcularTanque({ ...base, ...datos });
    assert.equal(r.ok, false, JSON.stringify(datos));
    assert.ok(r.errores.length);
  }
});

for (const [nombre, calcular, entrada] of casosObras.slice(0, 2)) {
  test(`${nombre}: entregables`, () => {
    const r = calcular(entrada);
    assert.ok(r.ok, r.errores.join('\n'));
    const memoria = memoriaTanqueHtml(r);
    assert.match(memoria, /al volumen que resulte mayor/);
    assert.match(memoria, /8\.5\.4/);
    assert.match(memoria, /Firmas/i);
    for (const documento of [laminaAguaHtml(r), dxfAgua(r)]) {
      for (const rotulo of ['A-A', 'B-B', '3D']) assert.ok(documento.includes(rotulo));
      assert.doesNotMatch(documento, /preliminar/i);
    }
    assert.doesNotMatch(memoria, /preliminar/i);
  });
}

test('el optimizador propone un C admisible y conserva el caudal', () => {
  const { optimizarDiseno } = require('../../frava-canal/src/calc/optimizar');
  const { variablesTanque } = require('../src/ui/variablesDiseno');
  const datos = { Qmaxd: '16.66186', alimentacion: 'gravedad', forma: 'circular', C: '35', H: '2.5' };
  const calcular = (d) => calcularTanque({ ...d, Qmaxd: Number(d.Qmaxd), C: Number(d.C), H: Number(d.H) });
  const propuesta = optimizarDiseno({ datos, calcular, variables: variablesTanque(datos) });
  assert.ok(propuesta.mejoro);
  assert.ok(calcular(propuesta.datos).ok);
  assert.equal(propuesta.datos.Qmaxd, datos.Qmaxd);
  assert.ok(propuesta.cambios.every(({ campo }) => ['C', 'H'].includes(campo)));
});

test('tanque: limpieza de un diámetro comercial mayor que la salida', () => {
  const r = calcularTanque({ Qmaxd: 1, Dsalida: 0.0508 });
  assert.ok(r.ok);
  assert.equal(r.tuberias.limpieza.D, 0.0635);
});

test('tanque: informa si el catálogo no tiene un diámetro de limpieza mayor que la salida', () => {
  const [, maximoMm] = DIAMETROS_PVC.at(-1);
  const r = calcularTanque({ Qmaxd: 1, Dsalida: maximoMm / 1000 });
  assert.equal(r.ok, false);
  assert.equal(r.tuberias.limpieza.D, null);
  assert.match(r.errores.join('\n'), /diámetro de limpieza excede el catálogo PVC/i);
});

test('tanque: la memoria y la lámina muestran una sola cota cuando coinciden los extremos', () => {
  const r = calcularTanque({ ...base, Dsalida: 0.1016 });
  assert.ok(r.ok, r.errores.join('\n'));
  const memoria = memoriaTanqueHtml(r);
  assert.match(memoria, /Altura de salida<\/t[dh]><td>0\.10<\/td>/);
  for (const documento of [memoria, laminaAguaHtml(r), dxfAgua(r)]) {
    assert.doesNotMatch(documento, /0,10–0,10/);
  }
});
