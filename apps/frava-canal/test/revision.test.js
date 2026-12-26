const test = require('node:test');
const assert = require('node:assert/strict');
const { revisionInicial, nuevaRevision, normalizarEstado } = require('../src/ui/revisiones');

const fecha = '5/12/2026';

test('registra la emisión inicial y dos revisiones en orden', () => {
  const inicial = revisionInicial(fecha);
  const primera = nuevaRevision(inicial, ' Ajuste de cotas ', '6/12/2026');
  const segunda = nuevaRevision(primera, 'Cambio de trazado', '7/12/2026');

  assert.deepEqual(segunda, {
    revision: 2,
    revisiones: [
      { rev: 0, fecha, motivo: 'Emisión inicial' },
      { rev: 1, fecha: '6/12/2026', motivo: 'Ajuste de cotas' },
      { rev: 2, fecha: '7/12/2026', motivo: 'Cambio de trazado' },
    ],
  });
  assert.equal(inicial.revisiones.length, 1);
});

test('rechaza motivos vacíos o de solo espacios sin cambiar el estado', () => {
  const estado = revisionInicial(fecha);
  for (const motivo of ['', '   ']) {
    assert.deepEqual(nuevaRevision(estado, motivo, fecha), { error: 'Escribe el motivo de la revisión' });
    assert.deepEqual(estado, revisionInicial(fecha));
  }
});

test('recorta un motivo de 200 caracteres a 120', () => {
  const estado = nuevaRevision(revisionInicial(fecha), 'a'.repeat(200), fecha);
  assert.equal(estado.revisiones[1].motivo.length, 120);
});

test('recupera la emisión inicial si falta un historial válido', () => {
  for (const guardado of [null, {}, { revisiones: [null, { rev: -1 }, { rev: 1, motivo: ' ' }] }]) {
    assert.deepEqual(normalizarEstado(guardado, fecha), revisionInicial(fecha));
  }
});

test('ordena el historial, conserva la última entrada válida de cada número y corrige la revisión vigente', () => {
  const inicial = revisionInicial(fecha).revisiones[0];
  const primera = { rev: 1, fecha: '6/12/2026', motivo: 'Ajuste de cotas' };
  const segunda = { rev: 2, fecha: '7/12/2026', motivo: 'Cambio de trazado' };
  const guardado = {
    revision: 8,
    revisiones: [segunda, inicial, { ...primera, motivo: 'Anterior' }, primera],
  };
  assert.deepEqual(normalizarEstado(guardado, fecha), { revision: 2, revisiones: [inicial, primera, segunda] });
});
