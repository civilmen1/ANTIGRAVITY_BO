const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, vacio, llevarDiseno, avisos, fhwa } = require('../src/ui/datosCostos');
const { disenoCostos } = require('../tools/casos_costos_agua');
const { casosAduccionTabla, casoRedTabla, casosColectorTabla, casoPluvialTabla } = require('../tools/casos_agua');

function obra(tipo, datos, anchoZanja) {
  const r = disenoCostos({ tipo, datos, anchoZanja });
  assert.ok(r.ok, r.errores.join(' '));
  assert.ok(r.resultado.partidas.every(p => p.cantidad > 0 && p.precio == null));
  return r.resultado;
}

test('La comparación abre vacía y el ejemplo no aporta precios al diseño', () => {
  assert.equal(calcular(vacio).resultado, null);
  assert.deepEqual(vacio.alternativas, [{ nombre: 'Alternativa 1' }, { nombre: 'Alternativa 2' }]);
  assert.ok(calcular(fhwa).ok);
  const a = obra('red', casoRedTabla);
  assert.deepEqual(llevarDiseno(fhwa, a.origen, a), llevarDiseno(vacio, a.origen, a));
});

test('La aducción separa diámetros y solo calcula la excavación con ancho positivo', () => {
  const datos = casosAduccionTabla.diametros;
  const a = obra('aduccion', datos, '');
  assert.equal(a.partidas.length, 2);
  assert.ok(a.partidas[0].cantidad > datos.L1);
  const b = obra('aduccion', datos, '0,6');
  assert.equal(a.origen, b.origen);
  assert.ok(Math.abs(b.partidas.at(-1).cantidad - 288.8808) < 1e-8);
  for (const anchoZanja of [0, -1, 'abc', 'Infinity']) {
    const r = disenoCostos({ tipo: 'aduccion', datos, anchoZanja });
    assert.equal(r.ok, false);
    assert.match(r.errores[0], /ancho de zanja/);
  }
  assert.equal(obra('aduccion', { ...datos, Qmaxd: 5, estiaje: 1 }).cumple, false);
});

test('Otra demanda actualiza la misma aducción y conserva los precios, incluido cero', () => {
  const datos = casosAduccionTabla.diametros;
  const a = obra('aduccion', datos);
  const d = llevarDiseno(vacio, a.origen, a);
  d.alternativas[0].partidas.forEach((p, i) => { p.precio = i * 20; });
  const b = obra('aduccion', { ...datos, Q: 4.5 });
  const nuevo = llevarDiseno(d, b.origen, b);
  assert.equal(nuevo.alternativas[0].condiciones.caudal, 4.5);
  assert.deepEqual(nuevo.alternativas[0].partidas.map(p => p.precio), [0, 20]);
  const c = obra('aduccion', { ...datos, recubrimiento: 1 });
  const dos = llevarDiseno(nuevo, c.origen, c);
  assert.equal(dos.alternativas[1].origen, c.origen);
  assert.match(calcular(dos).avisos.join(' '), /Caudal.*misma demanda/);
});

test('Red y colectores conservan sus cantidades y advierten de alcances distintos', () => {
  const red = obra('red', casoRedTabla);
  assert.equal(red.partidas[1].cantidad, 400);
  const sanitario = obra('sanitario', casosColectorTabla.colector_caidas, 0.8);
  assert.equal(sanitario.partidas.find(p => p.clave.startsWith('caida-')).cantidad, 3);
  const pluvial = obra('pluvial', casoPluvialTabla, 0.9);
  assert.ok(Math.abs(pluvial.condiciones.area - 0.9) < 1e-10);
  const textos = avisos({ alternativas: [red, sanitario, pluvial] }).join(' ');
  for (const aviso of ['obra completa', 'distinto tipo', 'no está incluida en «Red cerrada',
    'un solo ancho de zanja', 'sumideros y las conexiones']) assert.ok(textos.includes(aviso));
  assert.doesNotMatch(avisos({ alternativas: [pluvial] }).join(' '), /distinto tipo|no está incluida/);
});

test('La red distingue materiales de un mismo diámetro y normaliza el orden de los diámetros elegidos', () => {
  const tramos = casoRedTabla.tramos.map((t, i) => i ? t : { ...t, material: 'aceroGalv' });
  const pares = tramos.map(t => [t.id, 0.1016]);
  const red = lista => obra('red', { ...casoRedTabla, tramos, automatico: false, diametrosPorTramo: Object.fromEntries(lista) });
  const a = red(pares);
  assert.deepEqual(a.partidas.map(p => p.concepto), ['Tubería Acero galvanizado Ø 101.6 mm', 'Tubería PVC Ø 101.6 mm']);
  assert.equal(a.origen, red(pares.reverse()).origen);
  assert.notEqual(a.origen, obra('red', { ...casoRedTabla, tramos }).origen);
});

test('Excel conserva la inversión consolidada y el precio cero es válido', () => {
  const { escribirXlsx, leerXlsx } = require('../src/calc/xlsx');
  const { filasCostos } = require('../../frava-canal/src/costos/tablaCostos');
  const { importarCostos, baseCostos } = require('../src/ui/datosCostos');
  const alternativas = [0, 1].map(precio => {
    const a = obra('sanitario', { ...casosColectorTabla.colector_largo, Dmin: precio ? 200 : 100 });
    return { ...a, nombre: a.nombre + ' ' + precio, partidas: a.partidas.map(p => ({ ...p, precio })) };
  });
  const { ok, resultado } = calcular({ ...fhwa, alternativas });
  assert.ok(ok);
  const filas = filasCostos(alternativas.map((a, i) => ({ ...a, inversion: resultado.alternativas[i].inversion })), baseCostos);
  const libro = escribirXlsx([{ nombre: 'COSTOS', filas }]);
  const importadas = importarCostos(leerXlsx(libro, 'COSTOS').filas, fhwa.periodo, alternativas);
  // El libro guarda diez decimales.
  importadas.forEach((a, i) => assert.ok(Math.abs(a.inversion - resultado.alternativas[i].inversion) < 1e-9));
  assert.equal(importadas.length, 2);
});
