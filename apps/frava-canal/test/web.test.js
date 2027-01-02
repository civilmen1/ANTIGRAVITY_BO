// Módulos de la versión web (Metro los elige en el navegador): se prueban con
// localStorage, document, URL.createObjectURL y window simulados.
const assert = require('node:assert/strict');
const { test, beforeEach } = require('node:test');

function simularNavegador() {
  const datos = new Map();
  globalThis.localStorage = {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
  };
  let n = 0;
  const urls = { creadas: [], liberadas: [] };
  globalThis.URL.createObjectURL = (blob) => { const u = `blob:prueba/${++n}`; urls.creadas.push({ u, blob }); return u; };
  globalThis.URL.revokeObjectURL = (u) => urls.liberadas.push(u);
  const enlaces = [];
  globalThis.document = {
    createElement: (tag) => {
      const el = { tag, style: {}, clics: 0, click() { this.clics += 1; }, remove() { this.quitado = true; } };
      enlaces.push(el);
      return el;
    },
    body: { appendChild: (el) => { el.agregado = true; } },
  };
  return { datos, urls, enlaces };
}

let nav;
beforeEach(() => { nav = simularNavegador(); });

test('leer y guardar van y vuelven por localStorage con prefijo frava:', async () => {
  const { leer, guardar, PREFIJO } = require('../src/data/almacen.web');
  assert.equal(PREFIJO, 'frava:');
  assert.deepEqual(await leer('perfil.json', { vacio: true }), { vacio: true });
  guardar('perfil.json', { nombre: 'Ana', depto: 'La Paz' });
  assert.ok(nav.datos.has('frava:perfil.json'));
  assert.deepEqual(await leer('perfil.json', null), { nombre: 'Ana', depto: 'La Paz' });
  nav.datos.set('frava:roto.json', '{no es json');
  assert.equal(await leer('roto.json', 'def'), 'def');
});

test('escribirTexto crea un Blob con el tipo de la extensión, de texto o de bytes', async () => {
  const { escribirTexto, nombreDe } = require('../src/data/almacen.web');
  const u1 = escribirTexto('canal.dxf', '0\nEOF\n');
  const b1 = nav.urls.creadas.at(-1).blob;
  assert.equal(b1.type, 'application/dxf');
  assert.equal(await b1.text(), '0\nEOF\n');
  assert.equal(nombreDe(u1), 'canal.dxf');

  const u2 = escribirTexto('plantilla.XLSX', new Uint8Array([0x50, 0x4b, 3, 4]));
  const b2 = nav.urls.creadas.at(-1).blob;
  assert.equal(b2.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  assert.deepEqual([...new Uint8Array(await b2.arrayBuffer())], [0x50, 0x4b, 3, 4]);
  assert.equal(nombreDe(u2), 'plantilla.XLSX');

  escribirTexto('raro.zzz', 'x');
  assert.equal(nav.urls.creadas.at(-1).blob.type, 'application/octet-stream');
});

test('compartir descarga con <a download> y el nombre del archivo', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { escribirTexto } = require('../src/data/almacen.web');
  const { compartir } = require('../src/data/compartir.web');
  const uri = escribirTexto('seccion.dxf', 'x');

  await compartir(uri, { mimeType: 'application/dxf' });
  const a = nav.enlaces.at(-1);
  assert.equal(a.tag, 'a');
  assert.equal(a.href, uri);
  assert.equal(a.download, 'seccion.dxf');
  assert.equal(a.clics, 1);
  assert.ok(a.agregado && a.quitado);

  await compartir(uri, { nombre: 'otro.dxf' });
  assert.equal(nav.enlaces.at(-1).download, 'otro.dxf');

  await compartir('https://ejemplo/x');
  assert.equal(nav.enlaces.at(-1).download, 'archivo');

  t.mock.timers.tick(60000);
  assert.deepEqual(nav.urls.liberadas, [uri, uri]);
});

test('imprimir.web respeta un @page propio y si no, fija A4 o A3 apaisado', () => {
  const { prepararHtml } = require('../src/ui/imprimir.web');
  const propio = '<html><head><style>@page{size:A4 landscape}</style></head><body/></html>';
  assert.equal(prepararHtml(propio, true), propio);
  const a4 = prepararHtml('<html><head></head><body>m</body></html>', false);
  assert.match(a4, /@page\{size:A4 portrait;margin:0\}.*<\/head>/s);
  assert.match(prepararHtml('<body>p</body>', true), /^<style>@page\{size:A3 landscape/);
});

test('imprimir.web escribe el documento en una ventana nueva y avisa si está bloqueada', async () => {
  const { abrirDocumento, AVISO } = require('../src/ui/imprimir.web');
  const avisos = [];
  const escrito = [];
  const ventana = {
    document: { open() {}, write: (h) => escrito.push(h), close() {}, readyState: 'loading', title: '' },
    addEventListener: (ev, fn) => { ventana.alCargar = { ev, fn }; },
    focus() {}, print() { ventana.impreso = true; },
  };
  globalThis.window = { open: () => ventana, alert: (m) => avisos.push(m) };
  await abrirDocumento('<html><head></head><body>x</body></html>', { titulo: 'Memoria', apaisado: false });
  assert.match(escrito[0], /A4 portrait/);
  assert.equal(ventana.document.title, 'Memoria');
  assert.equal(ventana.alCargar.ev, 'load');

  globalThis.window = { open: () => null, alert: (m) => avisos.push(m) };
  await abrirDocumento('<p/>');
  assert.deepEqual(avisos, [AVISO]);
});
