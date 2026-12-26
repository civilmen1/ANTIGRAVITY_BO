const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { OBRAS } = require('../src/ui/menu');
const { resumenVigueta, memoriaViguetaHtml } = require('../src/draw/memoriaVigueta');
const { armadoTramo } = require('../src/draw/acerosLosa');
const { planoLosaDxf, planoLosaHtml, datosPlanoLosa } = require('../src/draw/planosLosa');
const { materialesViguetaCsv } = require('../src/draw/planoVigueta');

const caso = cambios => calcular('vigueta', { ...inicial.vigueta, ...cambios });

test('El menú ofrece materiales y la selección automática omite la serie', () => {
  const obra = OBRAS[OBRAS.findIndex(o => o.id === 'nervada') + 1];
  assert.equal(obra.id, 'vigueta');
  assert.deepEqual(obra.entregables, ['Memoria', 'Plano', 'DXF', 'Materiales']);
  const { entrada, resultado } = caso({ serie: '', paso: 710, h: 170 });
  assert.ok(!('serie' in entrada));
  const { alternativas } = resumenVigueta(entrada, resultado);
  assert.equal(alternativas.length, 24);
  assert.deepEqual(alternativas.filter(a => a[6]).map(a => a.slice(0, 2)), [[710, 170]]);
  const html = memoriaViguetaHtml(entrada, resultado);
  assert.match(html, /Momento de tabla VT50<\/td><td>—/);
  assert.match(html, /3\. Desarrollo numérico[\s\S]*4\. Resultados[\s\S]*5\. Alternativas[\s\S]*6\. Verificaciones/);
  assert.doesNotMatch(html, /NaN|undefined|null/);
});

test('Sin serie queda la memoria y con serie insuficiente se rotula el incumplimiento', () => {
  const c = caso({ ln: 8 });
  assert.throws(() => armadoTramo(c, 5), /ninguna serie/);
  assert.match(memoriaViguetaHtml(c.entrada, c.resultado), /No cumple/);
  const manual = caso({ ln: 8, serie: 'VT10' });
  assert.throws(() => armadoTramo(manual, 0), /ancho/);
  const modelo = armadoTramo(manual, 5);
  for (const doc of [planoLosaHtml(modelo), planoLosaDxf(modelo)]) {
    assert.match(doc, /No cumple/);
    assert.match(doc, /Vigueta VT10/);
  }
});

test('El corte conserva las dimensiones de ficha y la planilla redondea módulos completos', () => {
  for (const [paso, cantidad] of [[500, 1], [610, 2]]) {
    const modelo = armadoTramo(caso({ paso, h: 250, ln: 4 }), 5.1);
    const corte = datosPlanoLosa(modelo).grupos[1];
    const tes = corte.trazos.filter(t => t.capa === 'S-CONC' && t.puntos.length === 8);
    assert.equal(tes.length, 3 * cantidad);
    for (const { puntos } of tes) {
      for (const [i, medida] of [0.110, 0.114].entries()) {
        const valores = puntos.map(p => p[i]);
        assert.ok(Math.abs((Math.max(...valores) - Math.min(...valores)) * corte.factor - medida) < 1e-9);
      }
    }
    const csv = materialesViguetaCsv(modelo).split('\n');
    const n = cantidad === 1 ? 11 : 18;
    assert.equal(csv[1], ['Vigueta ' + modelo.r.serie, n, 'ud', '4.200', (n * 4.2 * 17).toFixed(2)].join(','));
    assert.equal(csv[2], 'Complementos,' + (cantidad === 1 ? 41 : 34) + ',ud,,');
    assert.equal(csv.some(f => f.startsWith('Hormigón de macizado')), modelo.r.macizado > 0);
  }
});

test('La CLI conserva materiales sin serie y sigue con la siguiente lámina', t => {
  const { spawnSync } = require('node:child_process');
  const { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } = require('node:fs');
  const { join } = require('node:path');
  const { tmpdir } = require('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'vigueta-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const ruta = join(dir, 'entrada.json');
  const datos = { ...inicial.vigueta, paso: 610, h: 250, ln: 6.5, cargaViva: 3 };
  const doble = { id: 'doble', tipo: 'vigueta', ancho: 7, datos };
  writeFileSync(ruta, JSON.stringify([doble, { ...doble, id: 'siguiente', datos: inicial.vigueta }]));
  const salida = spawnSync(process.execPath, ['tools/planos_losa.js', ruta, dir], { encoding: 'utf8' });
  assert.equal(salida.status, 0, salida.stderr);
  assert.match(salida.stderr, /doble · .*ninguna serie/);
  assert.equal(existsSync(join(dir, 'doble-losa.dxf')), false);
  assert.equal(readFileSync(join(dir, 'doble-materiales.csv'), 'utf8'), [
    'Posicion,Cantidad,Unidad,Longitud_m,Peso_kg',
    'Vigueta None,24,ud,6.700,2733.60',
    'Complementos,75,ud,,',
    'Hormigón de carpeta y nervios,4.505,m3,,', '',
  ].join('\n'));
  assert.ok(existsSync(join(dir, 'siguiente-losa.dxf')));
});
