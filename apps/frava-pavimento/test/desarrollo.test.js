const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');
const { calcular } = require('../src/ui/datos');
const { casos: ejemplos, memorias } = require('../tools/memorias_pavimento');

// Estos dos módulos ejecutan main() incluso al importarlos. Se conserva
// el módulo y se exige que termine bien su autoprueba de referencia.
function casosConMain(archivo) {
  return JSON.parse(
    execFileSync(
      'python3',
      [
        '-B',
        '-c',
        `
import contextlib, importlib.util, io, json, sys
sys.argv.append('--solo-referencia')
spec = importlib.util.spec_from_file_location('referencia','tools/validar_${archivo}.py')
m = importlib.util.module_from_spec(spec)
with contextlib.redirect_stdout(io.StringIO()):
    try:
        spec.loader.exec_module(m)
    except SystemExit as e:
        if e.code: raise
print(json.dumps(m.casos()))`,
      ],
      { cwd: __dirname + '/..', encoding: 'utf8' }
    )
  );
}

function verificar(id, tipo, d) {
  test(id, () => {
    if (tipo === 'drenaje') {
      const s = calcular(tipo, d);
      if (id.includes('mal-')) return assert.ok(!s.ok && s.errores.length);
      assert.ok(s.ok && s.resultado.T50 > 0 && s.resultado.calidad);
      return;
    }
    if (tipo === 'lef') {
      const { eje, cargaT, ...datos } = d;
      d = { ...datos, anios: 1, vehiculos: [{ nombre: 'Patrón', tmda: 1, ejes: [{ tipo: eje, cargaT }] }] };
      tipo = 'transito';
    }
    const { ok, entrada, resultado, errores } = calcular(tipo, d);
    if (!ok) return assert.ok(errores.length);
    const html = memorias[tipo](entrada, resultado);
    const web = 'pavimento-' + tipo + (['flexible', 'rigido'].includes(tipo) ? '-1' : '-0');
    const pasos = revisar(resultado.h === null ? 'sin-espesor' : web, html, { sinControles: tipo === 'transito' });
    assert.deepEqual(circulares(pasos), []);
    if (tipo === 'flexible') assert.doesNotMatch(html, /128\.525170728/);
    if (tipo === 'flexible' || tipo === 'rigido') {
      if (Number.isInteger(entrada.W18)) assert.ok(html.includes('<td>' + entrada.W18 + '</td>'));
      const comprobaciones = pasos.filter(([,formula]) => formula.startsWith('log W18 = '));
      assert.equal(comprobaciones.length, tipo === 'flexible' ? (resultado.SN1 == null ? 2 : 3) : 1);
    }
    if (tipo === 'pca' && resultado.filas) {
      assert.equal(pasos.filter(([concepto]) => concepto.includes('T11 =')).length, entrada.subbase ? 3 : 2);
    }
  });
}

for (const [id, d] of Object.entries(ejemplos)) verificar(id, id.split('-')[0], d);
for (const archivo of ['pavimento', 'pavimento_v2', 'pca', 'piso', 'planos_pavimento', 'planos_pavimento_v2']) {
  const lista = ['pca', 'piso'].includes(archivo) ? casosConMain(archivo) : casos('pavimento', archivo);
  for (const c of lista) {
    if (c.datos) verificar(archivo + ' · ' + c.id, c.tipo, c.datos);
    for (const k of ['amarre', 'pasadores']) if (c[k]) verificar(k + ' · ' + c.id, k, c[k]);
  }
}

test('Piso · Eh y B en miles de millones de N·mm', () => {
  const [, datos] = Object.entries(ejemplos).find(([id]) => id.startsWith('piso-'));
  const { entrada, resultado } = calcular('piso', datos);
  const pasos = revisar('pavimento-piso-0', memorias.piso(entrada, resultado));
  const rigideces = pasos.filter(([, formula]) => /^(Eh|B) = /.test(formula));
  assert.deepEqual(rigideces.map(p => p[4]), ['10⁹ N·mm', '10⁹ N·mm']);
});
