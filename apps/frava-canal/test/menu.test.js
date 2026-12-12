const test = require('node:test');
const assert = require('node:assert/strict');
const { OBRAS, crearMenu, estadoInicial, abrir, volver, recientes } = require('../src/ui/menu');
const { HERRAMIENTAS } = require('../src/ui/herramientas');

test('el catálogo agrupa las trece obras en el orden del menú', () => {
  assert.deepEqual(OBRAS.map(({ id, grupo }) => [id, grupo]), [
    ['canal', 'Conducción'],
    ['remanso', 'Conducción'],
    ['infiltracion', 'Conducción'],
    ['tomas', 'Captación'],
    ['rapidas', 'Caídas y disipación'],
    ['resalto', 'Caídas y disipación'],
    ['caudales', 'Medición'],
    ['transiciones', 'Obras de arte'],
    ['desarenador', 'Obras de arte'],
    ['puenteCanal', 'Obras de arte'],
    ['sifon', 'Obras de arte'],
    ['alcantarilla', 'Obras de arte'],
    ['tomaCanal', 'Obras de arte'],
  ]);
  for (const { titulo, descripcion, grupo, entregables } of OBRAS) {
    assert.ok(titulo.trim() && descripcion.trim() && grupo.trim());
    assert.ok(entregables.length > 0 && entregables.every((nombre) => nombre.trim()));
  }
});

test('las herramientas usan los ids, títulos y orden del catálogo', () => {
  assert.deepEqual(HERRAMIENTAS, OBRAS.map(({ id, titulo }) => [id, titulo]));
});

test('la navegación abre cada obra, vuelve al inicio y permite salir', () => {
  assert.equal(estadoInicial(), 'inicio');
  for (const { id } of OBRAS) {
    assert.equal(abrir(estadoInicial(), id), id);
    assert.equal(volver(id), 'inicio');
  }
  assert.equal(abrir('canal', 'desconocida'), 'canal');
  assert.equal(volver('inicio'), null);
});

test('Continuar adelanta la última obra y conserva hasta tres ids únicos', () => {
  const lista = ['canal', 'tomas', 'tomas', 'resalto'];
  assert.deepEqual(recientes(lista, 'canal'), ['canal', 'tomas', 'resalto']);
  assert.deepEqual(recientes(lista, 'remanso'), ['remanso', 'canal', 'tomas']);
  assert.deepEqual(recientes([], 'rapidas'), ['rapidas']);
  assert.deepEqual(lista, ['canal', 'tomas', 'tomas', 'resalto']);
});

test('Pérdidas por infiltración entrega solo la memoria', () => {
  const obra = OBRAS.find(({ id }) => id === 'infiltracion');
  assert.equal(obra.titulo, 'Pérdidas por infiltración');
  assert.deepEqual(obra.entregables, ['Memoria']);
});

test('toma de canal a canal ofrece memoria, plano A3, DXF y vista 3D', () => {
  const obra = OBRAS.find(({ id }) => id === 'tomaCanal');
  assert.equal(obra.titulo, 'Toma de canal a canal');
  assert.deepEqual(obra.entregables, ['Memoria', 'Plano A3', 'DXF', '3D']);
});

test('crearMenu navega un catálogo ajeno sin abrir obras de canal', () => {
  const menu = crearMenu([{ id: 'poblacion' }]);
  assert.equal(menu.abrir(menu.estadoInicial(), 'poblacion'), 'poblacion');
  assert.equal(menu.abrir('poblacion', 'canal'), 'poblacion');
  assert.equal(menu.volver('poblacion'), 'inicio');
  assert.deepEqual(menu.recientes([], 'poblacion'), ['poblacion']);
});
