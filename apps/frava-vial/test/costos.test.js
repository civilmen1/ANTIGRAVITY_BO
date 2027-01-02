const test = require('node:test');
const assert = require('node:assert/strict');
const { DG14, TESA, EJ53 } = require('../src/ui/datos');
const { calcularPlanos } = require('../src/draw/planosVial');
const { alternativaVial, vacio, calcular, fhwa, llevarDiseno, avisos, importarCostos, baseCostos } = require('../src/ui/datosCostos');
const { REVESTIMIENTOS } = require('../../frava-canal/src/calc/canal');
const { escribirXlsx, leerXlsx } = require('../../frava-agua/src/calc/xlsx');
const { filasCostos, csvCostos } = require('../../frava-canal/src/costos/tablaCostos');

function cajon(celdas, cambios = {}, hid = {}) {
  const estructura = { ...TESA, celdas, ...cambios };
  const hidraulica = { ...DG14, nCeldas: celdas, B: estructura.luz, D: estructura.altura, ...hid };
  return alternativaVial(calcularPlanos({ tipo: 'cajon', estructura, hidraulica }));
}
const cuneta = datos => alternativaVial(calcularPlanos({ tipo: 'cuneta', datos: { ...EJ53, ...datos } }));

test('Abre sin datos económicos ni resultado', () => {
  assert.deepEqual(vacio, { precios: {}, alternativas: [{ nombre: 'Alternativa 1' }, { nombre: 'Alternativa 2' }] });
  assert.equal(calcular(vacio).resultado, null);
  assert.ok(calcular(fhwa).ok);
});

test('El cajón cuenta las dos caras de cada muro y rechaza geometrías distintas', () => {
  for (const [n, volumen, acero, encofrado] of [[1, 1.75, 72.98, 8.5], [3, 4.25, 187.39, 17.5]]) {
    const a = cajon(n);
    assert.ok(a.cumple);
    assert.deepEqual(a.partidas.map(p => Math.round(p.cantidad * 100) / 100), [volumen, acero, encofrado]);
  }
  assert.throws(() => cajon(1, {}, { B: 2 }), /coincidir/);
  assert.equal(cajon(1, {}, { HWadm: 0.1 }).cumple, false);
  assert.equal(cajon(1, { qadm: 10 }).cumple, false);
});

test('Sin barra admisible queda vacía la cantidad de acero', () => {
  const a = cajon(1, { espesorLosaSuperior: 0.1, recubrimientos: { losaSuperior: 100 } });
  assert.equal(a.cumple, false);
  assert.equal(a.partidas[1].cantidad, null);
});

test('Cada revestimiento toma su n y la tierra solo genera excavación', () => {
  for (const [revestimiento, m] of Object.entries(REVESTIMIENTOS)) {
    const a = cuneta({ revestimiento, n: undefined });
    assert.equal(a.origen, cuneta({ revestimiento, n: m.n }).origen);
    assert.ok(a.nombre.includes(m.nombre));
    assert.equal(a.partidas.length, revestimiento === 'tierra' ? 1 : 2);
    assert.equal(a.partidas.at(-1).cantidad, 1.305);
    assert.match(avisos({ alternativas: [a] }).join(' '), /velocidad admisible/);
  }
  const rapida = cuneta({ revestimiento: 'tierra', n: 0.025, z1: 2, z2: 2, Q: 0.3, SL: 0.04, h: 0.5 });
  assert.equal(rapida.cumple, false);
  assert.equal(cuneta({ h: 0.03 }).cumple, false);
  assert.doesNotMatch(avisos({ alternativas: [cuneta()] }).join(' '), /velocidad admisible|aletas/);
});

test('Otro caudal actualiza cantidades y conserva precios. Otro espesor agrega una alternativa', () => {
  const a = cajon(1);
  const d = llevarDiseno(vacio, a.origen, a);
  d.alternativas[0].partidas[1].precio = '12';
  const b = cajon(1, { relleno: 3 }, { Q: 4 });
  const actualizado = llevarDiseno(d, b.origen, b);
  assert.equal(actualizado.alternativas[0].partidas[1].precio, '12');
  assert.equal(actualizado.alternativas[0].condiciones.caudal, 4);
  const c = cajon(1, { espesorMuro: 0.3 });
  const dos = llevarDiseno(actualizado, c.origen, c);
  assert.equal(dos.alternativas[1].nombre, a.nombre + ' 2');
  assert.match(calcular(dos).avisos.join(' '), /Caudal de diseño.*Relleno.*Compara alternativas/);
  const mensajes = avisos({ alternativas: [a, b, cuneta()] });
  assert.equal(new Set(mensajes).size, mensajes.length);
  for (const texto of ['aletas', 'lado de la calzada', 'distinto tipo']) assert.ok(mensajes.join(' ').includes(texto));
});

test('La opción más barata se descarta si falla. Excel y CSV indican la base por metro', () => {
  const alternativas = [cuneta({ h: 0.03 }), cuneta()].map((a, precio) =>
    ({ ...a, partidas: a.partidas.map(p => ({ ...p, precio })) }));
  const { entrada, resultado } = calcular({ ...fhwa, alternativas });
  assert.equal(resultado.elegida, 1);
  assert.match(csvCostos(entrada, resultado, baseCostos), /por metro de obra/);
  const filas = filasCostos(resultado.alternativas.map((a, i) => ({ ...a, origen: alternativas[i].origen })), baseCostos);
  assert.equal(filas[1][2], 'Inversión por metro de obra');
  const libro = escribirXlsx([{ nombre: 'COSTOS', filas }]);
  const leidas = importarCostos(leerXlsx(libro, 'COSTOS').filas, entrada.periodo, alternativas);
  assert.equal(leidas.length, 2);
  leidas.forEach((a, i) => assert.ok(Math.abs(a.inversion - resultado.alternativas[i].inversion) < 1e-9));
});
