const { test } = require('node:test');
const assert = require('node:assert/strict');
const { leerXlsx } = require('../src/calc/xlsx');
const { exportarAgua, modeloPlant3d } = require('../src/draw/exportaciones');
const { calcularCasos, casosPlant3d } = require('../tools/exportaciones_agua');

const sistema = casosPlant3d(calcularCasos());
const modelo = modeloPlant3d(sistema);
const exportar = (tipo, formato, casos = sistema) =>
  exportarAgua(tipo, formato, casos[tipo].r, casos[tipo].tabla, {}, casos);
const cabecera = [
  'ISOGEN-FILES ISOGEN.FLS', 'UNITS-BORE MM', 'UNITS-CO-ORDS MM', 'UNITS-WEIGHT KGS',
  'UNITS-BOLT-DIA MM', 'UNITS-BOLT-LENGTH MM',
];

function componentes(pcf) {
  return [...pcf.matchAll(/^(PIPE|ELBOW|TEE|VALVE)\n((?:    .*\n)+)/gm)]
    .map(([, tipo, atributos]) => ({
      tipo, atributos,
      puertos: [...atributos.matchAll(/^    (?:END-POINT|BRANCH1-POINT) (.*)$/gm)]
        .map(([, valor]) => valor.split(' ').map(Number)),
    }));
}

for (const tipo of ['aduccion', 'red']) {
  test(`PCF de ${tipo} conserva el DN y el eje con origen local`, () => {
    const pcf = exportar(tipo, 'pcf');
    assert.deepEqual(pcf.split('\n').slice(0, 6), cabecera);
    assert.match(pcf, /PIPELINE-REFERENCE AP-\d+-PVC-\d+/);
    const piezas = componentes(pcf);
    const tubos = piezas.filter((p) => p.tipo === 'PIPE');
    assert.equal(tubos.length, modelo.tubos[tipo].length);
    assert.deepEqual(tubos.map((t) => t.puertos[0][3]), modelo.tubos[tipo].map((t) => t.D * 1000));

    // Un vértice con accesorio queda en CENTRE-POINT y los extremos verdaderos en END-POINT.
    const coordenadas = [...pcf.matchAll(/^    (?:END-POINT|CENTRE-POINT) (\S+) (\S+) (\S+)/gm)]
      .map(([, e, n, z]) => [Number(e) / 1000 + modelo.origen[0],
        Number(n) / 1000 + modelo.origen[1], Number(z) / 1000]);
    for (const punto of Object.values(modelo.puntos[tipo])) {
      assert.ok(coordenadas.some((p) => Math.hypot(...p.map((v, i) => v - punto[i])) < 0.001));
    }
    const puertos = piezas.flatMap((p) => p.puertos.map(([x, y, z]) => [x, y, z].join()));
    const libres = puertos.filter((p, i) => puertos.indexOf(p) === i && puertos.lastIndexOf(p) === i);
    const terminaciones = piezas.filter((p) => /END-POSITION-(VENT|DRAIN)/.test(p.atributos)).length;
    assert.equal(libres.length, (tipo === 'aduccion' ? 2 : 1) + terminaciones);
    assert.ok(piezas.some((p) => p.tipo === 'TEE'));
    if (tipo === 'aduccion') {
      assert.equal(piezas.filter((p) => p.tipo === 'VALVE').length,
        sistema.aduccion.r.valvulasAire.length + sistema.aduccion.r.purgas.length);
    }
  });
}

test('DXF y listas comparten los Tags de los resultados disponibles', () => {
  const libro = exportar('aduccion', 'listas-pid');
  const dxf = exportar('aduccion', 'pid');
  const tags = ['Lines', 'Equipment', 'Valves'].flatMap((nombre) =>
    leerXlsx(libro, nombre).filas.slice(1).map(([tag]) => tag));
  assert.equal(tags.length, new Set(tags).size);
  tags.forEach((tag) => assert.ok(dxf.includes('\n' + tag + '\n'), tag));
  const prefijo = (inicio) => tags.filter((t) => t.startsWith(inicio)).length;
  assert.equal(prefijo('VA-'), sistema.aduccion.r.valvulasAire.length);
  assert.equal(prefijo('VP-'), sistema.aduccion.r.purgas.length);
  assert.equal(prefijo('CRP-'), sistema.aduccion.r.camaras.length);
  const parcial = exportar('aduccion', 'listas-pid', { aduccion: sistema.aduccion });
  assert.equal(leerXlsx(parcial, 'Equipment').filas.slice(1).some(([tag]) => tag === 'TK-01' || tag === 'CAP-01'), false);
});
