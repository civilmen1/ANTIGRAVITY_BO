const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const { calcularRed } = require('../src/calc/red');
const { redEpanetInp } = require('../src/draw/epanet');
const { casosRed } = require('../tools/casos_agua');

function leerInp(texto) {
  const secciones = {};
  let seccion;
  for (const linea of texto.split('\n')) {
    const contenido = linea.split(';')[0].trim();
    if (!contenido) continue;
    if (contenido.startsWith('[')) {
      seccion = contenido.slice(1, -1);
      secciones[seccion] = [];
    } else secciones[seccion].push(contenido.split(/\s+/));
  }
  return secciones;
}

const r = calcularRed(casosRed.cerrada);

test('INP: secciones, conteos, unidades y diámetros en milímetros', () => {
  const inp = leerInp(redEpanetInp(r, { proyecto: 'Red de prueba' }));
  assert.deepEqual(Object.keys(inp), ['TITLE', 'JUNCTIONS', 'RESERVOIRS', 'PIPES', 'OPTIONS', 'COORDINATES', 'END']);
  assert.match(inp.TITLE[0].join(' '), /FRAVA Agua.*Red de prueba/);
  assert.equal(inp.JUNCTIONS.length, r.nudos.length - 1);
  assert.deepEqual(inp.RESERVOIRS, [['R', '100']]);
  assert.equal(inp.COORDINATES.length, r.nudos.length);
  assert.equal(inp.PIPES.length, r.tramos.length);
  assert.deepEqual(inp.OPTIONS, [['Units', 'LPS'], ['Headloss', 'H-W'], ['Trials', '200'],
    ['Accuracy', '0.001'], ['Demand', 'Model', 'DDA']]);
  for (const [i, tubo] of inp.PIPES.entries()) {
    assert.equal(Number(tubo[4]), r.tramos[i].D * 1000);
    assert.deepEqual(tubo.slice(5), [String(r.tramos[i].C), '0', 'Open']);
  }
});

test('INP: sanea IDs largos, caracteres inválidos y colisiones', () => {
  const ids = ['Nudo con ; espacios', 'Nudo_con___espacios', 'a'.repeat(32), 'A'.repeat(32), 'D'];
  const mapa = new Map(r.nudos.map((n, i) => [n.id, ids[i]]));
  const texto = redEpanetInp({ ...r, nudos: r.nudos.map((n) => ({ ...n, id: mapa.get(n.id) })),
    tramos: r.tramos.map((t) => ({ ...t, a: mapa.get(t.a), b: mapa.get(t.b) })) });
  assert.match(texto, /; ID /);
  const inp = leerInp(texto);
  const nudos = inp.COORDINATES.map(([id]) => id);
  assert.equal(new Set(nudos.map((id) => id.toUpperCase())).size, ids.length);
  assert.ok(nudos.every((id) => /^[^ ;]{1,31}$/.test(id)));
  assert.ok(inp.PIPES.every(([, a, b]) => nudos.includes(a) && nudos.includes(b)));
});

test('INP: presiones de la malla cuadrada frente a EPANET', (t) => {
  const python = process.env.FRAVA_PYTHON || 'python3';
  const disponible = spawnSync(python, ['-c', 'import wntr'], { encoding: 'utf8' });
  if (disponible.status !== 0) {
    t.skip('WNTR no está disponible. Se omite la comparación con EPANET.');
    return;
  }
  const script = `
import json, pathlib, sys, tempfile, wntr
with tempfile.TemporaryDirectory() as carpeta:
    ruta = pathlib.Path(carpeta) / 'red.inp'
    ruta.write_text(sys.stdin.read(), encoding='utf-8')
    red = wntr.network.WaterNetworkModel(str(ruta))
    simulador = wntr.sim.EpanetSimulator(red)
    resultado = simulador.run_sim(file_prefix=str(ruta.with_suffix('')))
    print(json.dumps(resultado.node['pressure'].iloc[0].to_dict()))
`;
  const ejecucion = spawnSync(python, ['-c', script], { input: redEpanetInp(r), encoding: 'utf8' });
  assert.equal(ejecucion.status, 0, ejecucion.stderr);
  const presiones = JSON.parse(ejecucion.stdout);
  for (const n of r.nudos.filter((n) => !n.reservorio)) {
    assert.ok(Math.abs(presiones[n.id] - n.presion) <= 0.05, `${n.id}: ${presiones[n.id]} ≈ ${n.presion}`);
  }
});
