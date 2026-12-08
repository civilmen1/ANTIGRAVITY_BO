const assert = require('node:assert/strict');
const test = require('node:test');
const { calcularAduccion } = require('../src/calc/aduccion');
const { calcularRompePresion } = require('../src/calc/rompePresion');
const { memoriaRompePresionHtml } = require('../src/draw/memoriaRompePresion');
const { laminaAguaHtml, dxfAgua } = require('../src/draw/planosAgua');
const { casos, casosObras } = require('../tools/casos_agua');

const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≈ ${b}`);

test('CRP: retención, proporción de cámaras y carga de Francis', () => {
  const r = calcularRompePresion({ Q: 2 });
  assert.ok(r.ok);
  cerca(r.volumenRetencion, 0.6);
  cerca(r.volumen, 0.648);
  assert.ok(r.B >= 0.60 && r.L1 >= 0.60 && r.L2 >= 0.60);
  assert.match(r.avisos.join(), /dimensión mínima por inspección/i);
  cerca(r.L1, 2 * r.L / 3);
  cerca(r.B, r.L2);
  cerca(1.84 * r.B * r.cargaFrancis ** 1.5, 0.002);
  assert.equal(r.desnivel, undefined);
});

test('CRP: aplica el salto piezométrico y los diámetros de la aducción seleccionada', () => {
  const aduccion = calcularAduccion(casos.largo);
  const r = calcularRompePresion({ aduccion, camara: 1 });
  assert.ok(r.ok);
  const [antes, despues] = aduccion.puntos.filter((p) => p.x === aduccion.camaras[1].x);
  cerca(r.desnivel, antes.piezo - despues.piezo);
  assert.equal(r.tuberias.entrada.D, antes.D);
  assert.equal(r.tuberias.salida.D, despues.D);
  assert.ok(r.tuberias.rebose.D >= antes.D);
});

test('CRP: valida retención, ancho, altura, tiempo de limpieza y caudal', () => {
  for (const datos of [{ tiempo: 4 }, { tiempo: 11 }, { B: 0 }, { H: -1 }, { tiempoLimpieza: 5 }, { Q: 0 }]) {
    assert.equal(calcularRompePresion({ Q: 2, ...datos }).ok, false, JSON.stringify(datos));
  }
});

for (const [nombre, calcular, entrada] of casosObras.slice(2)) {
  test(`${nombre}: entregables`, () => {
    const r = calcular(entrada);
    assert.ok(r.ok, r.errores.join('\n'));
    const memoria = memoriaRompePresionHtml(r);
    assert.match(memoria, /Francis/);
    assert.match(memoria, /analogía con vertientes/);
    assert.match(memoria, /Firmas/i);
    for (const documento of [laminaAguaHtml(r), dxfAgua(r)]) {
      for (const rotulo of ['A-A', 'B-B', '3D']) assert.ok(documento.includes(rotulo));
      assert.doesNotMatch(documento, /preliminar/i);
    }
    assert.doesNotMatch(memoria, /preliminar/i);
  });
}

test('el optimizador recupera una retención admisible y conserva el caudal', () => {
  const { optimizarDiseno } = require('../../frava-canal/src/calc/optimizar');
  const { variablesRompePresion } = require('../src/ui/variablesDiseno');
  const datos = { Q: '2', tiempo: '4', H: '0.6' };
  const calcular = (d) => calcularRompePresion({ Q: Number(d.Q), tiempo: Number(d.tiempo), H: Number(d.H) });
  const propuesta = optimizarDiseno({ datos, calcular, variables: variablesRompePresion });
  assert.ok(propuesta.mejoro);
  assert.ok(calcular(propuesta.datos).ok);
  assert.equal(propuesta.datos.Q, datos.Q);
  assert.ok(propuesta.cambios.every(({ campo }) => ['tiempo', 'H'].includes(campo)));
});

test('CRP: limpieza de un diámetro comercial mayor que la salida', () => {
  const r = calcularRompePresion({ Q: 2, tiempo: 5, Dsalida: 0.0508 });
  assert.ok(r.ok);
  assert.equal(r.tuberias.limpieza.D, 0.0635);
  assert.match(r.notas.join(), /NB 689, 5.4.4/);
});
