const test = require('node:test');
const assert = require('node:assert/strict');
const { leerXlsx } = require('../../frava-agua/src/calc/xlsx');
const { calcularPilote, leerPerfil, defecto } = require('../src/calc/pilote');
const { esfuerzoEfectivo, esfuerzoMedio } = require('../src/calc/esfuerzos');
const { BASE, entradaPilote, estratosCsv, plantillaExcel, importarEstratos } = require('../src/ui/datosPilote');
const { casos } = require('../tools/memorias_zapata');
const { memoriaPiloteHtml } = require('../src/draw/memoriaPilote');

test('El perfil integra la tensión por tramos de agua y profundidad crítica', () => {
  const perfil = leerPerfil(BASE);
  const s6 = 4 * 18 + 2 * (19 - 9.81);
  const s9 = s6 + 3 * (20 - 9.81);
  assert.equal(esfuerzoEfectivo(perfil, 6), s6);
  assert.ok(Math.abs(esfuerzoMedio(perfil, 6, 12, 9) - ((s6 + s9) / 2 + s9) / 2) < 1e-12);
});

test('Cada CSV de memoria admite reimportación sin cambiar ningún resultado', () => {
  for (const [id, datos] of Object.entries(casos)) {
    if (!id.startsWith('pilote-')) continue;
    const estratos = importarEstratos(estratosCsv(datos.estratos));
    assert.deepEqual(calcularPilote({ ...datos, estratos }), calcularPilote(datos), id);
  }
});

test('La plantilla XLSX, las filas pegadas y el formulario aceptan decimales con coma', () => {
  const libro = leerXlsx(plantillaExcel(), 'Estratos');
  const estratos = importarEstratos(libro.filas);
  const entrada = entradaPilote({ ...defecto, ...BASE, d: '0,60', estratos });
  assert.deepEqual(calcularPilote(entrada), calcularPilote(BASE));
  assert.equal(importarEstratos('A\tArena\t12,5\t18\t20\t\t34')[0].espesor, 12.5);
  assert.throws(() => importarEstratos('Suelo\tArcilla\t12\t18'), /Faltan/);
});

test('La memoria escapa el nombre y el CSV conserva comillas y separadores', () => {
  const estratos = [{ ...BASE.estratos[0], nombre: 'A; "limo" <suelo>' }, BASE.estratos[1]];
  const d = { ...BASE, estratos };
  assert.equal(importarEstratos(estratosCsv(estratos))[0].nombre, estratos[0].nombre);
  assert.doesNotMatch(memoriaPiloteHtml(d, calcularPilote(d).resultado), /<suelo>/);
});

test('En la interfaz se usa la capa inferior y la cercanía no altera el veredicto', () => {
  const d = { ...BASE, cabeza: 0, L: 6, N: 1 };
  const r = calcularPilote(d).resultado;
  assert.equal(r.punta.nombre, BASE.estratos[1].nombre);
  assert.equal(r.capas.length, 1);
  assert.equal(r.cumple, true);
  assert.match(r.avisos.join(' '), /cuatro diámetros/);
});

test('La curva conserva los huecos de punta en fricción negativa', () => {
  const r = calcularPilote({ ...casos['pilote-friccion-negativa'], cabeza: 0 }).resultado;
  assert.deepEqual(r.curva[0], { L: 3, Qs: null, Qb: null, Qadm: null });
  assert.ok(r.curva[1].Qadm > 0);
  assert.ok(r.cargaPorPilote > 350);
});

test('El aviso de estrato débil compara resistencias a la misma profundidad', () => {
  const arcilla = BASE.estratos[0];
  const r = calcularPilote({ ...BASE, L: 4, estratos: [arcilla, { ...arcilla, cu: 15 }] }).resultado;
  assert.match(r.avisos.join(' '), /más débil/);
});
