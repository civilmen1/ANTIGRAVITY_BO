const { test } = require('node:test');
const assert = require('node:assert/strict');
const { leerXlsx } = require('../src/calc/xlsx');
const { exportarAgua, modeloPlant3d } = require('../src/draw/exportaciones');
const { escribirPcf, dxfPid } = require('../src/draw/plant3d');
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
      centro: atributos.match(/^    CENTRE-POINT (.*)$/m)?.[1].split(' ').map(Number),
      puertos: [...atributos.matchAll(/^    (?:END-POINT|BRANCH1-POINT) (.*)$/gm)]
        .map(([, valor]) => valor.split(' ').map(Number)),
    }));
}

const distancia = (a, b) => Math.hypot(...a.slice(0, 3).map((v, i) => v - b[i]));

for (const tipo of ['aduccion', 'red']) {
  test(`PCF de ${tipo} conserva el DN y el eje con origen local`, () => {
    const pcf = exportar(tipo, 'pcf');
    assert.deepEqual(pcf.split('\n').slice(0, 6), cabecera);
    assert.match(pcf, /PIPELINE-REFERENCE AP-\d+-PVC-\d+/);
    const piezas = componentes(pcf);
    const tubos = piezas.filter((p) => p.tipo === 'PIPE');
    assert.ok(tubos.length >= modelo.tubos[tipo].length);
    for (const t of modelo.tubos[tipo]) {
      assert.ok(tubos.some((p) => p.puertos.every((extremo) => extremo[3] === t.D * 1000)));
    }

    const extremos = piezas.flatMap((p) => p.centro ? [...p.puertos, p.centro] : p.puertos);
    const coordenadas = extremos.map(([e, n, z]) =>
      [e / 1000 + modelo.origen[0], n / 1000 + modelo.origen[1], z / 1000]);
    for (const [id, punto] of Object.entries(modelo.puntos[tipo])) {
      assert.ok(coordenadas.some((p) => Math.hypot(...p.map((v, i) => v - punto[i])) < 0.001),
        `Falta el END-POINT o CENTRE-POINT del nudo ${id}`);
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
    const ramas = modelo.valvulas.filter((v) => v.linea.tipo === tipo && v.tipo !== 'Compuerta');
    const salidas = ramas.map((v) => {
      const pieza = piezas.find((p) => p.tipo === 'VALVE' && p.atributos.includes(`TAG ${v.tag}\n`));
      assert.ok(pieza, v.tag);
      const [x, y, z] = pieza.puertos[1];
      assert.equal(x, pieza.puertos[0][0]);
      assert.equal(y, pieza.puertos[0][1]);
      assert.equal(Math.sign(z - pieza.puertos[0][2]), v.tipo === 'Aire' ? 1 : -1);
      return clave(pieza.puertos[1]);
    });
    assert.deepEqual(new Set(libres), new Set([...libresDelEje, ...salidas]));
    if (tipo === 'aduccion') assert.equal(libres.length, 2 + ramas.length);

    const codos = piezas.filter((p) => p.tipo === 'ELBOW');
    assert.ok(codos.length > 0);
    for (const codo of codos) assert.equal(codo.puertos.length, 2);
    const centros = piezas.flatMap((p) => p.centro ? [p.centro] : []);
    for (const pieza of piezas) {
      if (pieza.centro) {
        assert.ok(pieza.puertos.every((p) => distancia(p, pieza.centro) >= 1), pieza.atributos);
      } else {
        assert.ok(distancia(...pieza.puertos) >= 1, pieza.atributos);
      }
      if (pieza.tipo === 'PIPE') {
        assert.ok(pieza.puertos.every((p) => centros.every((c) => distancia(p, c) >= 1)));
      }
    }
    assert.ok(!piezas.some((p) => p.tipo === 'FLANGE'));
    const longitudEje = piezas.reduce((s, p) => {
      const ramal = ramas.some((v) => p.atributos.includes(`TAG ${v.tag}\n`));
      const teeVertical = p.tipo === 'TEE' && piezas.some((valvula) => valvula.tipo === 'VALVE'
        && distancia(valvula.puertos[0], p.puertos[2]) === 0);
      if (ramal) return s;
      if (!p.centro) return s + distancia(...p.puertos);
      const puertosEje = teeVertical ? p.puertos.slice(0, 2) : p.puertos;
      return puertosEje.reduce((total, puerto) => total + distancia(puerto, p.centro), s);
    }, 0);
    const longitudApp = modelo.tubos[tipo].reduce((s, t) => s + 1000 * distancia(t.inicio, t.fin), 0);
    assert.ok(Math.abs(longitudEje - longitudApp) <= piezas.length,
      `Longitud del eje PCF ${longitudEje}, longitud de la app ${longitudApp}`);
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

test('PCF recorta 165 mm por puerto en un codo de 90° y DN 110', () => {
  const linea = { tipo: 'aduccion', tag: 'AP-110-PVC-001', spec: 'PVC' };
  const tubo = (a, b, inicio, fin) => ({ a, b, inicio, fin, D: 0.11, linea });
  const aduccion = [tubo('A', 'B', [0, 0, 0], [1, 0, 0]), tubo('B', 'C', [1, 0, 0], [1, 1, 0])];
  const piezas = componentes(escribirPcf({ origen: [0, 0], tubos: { aduccion }, valvulas: [] }, 'aduccion'));
  const codo = piezas.find((p) => p.tipo === 'ELBOW');
  assert.match(codo.atributos, /^    ANGLE 9000$/m);
  assert.deepEqual(codo.centro, [1000, 0, 0]);
  for (const p of codo.puertos) assert.ok(Math.abs(distancia(p, codo.centro) - 165) <= 0.5);
  const tubos = piezas.filter((p) => p.tipo === 'PIPE');
  assert.deepEqual(tubos[0].puertos[1], codo.puertos[0]);
  assert.deepEqual(tubos[1].puertos[0], codo.puertos[1]);

  const aire = { tag: 'VA-01', tipo: 'Aire', nodo: 'B', D: 0.05, linea };
  const corto = [aduccion[0], tubo('B', 'C', [1, 0, 0], [1, 0.06, 0])];
  const conRamal = (tubos) =>
    componentes(escribirPcf({ origen: [0, 0], tubos: { aduccion: tubos }, valvulas: [aire] }, 'aduccion'));
  const largas = conRamal([aduccion[0], tubo('B', 'C', [1, 0, 0], [1, 10, 0])]);
  const desviado = largas.find((p) => p.tipo === 'ELBOW');
  const tee = largas.find((p) => p.tipo === 'TEE');
  assert.ok(distancia(desviado.centro, tee.centro) >= 110);
  assert.deepEqual(tee.puertos[1].slice(1, 3), [0, 0]);
  assert.deepEqual(tee.puertos[2].slice(0, 3), [1000, 0, 110]);
  assert.ok(largas.some((p) => p.tipo === 'PIPE' && p.puertos[0].join() === tee.puertos[1].join()
    && p.puertos[1].join() === desviado.puertos[0].join()));
  const cortas = conRamal(corto);
  assert.ok(cortas.some((p) => p.tipo === 'TEE'));
  assert.ok(!cortas.some((p) => p.tipo === 'ELBOW'));
});

function polilineasPid(dxf) {
  return [...dxf.matchAll(/^  0\nLWPOLYLINE\n([\s\S]*?)(?=^  0\n)/gm)].flatMap(([, registro]) => {
    const capa = registro.match(/^  8\n(PID-.*)$/m)?.[1];
    if (!capa) return [];
    const puntos = [...registro.matchAll(/^ 10\n([^\n]+)\n 20\n([^\n]+)$/gm)]
      .map(([, x, y]) => [+x, +y]);
    return [{ capa, puntos }];
  });
}

test('P&ID separa los símbolos entre sí y lleva las líneas hasta sus bordes', () => {
  const polilineas = polilineasPid(exportar('aduccion', 'pid'));
  const simbolos = polilineas.filter(({ capa }) => capa === 'PID-EQUIPO' || capa === 'PID-VALVULA')
    .map(({ puntos }) => {
      const xs = puntos.map(([x]) => x), ys = puntos.map(([, y]) => y);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    });
  const lineas = polilineas.filter(({ capa }) => capa === 'PID-LINEA');
  assert.ok(simbolos.length && lineas.length);
  simbolos.forEach(([x1, y1, x2, y2], i) => {
    for (const [a, b, c, d] of simbolos.slice(i + 1)) {
      assert.ok(x1 >= c - 0.05 || a >= x2 - 0.05 || y1 >= d - 0.05 || b >= y2 - 0.05);
    }
    for (const { puntos } of lineas) {
      for (let j = 1; j < puntos.length; j++) {
        const [a, b] = puntos[j - 1], [c, d] = puntos[j];
        for (let k = 1; k < 40; k++) {
          const x = a + (c - a) * k / 40, y = b + (d - b) * k / 40;
          assert.ok(x <= x1 + 0.3 || x >= x2 - 0.3 || y <= y1 + 0.3 || y >= y2 - 0.3);
        }
      }
    }
  });
});

test('P&ID omite el título hidráulico si no hay líneas calculadas', () => {
  assert.doesNotMatch(dxfPid({ lineas: [], equipos: [], valvulas: [] }), /CUADRO DE DATOS HIDRÁULICOS/);
});
