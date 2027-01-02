const test = require('node:test');
const assert = require('node:assert/strict');
const { inicialV2, calcular } = require('../src/ui/datos');
const { armadoSismico } = require('../src/draw/armadoSismico');
const { acerosVigaCsv } = require('../src/draw/acerosViga');
const { planoVigaDxf, planoVigaHtml } = require('../src/draw/planosViga');
const { sismica } = require('../src/draw/memoriaSismica');
const { vistasViga } = require('../src/draw/vistasViga');

const caso = cambios => calcular('sismica', { ...inicialV2.sismica, ...cambios });

test('El equilibrio de las seis secciones incluye el acero opuesto y sus límites', () => {
  for (const datos of [{}, { diametroInf: 12, diametroSup: 25, nSupApoyo: 6, fy: 280 }]) {
    const { resultado: r } = caso(datos);
    for (const q of Object.values(r.bloques)) {
      assert.ok(Math.abs(q.A * q.c + q.Asc * q.fs - q.T) < 1e-6);
      assert.ok(q.fs >= -q.ft && q.fs <= r.superior.fy);
    }
  }
});

test('DES conserva Vc al gobernar un cortante de análisis elevado y distingue el factor superior', () => {
  const des = { disipacion: 'especial' };
  assert.equal(caso(des).resultado.sinVc, false); // 61.52 kN < 64.51 kN
  assert.equal(caso({ ...des, wu: 15 }).resultado.sinVc, true); // 61.52 kN ≥ 51.01 kN
  assert.equal(caso({ ...des, VuAnalisis: 300 }).resultado.sinVc, false);
  const { empalme } = caso({ ...des, h: 370 }).resultado;
  assert.equal(empalme.superior, empalme.inferior);
  assert.ok(caso({ ...des, h: 371 }).resultado.empalme.superior > empalme.inferior);
});

test('El despiece respeta los dos extremos y conserva el total al unirse los confinamientos', () => {
  for (const ln of [2, 2.08, 2.1, 5.4, 6.3]) {
    const { entrada: d, resultado: r } = caso({ ln });
    const a = armadoSismico(d, r);
    assert.equal(a.posiciones.at(0), 50);
    assert.equal(a.posiciones.at(-1), a.luz - 50);
    assert.equal(new Set(a.posiciones).size, r.totalEstribos);
    assert.equal(r.estribosPorExtremo == null, ln <= 2.08);
    for (let i = 1; i < a.posiciones.length; i++) {
      const paso = a.posiciones[i] - a.posiciones[i - 1];
      assert.ok(paso > 0 && paso <= (r.estribosPorExtremo ? r.separacionCentral : r.separacionConfinada) + 1e-8);
    }
    assert.ok(acerosVigaCsv(a).includes('Estribo,10,' + r.totalEstribos + ','));
  }
});

test('Memoria, vistas, lámina, DXF y CSV comparten el armado de dos diámetros', () => {
  const salida = caso({ disipacion: 'especial', diametroInf: 16, nInfCentro: 3, ramas: 3 });
  const { entrada: d, resultado: r } = salida;
  const a = armadoSismico(d, r);
  const csv = acerosVigaCsv(a);
  assert.match(csv, /Superior continua,20,2,6\.20/);
  assert.match(csv, /Superior apoyo,20,2,2\.19/);
  assert.match(csv, /Inferior centro,16,1,2\.70/);
  assert.equal(sismica.verificaciones(d, r).length, r.controles.length + 2); // Cuantía de estribos en extremo y centro.
  const html = planoVigaHtml(a), dxf = planoVigaDxf(a);
  assert.equal((dxf.match(/\nCIRCLE\n/g) || []).length, 10);
  assert.equal((html.match(/<circle /g) || []).length, 10);
  assert.match(html, /longitud de corte por confirmar/);
  for (const texto of [html, dxf, sismica.html(d, r), ...vistasViga('sismica', salida).map(v => v.generar().xml)])
    assert.doesNotMatch(texto, /NaN|Infinity|undefined|null/);
});

test('Entradas vacías y cantidades no enteras no producen planos', () => {
  for (const k of Object.keys(inicialV2.sismica)) assert.equal(caso({ [k]: '' }).ok, false, k);
  for (const k of ['ramas', 'nSupApoyo', 'nInfCentro']) assert.equal(caso({ [k]: 3.5 }).ok, false);
  const { resultado, avisos } = caso({ VuAnalisis: 10000 });
  assert.equal(resultado.cumpleCortante, false);
  assert.equal(resultado.totalEstribos, 0);
  assert.ok(avisos.length);
});

test('Cada rama interior abraza una barra de la cara que más ramas exige en el apoyo', () => {
  for (const [nSupApoyo, nInfApoyo, ramas] of [[5, 4, 4], [5, 2, 3], [4, 5, 3], [6, 3, 4], [4, 4, 4]]) {
    const { entrada: d, resultado: r } = caso({ b: 500, h: 700, nSupApoyo, nInfApoyo, nInfCentro: nInfApoyo, ramas });
    const a = armadoSismico(d, r);
    const signo = r.superior.ramas >= r.inferior.ramas ? 1 : -1;
    const ys = a.barras.filter(t => t.signo === signo && t.inicio < 0).map(t => t.y);
    const interiores = a.aros.slice(1).map(([[y]]) => y);
    assert.equal(interiores.length, ramas - 2);
    assert.equal(new Set(interiores).size, ramas - 2);
    for (const y of interiores) assert.ok(ys.some(u => Math.abs(u - y) < 1e-6));
  }
});
