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
  return [...pcf.matchAll(/^(PIPE|ELBOW|TEE|VALVE|FLANGE)\n((?:    .*\n)+)/gm)]
    .map(([, tipo, atributos]) => ({
      tipo, atributos,
      puertos: [...atributos.matchAll(/^    END-POINT (.*)$/gm)]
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

    const extremos = piezas.flatMap((p) => p.puertos);
    const coordenadas = extremos.map(([e, n, z]) =>
      [e / 1000 + modelo.origen[0], n / 1000 + modelo.origen[1], z / 1000]);
    for (const [id, punto] of Object.entries(modelo.puntos[tipo])) {
      assert.ok(coordenadas.some((p) => Math.hypot(...p.map((v, i) => v - punto[i])) < 0.001),
        `Falta el END-POINT del nudo ${id}`);
    }

    const clave = ([x, y, z]) => [x, y, z].map(Math.round).join();
    const conexiones = new Map();
    for (const pieza of piezas) {
      for (const extremo of pieza.puertos) {
        const k = clave(extremo);
        if (!conexiones.has(k)) conexiones.set(k, new Set());
        conexiones.get(k).add(pieza);
      }
    }
    const libres = [...conexiones].filter(([, uniones]) => uniones.size === 1).map(([k]) => k);
    const grados = new Map();
    for (const { a, b } of modelo.tubos[tipo]) {
      for (const id of [a, b]) grados.set(id, (grados.get(id) ?? 0) + 1);
    }
    const libresDelEje = [...grados].filter(([, grado]) => grado === 1).map(([id]) =>
      clave(modelo.puntos[tipo][id].map((v, i) => (v - (modelo.origen[i] ?? 0)) * 1000)));
    assert.deepEqual(new Set(libres), new Set(libresDelEje));
    if (tipo === 'aduccion') assert.equal(libres.length, 2);

    const codos = piezas.filter((p) => p.tipo === 'ELBOW');
    assert.ok(codos.length > 0);
    for (const codo of codos) {
      const [, centro] = codo.atributos.match(/^    CENTRE-POINT (.*)$/m);
      assert.equal(codo.puertos.length, 2);
      for (const extremo of codo.puertos) {
        assert.deepEqual(extremo.slice(0, 3), centro.split(' ').map(Number));
      }
    }
    const tees = piezas.filter((p) => p.tipo === 'TEE');
    assert.ok(tees.length > 0);
    for (const tee of tees) {
      const [, rama] = tee.atributos.match(/^    BRANCH1-POINT (.*)$/m);
      const puertoRamal = rama.split(' ').map(Number).join();
      assert.ok(piezas.some((p) => ['PIPE', 'VALVE'].includes(p.tipo) &&
        p.puertos.some((extremo) => extremo.join() === puertoRamal)), `Ramal desconectado en ${rama}`);
    }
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
