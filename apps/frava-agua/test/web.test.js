// Lectura y escritura de archivos en la versión web (archivos.web.js), con navegador simulado.
const assert = require('node:assert/strict');
const { test } = require('node:test');

globalThis.URL.createObjectURL = (blob) => { globalThis.ultimoBlob = blob; return 'blob:prueba/1'; };

const { escribirBytes, leerBytes } = require('../src/data/archivos.web');

test('escribirBytes guarda los bytes como Blob xlsx y devuelve su URL', async () => {
  const uri = escribirBytes('plantilla-sanitario.xlsx', new Uint8Array([0x50, 0x4b, 3, 4]));
  assert.equal(uri, 'blob:prueba/1');
  assert.equal(globalThis.ultimoBlob.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  assert.deepEqual([...new Uint8Array(await globalThis.ultimoBlob.arrayBuffer())], [0x50, 0x4b, 3, 4]);
});

test('leerBytes lee un File/Blob directamente', async () => {
  const bytes = await leerBytes(new Blob([new Uint8Array([1, 2, 3])]));
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual([...bytes], [1, 2, 3]);
});

test('leerBytes lee una URL con fetch y falla con mensaje si no responde', async () => {
  const pedidas = [];
  globalThis.fetch = async (u) => {
    pedidas.push(u);
    if (u === 'blob:malo') return { ok: false, status: 404 };
    return { ok: true, arrayBuffer: async () => new Uint8Array([9, 8]).buffer };
  };
  assert.deepEqual([...(await leerBytes('blob:bueno'))], [9, 8]);
  await assert.rejects(leerBytes('blob:malo'), /No se pudo leer el archivo \(404\)/);
  assert.deepEqual(pedidas, ['blob:bueno', 'blob:malo']);
});
