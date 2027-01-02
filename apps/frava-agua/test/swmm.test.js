const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { delimiter, join } = require('node:path');
const { calcularSanitario, ROTULO } = require('../src/calc/sanitario');
const { redSwmmInp } = require('../src/draw/swmm');
const { casosColector } = require('../tools/casos_agua');

const r = calcularSanitario(casosColector.colector_caidas);
const inp = redSwmmInp(r);

function secciones(texto) {
  const entrada = new Map();
  let filas;
  for (const linea of texto.split('\n')) {
    const titulo = /^\[(\w+)\]$/.exec(linea);
    if (titulo) entrada.set(titulo[1], filas = []);
    else if (linea.trim() && !linea.startsWith(';')) filas.push(linea.split(/\s+/));
  }
  return Object.fromEntries(entrada);
}

test('SWMM exporta cotas, offsets, diámetros métricos y QDT en L/s', () => {
  const s = secciones(inp);
  for (const nombre of ['TITLE', 'OPTIONS', 'JUNCTIONS', 'OUTFALLS', 'CONDUITS', 'XSECTIONS', 'DWF', 'COORDINATES']) {
    assert.ok(Object.hasOwn(s, nombre), nombre);
  }
  const opciones = Object.fromEntries(s.OPTIONS);
  assert.equal(opciones.FLOW_UNITS, 'LPS');
  assert.equal(opciones.FLOW_ROUTING, 'DYNWAVE');
  assert.equal(opciones.INFILTRATION, 'HORTON');
  assert.equal(opciones.LINK_OFFSETS, 'DEPTH');
  assert.equal(s.JUNCTIONS.length, r.camaras.length - 1);
  assert.equal(s.OUTFALLS.length, 1);
  assert.equal(s.OUTFALLS[0][2], 'FREE');
  assert.equal(s.CONDUITS.length, r.tramos.length);
  assert.equal(s.XSECTIONS.length, r.tramos.length);
  assert.equal(s.COORDINATES.length, r.camaras.length);
  assert.ok(inp.includes(ROTULO));
  assert.ok(inp.endsWith('; [END]\n'));
  assert.doesNotMatch(inp, /preliminar/i);
  const cerca = (texto, valor) => assert.ok(Math.abs(Number(texto) - valor) < 1e-8, `${texto} ≈ ${valor}`);
  for (const [id, fondo, profundidad] of s.JUNCTIONS) {
    const c = r.camaras.find((c) => c.id === id);
    cerca(fondo, c.fondo);
    cerca(profundidad, c.profundidad);
  }
  for (const [i, [id, a, b, L, n, z1, z2]] of s.CONDUITS.entries()) {
    const t = r.tramos[i];
    const origen = r.camaras.find((c) => c.id === a);
    const destino = r.camaras.find((c) => c.id === b);
    cerca(L, t.L);
    cerca(n, 0.013);
    cerca(z1, t.fondoA - origen.fondo);
    cerca(z2, t.fondoB - destino.fondo);
    const caida = destino.caidas.find((c) => c.tramo === id).caida;
    const empate = t.fondoB - caida - destino.fondo;
    cerca(z2, caida + empate);
    assert.ok(empate >= -1e-8);
    if (a === 'C4') assert.ok(caida > 0);
    assert.deepEqual(s.XSECTIONS[i].slice(0, 2), [id, 'CIRCULAR']);
    cerca(s.XSECTIONS[i][2], t.D);
    const [, variable, aporte] = s.DWF.find(([nudo]) => nudo === a);
    assert.equal(variable, 'FLOW');
    cerca(aporte, t.L * r.caudales.qDistribuido + (origen.descarga ?? 0));
  }
  cerca(s.DWF.reduce((suma, [, , q]) => suma + Number(q), 0), r.caudales.QDT);
});

test('los identificadores SWMM son únicos incluso al sanear o truncar', () => {
  const nombres = ['A B', 'a_b', 'X'.repeat(31) + '1', 'X'.repeat(31) + '2', 'C;5'];
  const camaras = r.camaras.map((c, i) => ({ ...c, id: nombres[i] }));
  const ids = new Map(r.camaras.map((c, i) => [c.id, nombres[i]]));
  const tramos = r.tramos.map((t, i) => ({ ...t, id: nombres[i], a: ids.get(t.a), b: ids.get(t.b) }));
  const s = secciones(redSwmmInp({ ...r, camaras, tramos }, { proyecto: 'Nombre\n[OPTIONS]' }));
  for (const filas of [s.COORDINATES, s.CONDUITS]) {
    const ids = filas.map(([id]) => id.toUpperCase());
    assert.equal(new Set(ids).size, filas.length);
    assert.ok(ids.every((id) => /^[A-Z0-9_-]{1,31}$/.test(id)));
  }
  for (const [, a, b] of s.CONDUITS) {
    assert.ok(s.COORDINATES.some(([id]) => id === a));
    assert.ok(s.COORDINATES.some(([id]) => id === b));
  }
});

const ramal = calcularSanitario({
  P: 8193, Dot: 122,
  camaras: 'A 0 0 101\nB 0 40 101\nC 50 0 100 2',
  tramos: 'T1 A C\nT2 B C',
});
const inpRamal = redSwmmInp(ramal);

test('una descarga con varios afluentes conserva su cámara y su aporte', () => {
  const s = secciones(inpRamal);
  const [descarga] = s.OUTFALLS;
  assert.equal(s.OUTFALLS.length, 1);
  assert.equal(s.JUNCTIONS.length, ramal.camaras.length);
  assert.equal(s.CONDUITS.length, ramal.tramos.length + 1);
  assert.deepEqual(s.CONDUITS.filter(([, , b]) => b === descarga[0]).map(([, a]) => a), ['C']);
  assert.deepEqual(s.DWF.find(([id]) => id === 'C'), ['C', 'FLOW', '2']);
});

test('SWMM 5.2 simula una hora con error de continuidad ≤ 1 %', (t) => {
  const opciones = { encoding: 'utf8', timeout: 30000 };
  const verificarMotor = () => spawnSync('python3', ['-c', 'from swmm.toolkit import solver'], opciones);
  let motor = verificarMotor();
  if (motor.error?.code === 'ENOENT') {
    t.skip('python3 no está disponible');
    return;
  }
  if (/No module named ['"]swmm/.test(motor.stderr)) {
    const carpeta = mkdtempSync(join(tmpdir(), 'frava-swmm-'));
    t.after(() => rmSync(carpeta, { recursive: true, force: true }));
    const instalar = spawnSync('python3',
      ['-m', 'pip', 'install', '--target', carpeta, '--disable-pip-version-check', '--retries', '0', 'swmm-toolkit'],
      opciones);
    if (instalar.status !== 0) {
      t.skip('swmm-toolkit no está disponible y pip no pudo instalarlo');
      return;
    }
    opciones.env = { ...process.env,
      PYTHONPATH: [carpeta, process.env.PYTHONPATH].filter(Boolean).join(delimiter) };
    motor = verificarMotor();
  }
  assert.equal(motor.status, 0, motor.stderr || String(motor.error));
  const script = `
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
from swmm.toolkit import solver

with TemporaryDirectory() as carpeta:
    base = Path(carpeta)
    inp, rpt, out = (base / f"colector.{ext}" for ext in ("inp", "rpt", "out"))
    inp.write_text(sys.stdin.read(), encoding="utf-8")
    try:
        solver.swmm_open(str(inp), str(rpt), str(out))
    except Exception:
        print(rpt.read_text())
        raise
    try:
        solver.swmm_start(1)
        while solver.swmm_step() > 0:
            pass
        solver.swmm_end()
        errores = solver.swmm_get_mass_balance()
        print("Continuidad (%):", errores)
        assert all(abs(error) <= 1 for error in errores), errores
    finally:
        solver.swmm_close()
`;
  for (const [caso, input] of [['caídas', inp], ['confluencia', inpRamal]]) {
    const corrida = spawnSync('python3', ['-c', script], { ...opciones, input });
    assert.equal(corrida.status, 0, corrida.stdout + corrida.stderr);
    t.diagnostic(`${caso}: ${corrida.stdout.trim()}`);
  }
});
