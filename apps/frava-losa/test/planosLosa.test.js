const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, readdirSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { armadoLosa, acerosLosaCsv } = require('../src/draw/acerosLosa');
const { datosPlanoLosa, planoLosaHtml, planoLosaDxf } = require('../src/draw/planosLosa');

const panel = cambios => calcular('panel', { ...inicial.panel, ...cambios });

test('Los nueve esquemas asignan cada borde a una sola barra superior', () => {
  for (let caso = 1; caso <= 9; caso++) {
    const modelo = armadoLosa(panel({ caso }), 2);
    const superiores = modelo.barras.slice(2);
    assert.equal(superiores.flatMap(b => b.bordes).sort().join(''), 'ENOS');
    for (const b of superiores) {
      assert.equal(b.longitud, 2);
      for (const lado of b.bordes) {
        assert.equal(b.vertical, 'NS'.includes(lado));
        assert.equal(b.posicion.endsWith(' continua'), modelo.continuos.includes(lado));
      }
    }
    const [planta, seccion, iso] = datosPlanoLosa(modelo).grupos;
    const barras = v => v.trazos.filter(t => t.capa === 'S-CONC-RBAR');
    const esquinas = [0, 4, 0, 0, 1, 0, 2, 2, 0, 0][caso];
    assert.equal(barras(planta).length, 6 + 2 * esquinas);
    assert.equal(barras(planta).filter(t => t.trazo).length, 4 + 2 * esquinas);
    assert.equal(barras(seccion).length, 3);
    assert.ok(iso.trazos.length >= 8);
  }
  assert.deepEqual(armadoLosa(panel({ caso: 4 }), 1).continuos, ['N', 'E']);
});

test('Planilla del panel interior suma antes de redondear y cuenta ambos apoyos', () => {
  assert.equal(acerosLosaCsv(armadoLosa(panel(), 1)), [
    'Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    'Inferior corta,10,18,4.00,44.4', 'Inferior larga,10,14,5.00,43.2',
    'Superior corta continua,10,36,1.00,22.2', 'Superior larga continua,10,28,1.00,17.3',
    'Total,,,,127.0', '',
  ].join('\n'));
});

test('La vista imprimible y el DXF identifican las mismas barras y escalas', () => {
  const modelo = armadoLosa(panel({ caso: 4 }), 1);
  for (const texto of [planoLosaHtml(modelo), planoLosaDxf(modelo)]) {
    assert.doesNotMatch(texto, /NaN|undefined|preliminar/i);
    for (const rotulo of ['Indicadas', 'Sin escala', 'FRAVA Losa v', 'NSR-10 C.13.9',
      ...modelo.barras.map(b => b.posicion + ': Ø10 c/' + b.s / 10 + ' cm')]) assert.ok(texto.includes(rotulo), rotulo);
  }
});

test('Sin longitud válida, panel válido y separaciones viables no hay entregables', () => {
  for (const valor of [undefined, '', null, 0, -1, 2.001, NaN, Infinity]) {
    assert.throws(() => armadoLosa(panel(), valor), /extensión/);
  }
  assert.throws(() => armadoLosa(panel({ la: 7 }), 1), /luz/);
  assert.throws(() => armadoLosa(panel({ cargaViva: 10000 }), 1), /separación/);
});

test('La CLI rechaza una extensión ausente sin escribir archivos', t => {
  const dir = mkdtempSync(join(tmpdir(), 'losa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const ruta = join(dir, 'entrada.json');
  writeFileSync(ruta, JSON.stringify([{ id: 'panel', panel: inicial.panel }]));
  const salida = spawnSync(process.execPath, ['tools/planos_losa.js', ruta, dir], { encoding: 'utf8' });
  assert.equal(salida.status, 1);
  assert.match(salida.stderr, /extensión/);
  assert.deepEqual(readdirSync(dir), ['entrada.json']);
});
