const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { inicial } = require('../src/ui/datos');
const { calcularJuntasPlano, planillaJuntas } = require('../src/draw/planillaJuntas');
const { planoJuntasHtml, datosPlanoJuntas } = require('../src/draw/planoJuntas');

const caso = { id: 'prueba', tipo: 'juntas', via: { carriles: 2, anchoCarril: 3.6 }, L: 4.5,
  pasadores: inicial.pasadores, amarre: inicial.amarre };

test('La lámina y la planilla comparten cantidades y longitudes de los motores', () => {
  const { resultado: r } = calcularJuntasPlano(caso);
  const html = planoJuntasHtml(r);
  assert.match(html, /Pasadores lisos Ø31.8 mm c\/0.30 m, L = 0.46 m/);
  assert.match(html, /Barras de amarre corrugadas Ø12.7 mm c\/1.20 m, L = 0.81 m/);
  assert.match(html, /0.40 m mínimo/);
  assert.match(html, /Admisible 25.6 MPa · Cumple/);
  const [, p, a, total] = planillaJuntas(r).trim().split('\r\n');
  assert.match(p, /^Pasadores,31.8,0.3,0.46,5352,/);
  assert.match(a, /^Barras de amarre,12.7,1.2,0.81,892,/);
  assert.ok(Math.abs(Number(total.split(',')[5]) - Number(p.split(',')[5]) - Number(a.split(',')[5])) < 0.011);
});

test('Un carril omite amarre y conserva el veredicto negativo del pasador', () => {
  const { resultado: r } = calcularJuntasPlano({ ...caso, via: { ...caso.via, carriles: 1 },
    pasadores: { ...caso.pasadores, P: 200 } });
  assert.equal(datosPlanoJuntas(r).grupos.length, 2);
  assert.doesNotMatch(planoJuntasHtml(r), /JUNTA LONGITUDINAL|Barras de amarre corrugadas/);
  assert.match(planoJuntasHtml(r), /No cumple/);
  assert.doesNotMatch(planillaJuntas(r), /Barras de amarre/);
});

test('Incluye las dos barras extremas si ambas quedan exactamente a 0,40 m', () => {
  const { resultado: r } = calcularJuntasPlano({ ...caso, L: 4.4 });
  assert.equal(r.barra.cantidad, 4);
  const [v] = datosPlanoJuntas(r).grupos;
  const barras = v.trazos.filter(t => t.capa === 'C-ROAD-RBAR' && t.puntos[0][0] === t.puntos[1][0]);
  assert.equal(barras.length, 12);
  const inicio = v.trazos[0].puntos[0][0];
  for (const { puntos } of barras) {
    const x = (puntos[0][0] - inicio) * v.factor;
    assert.ok(Math.abs(x - Math.round(x / r.L) * r.L) >= 0.4 - 1e-9);
  }
});

test('La CLI rechaza espesores distintos y errores de ambos motores sin crear entregables', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'juntas-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const archivo = path.join(dir, 'entrada.json');
  for (const [cambio, mensaje] of [
    [{ amarre: { ...caso.amarre, h: 0.20 } }, /espesores/],
    [{ pasadores: { ...caso.pasadores, P: 0 } }, /carga/],
    [{ amarre: { ...caso.amarre, fy: 0 } }, /fy/],
    [{ L: 0.79 }, /longitud/],
  ]) {
    fs.writeFileSync(archivo, JSON.stringify([{ ...caso, ...cambio }]));
    const cli = spawnSync(process.execPath, [require.resolve('../tools/planos_pavimento'), archivo, dir], { encoding: 'utf8' });
    assert.equal(cli.status, 1);
    assert.match(cli.stderr, mensaje);
    assert.deepEqual(fs.readdirSync(dir), ['entrada.json']);
  }
});
