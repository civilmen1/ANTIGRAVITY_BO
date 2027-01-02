const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCostos, importarCostos } = require('../src/ui/datosCostos');
const { calcular, inicial } = require('../src/ui/datos');
const { fhwa, vacio, llevarDiseno } = require('../src/ui/datosCostos');
const { filasCostos, csvCostos } = require('../../frava-canal/src/costos/tablaCostos');
const { escribirXlsx, leerXlsx } = require('../../frava-agua/src/calc/xlsx');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');

test('Sin precios no hay comparación. FHWA, tablas 2.18 a 2.20', () => {
  assert.equal(calcular('costos', vacio).resultado, null);
  const r = calcularCostos(fhwa).resultado;
  const publicados = [[2266, 2112], [2081, 1987], [1934, 1886], [1815, 1805], [1718, 1739]];
  r.sensibilidad.forEach((p, i) => p.VPtotal.forEach((v, j) => assert.ok(Math.abs(v - publicados[i][j]) < 1)));
  assert.ok(Math.abs(r.cambiosTotal[0].tasa - 5.29) < .005);
  assert.equal(r.alternativas[0].residual, 100);
  assert.equal(r.elegida, 0);
  assert.equal(r.elegidaTotal, 1);
});

test('Tasa cero, última vida declarada y exclusión por servicio', () => {
  const alternativas = fhwa.alternativas.map(a => ({ ...a, cumple: false,
    intervenciones: [{ concepto: 'Sellado', costo: 20, anio: 34 }, ...a.intervenciones.slice().reverse()] }));
  const d = { ...fhwa, alternativas, tasa: 0, tasaMin: 0 };
  const r = calcularCostos(d).resultado;
  assert.equal(r.elegida, null);
  assert.equal(r.alternativas[0].residual, 100);
  for (const a of r.alternativas) assert.equal(a.CAUE, a.VP / 35);
  assert.match(memoriaCostosHtml(d, r), /Ninguna alternativa cumple/);
});

test('Dos cruces de los mismos flujos dentro del intervalo', () => {
  const intervencion = (anio, costo) => ({ anio, costo, concepto: 'Obra' });
  const r = calcularCostos({ ...fhwa, tasaMax: 10, alternativas: [
    { nombre: 'A', cumple: true, inversion: 9021, intervenciones: [intervencion(2, 10000)] },
    { nombre: 'B', cumple: true, inversion: 0, intervenciones: [intervencion(1, 19000)] },
  ] }).resultado;
  assert.deepEqual(r.cambios.map(x => x.a), [0, 1]);
  [97, 93].forEach((v, i) => assert.ok(Math.abs(r.cambios[i].tasa - (100 / v - 1) * 100) < .005));
});

test('Planilla COSTOS de ida y vuelta, errores por fila', () => {
  const filas = filasCostos(fhwa.alternativas);
  const bytes = escribirXlsx([{ nombre: 'COSTOS', filas }]);
  assert.deepEqual(importarCostos(leerXlsx(bytes, 'COSTOS').filas, 35, fhwa.alternativas), fhwa.alternativas);
  filas[3][3] = '';
  filas[4][1] = 35;
  assert.throws(() => importarCostos(filas, 35), /Fila 4.*Fila 5/s);
});

test('Actualizar cada diseño conserva sus precios y conservación', () => {
  for (const tipo of ['flexible', 'rigido', 'pca']) {
    const { entrada, resultado } = calcular(tipo, inicial[tipo]);
    const d = llevarDiseno(vacio, tipo, entrada, resultado);
    const a = d.alternativas.find(x => x.origen === tipo);
    a.partidas[0].precio = 20;
    a.mantenimiento = 10;
    a.intervenciones = fhwa.alternativas[0].intervenciones;
    const nuevo = llevarDiseno(d, tipo, entrada, { ...resultado, cumple: false });
    const b = nuevo.alternativas.filter(x => x.origen === tipo);
    assert.deepEqual(b, [{ ...a, cumple: false }]);
    const limpio = llevarDiseno(fhwa, tipo, entrada, resultado);
    assert.equal(limpio.tasa, undefined);
    assert.ok(!limpio.alternativas.some(x => /^Alternativa/.test(x.nombre)));
    if (tipo === 'pca') assert.equal(a.partidas[0].espesor, resultado.h / 10);
  }
});

test('Escapa entradas en memoria, gráficas y CSV', () => {
  const d = structuredClone(fhwa);
  d.alternativas[0].nombre = '=<script>1</script>';
  d.alternativas[1].intervenciones[0].concepto = '+<iframe>';
  d.precios.fuente = '@<img>';
  d.fuenteTasa = '-<svg onload>';
  const r = calcularCostos(d).resultado;
  const html = memoriaCostosHtml(d, r);
  assert.doesNotMatch(html, /<script>|<iframe>|<img>|<svg onload>/);
  const csv = csvCostos(d, r);
  for (const marca of ['=', '+', '@', '-']) assert.ok(csv.includes("'" + marca + '<'));
  assert.ok(csv.includes(',-100.00,'), 'el residual se abre como número');
});

test('Las partidas por cantidad no requieren área y una alternativa excluida nunca gana', () => {
  const alternativas = [
    { nombre: 'Partidas', cumple: true, partidas: [{ concepto: 'Obra', cantidad: 2, unidad: 'glb', precio: 90 }] },
    { nombre: 'Sin servicio', cumple: false, inversion: 1 },
  ];
  const { resultado: r, avisos } = calcularCostos({ ...fhwa, alternativas });
  assert.deepEqual(r.orden, [0]);
  assert.equal(r.alternativas[0].inversion, 180);
  assert.ok(avisos.some(x => x.includes('Solo una')));
  assert.ok(r.sensibilidad.every(x => x.elegida === 0));
  delete alternativas[0].partidas[0].precio;
  assert.match(calcularCostos({ ...fhwa, alternativas }).errores[0], /^Comparación económica no realizada.*Partidas.*precio/);
});

test('Empate y servicio agotado al final del período', () => {
  const alternativa = { cumple: true, inversion: 90, intervenciones: [{ concepto: 'Reparación', anio: 5, costo: 10, vida: 5 }] };
  const r = calcularCostos({ ...fhwa, alternativas: ['A', 'B'].map(nombre => ({ ...alternativa, nombre })) });
  assert.equal(r.resultado.alternativas[0].residual, 0);
  assert.deepEqual(r.resultado.cambios, []);
  assert.ok(r.avisos.some(m => m.includes('mismo costo')));
  assert.ok(r.avisos.some(m => m.includes('mismo servicio')));
});
