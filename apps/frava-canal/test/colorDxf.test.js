const test = require('node:test');
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const plantilla = require('../src/draw/plantillaLamina');
const { dxfLaminaComun } = require('../src/draw/dxfLamina');
const { datosCanal } = require('../src/draw/planos');
const { calcularCanal } = require('../src/calc/canal');
const { A } = require('./casosDxf');

const capas = new Map([...plantilla.dxf.matchAll(/^  0\nLAYER\n[\s\S]*?  2\n([^\n]+)\n[\s\S]*?(?=^  0\n)/gm)]
  .map(([registro, nombre]) => [nombre, registro]));

test('La tinta de la plantilla es ACI 7 y los materiales conservan sus colores', () => {
  const materiales = new Map([['S-CONC-RBAR', 0xb52323], ['C-ROAD-RBAR', 0xb52323],
    ['C-TOPO-EXST', 0xa8571b], ['C-CANL-AGUA', 0x0b6aa8], ['C-STRM-INVT', 0x0b6aa8]]);
  for (const [nombre, registro] of capas) {
    if (materiales.has(nombre)) assert.ok(registro.includes('\n420\n' + materiales.get(nombre) + '\n'), nombre);
    else if (/^[CS]-/.test(nombre) && nombre !== 'C-CANL-HTCH') {
      assert.match(registro, /\n 62\n7\n/, nombre);
      assert.doesNotMatch(registro, /\n420\n/, nombre);
    }
  }
  for (const nombre of ['C-ROAD-JOIN', 'C-ROAD-RBAR']) assert.match(capas.get(nombre), /\n370\n35\n/);
});

test('La plantilla declara las capas NCS usadas al dibujar las láminas de todas las apps', () => {
  const apps = join(__dirname, '../..');
  for (const app of readdirSync(apps).filter(n => n.startsWith('frava-'))) {
    const dir = join(apps, app, 'src/draw');
    for (const archivo of readdirSync(dir).filter(n => n.endsWith('.js') && n !== 'plantillaLamina.js')) {
      const fuente = readFileSync(join(dir, archivo), 'utf8');
      for (const [, nombre] of fuente.matchAll(/['"]([CS]-[A-Z-]+)['"]/g)) {
        assert.ok(capas.has(nombre), app + '/' + archivo + ' · ' + nombre);
      }
    }
  }
});

test('La tinta del modelo respeta el orden de los sólidos, sus huecos y los límites de vista', () => {
  const datos = datosCanal(calcularCanal(A), {});
  const caja = (a, b) => [[a, -4], [b, -4], [b, 4], [a, 4]];
  const capa = 'C-ANNO-DIMS';
  const linea = x => ({ capa, puntos: [[x, -1], [x, 1]], contorno: '#243D4C' });
  const rotulo = x => ({ capa: 'C-ANNO-TEXT', p: [x, 0], valor: 'Fondo ' + x, h: 2.5 });
  const vista = { ...datos.grupos[0], trazos: [linea(2),
    { capa, puntos: caja(0, 12), relleno: true, color: '#FFFFFF' }, linea(2),
    { capa, puntos: caja(4, 12), hueco: caja(8, 11), relleno: true, color: '#0E1B26' }, linea(6)],
    rotulos: [-2, 2, 6, 9].map(rotulo) };
  const { dxf } = dxfLaminaComun({ ...datos, grupos: [vista, { ...vista, trazos: [], rotulos: [rotulo(2)] }] });
  const entidades = dxf.split(/^  0\n/m);
  const color = r => Number(r.match(/\n420\n(\d+)/)?.[1] ?? 0);
  assert.deepEqual(entidades.filter(r => r.startsWith('TEXT\n') && r.includes('\nFondo ')).map(color),
    [0, 0x0e1b26, 0, 0x0e1b26, 0]);
  assert.deepEqual(entidades.filter(r => r.startsWith('LWPOLYLINE\n') && r.includes('\n' + capa + '\n')
    && !r.includes('\n 67\n1\n')).map(color), [0, 0x243d4c, 0]);
});
