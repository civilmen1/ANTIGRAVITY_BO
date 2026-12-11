const assert = require('node:assert/strict');
const test = require('node:test');
const { BASE, EXTRAS, leerTablaPuntos, pegarFilas, tablaCsv, aRed, aSanitario, aPluvial, aPerfil,
  georreferenciarDxfRed } = require('../src/calc/tablaPuntos');
const { calcularRed } = require('../src/calc/red');
const { calcularSanitario } = require('../src/calc/sanitario');
const { calcularPluvial } = require('../src/calc/pluvial');
const { calcularAduccion } = require('../src/calc/aduccion');
const { dxfRed } = require('../src/draw/plantaRed');
const { redEpanetInp } = require('../src/draw/epanet');
const { redSwmmInp } = require('../src/draw/swmm');
const { casos, casosRed, casosColector, casoPluvial, casosAduccionTabla, casoRedTabla,
  casosColectorTabla, casoPluvialTabla, ESTE, NORTE } = require('../tools/casos_agua');

const cerca = (a, b) => assert.ok(Math.abs(a - b) <= 1e-9, `${a} ≈ ${b}`);
const desplazar = (texto) => texto.split('\n').map((linea) => {
  const [id, x, y, ...resto] = linea.split(' ');
  return [id, Number(x) + ESTE, Number(y) + NORTE, ...resto].join(' ');
}).join('\n');
const comparar = (nuevos, anteriores, campos, buscar) => {
  assert.equal(nuevos.length, anteriores.length);
  nuevos.forEach((nuevo, i) => {
    const anterior = buscar ? anteriores.find((candidato) => buscar(nuevo, candidato)) : anteriores[i];
    assert.ok(anterior, nuevo.id);
    for (const campo of campos) cerca(nuevo[campo], anterior[campo]);
  });
};
const extremos = (a, b) => a.a === b.a && a.b === b.b;

test('equivalencia de presiones y caudales en la red cerrada UTM', () => {
  const datos = casosRed.cerrada;
  const anterior = calcularRed({ ...datos, nudos: desplazar(datos.nudos) });
  const nuevo = calcularRed(casoRedTabla);
  assert.ok(anterior.ok, anterior.errores.join('\n'));
  assert.ok(nuevo.ok, nuevo.errores.join('\n'));
  comparar(nuevo.nudos, anterior.nudos, ['x', 'y', 'presion', 'piezo', 'demanda'], (a, b) => a.id === b.id);
  comparar(nuevo.tramos, anterior.tramos, ['Q', 'D'], extremos);
});

for (const [nombre, calcular, entrada, nueva] of [
  ...Object.entries(casosColector).map(([nombre, entrada]) => [nombre, calcularSanitario, entrada, casosColectorTabla[nombre]]),
  ['colector_pluvial', calcularPluvial, casoPluvial, casoPluvialTabla],
]) {
  test(`equivalencia de diámetros, pendientes y cotas en ${nombre}`, () => {
    const anterior = calcular({ ...entrada, camaras: desplazar(entrada.camaras) });
    const nuevo = calcular(nueva);
    assert.ok(anterior.ok, anterior.errores.join('\n'));
    assert.ok(nuevo.ok, nuevo.errores.join('\n'));
    comparar(nuevo.tramos, anterior.tramos, ['D', 'S', 'fondoA', 'fondoB', 'Q'], extremos);
    comparar(nuevo.camaras, anterior.camaras, ['x', 'y', 'terreno', 'fondo'], (a, b) => a.id === b.id);
  });
}

for (const [nombre, entrada] of Object.entries(casos)) {
  test(`equivalencia de piezométrica de aducción en ${nombre}`, () => {
    const anterior = calcularAduccion(entrada);
    const nuevo = calcularAduccion(casosAduccionTabla[nombre]);
    assert.ok(anterior.ok, anterior.errores.join('\n'));
    assert.ok(nuevo.ok, nuevo.errores.join('\n'));
    comparar(nuevo.puntos, anterior.puntos, ['x', 'piezo', 'estatica', 'tubo']);
  });
}

const A = ['A', '0', '0', '100'];
const B = ['B', '0', '10', '99', '', 'A'];
const C = ['C', '10', '10', '98', '', 'B'];
const D = ['D', '10', '0', '99', '', 'A'];

for (const [nombre, filas, fila, mensaje] of [
  ['punto vacío', [A, ['', '0', '10', '99']], 2, /PUNTO vacío/],
  ['punto repetido', [A, ['A', '0', '10', '99']], 2, /PUNTO repetido/],
  ['Norte inválido', [['A', 'x', '0', '100']], 1, /NORTE debe/],
  ['Este inválido', [['A', '0', '1.234,5', '100']], 1, /ESTE debe/],
  ['Z vacía', [['A', '0', '0', '']], 1, /Z debe/],
  ['anterior inexistente', [B], 1, /No existe el punto anterior A/],
  ['autorreferencia', [A, [...B.slice(0, 5), 'B']], 2, /a sí mismo/],
  ['anterior repetido', [A, [...B, 'A']], 2, /Anterior repetido/],
  ['longitud horizontal cero', [A, ['B', '0', '0', '99', '', 'A']], 2, /longitud horizontal 0/],
  ['par inverso duplicado', [[...A, '', 'B'], B], 2, /Tramo duplicado/],
]) {
  test(`valida ${nombre} con número de fila`, () => {
    const { errores } = leerTablaPuntos(filas);
    assert.equal(errores.length, 1);
    assert.match(errores[0], new RegExp(`^Fila ${fila}: .*?${mensaje.source}`));
  });
}

test('pegado por tabulación, punto y coma o coma con encabezado opcional', () => {
  for (const separador of ['\t', ';', ',']) {
    for (const encabezado of [false, true]) {
      const este = separador === ',' ? '590 001.25' : '590 001,25';
      const secciones = [['A', '8 175 000', este, '100', 'Captación']];
      if (encabezado) secciones.unshift(BASE);
      const t = leerTablaPuntos(secciones.map((fila) => fila.join(separador)).join('\r\n'));
      assert.deepEqual(t.errores, []);
      assert.equal(t.puntos[0].x, 590001.25);
      assert.equal(t.puntos[0].y, 8175000);
    }
  }
  assert.match(leerTablaPuntos('PUNTO;NORTE;ESTE;Z\n\nA;0;x;100').errores[0], /^Fila 3:/);
  const fila = ['A', '8175000.50', '590000.25', '100', 'Captación; "norte"'];
  const csv = tablaCsv([fila], []);
  assert.match(csv, /8175000,50;590000,25/);
  assert.equal(pegarFilas(csv)[0][4], fila[4]);
  const descripcion = 'Calle 1; cruce\nAcceso norte';
  assert.equal(pegarFilas(tablaCsv([[...fila.slice(0, 4), descripcion]], []))[0][4], descripcion);
  assert.equal(leerTablaPuntos('A,8175000,"590000,25",100,"Cruce; norte"').puntos[0].x, 590000.25);
});

test('red mallada con referencias hacia filas posteriores y dos anteriores', () => {
  const tabla = leerTablaPuntos([[...C, 'D'], B, ['A', '0', '0', '120', 'Reservorio'], D].map((fila) =>
    [...fila, ...Array(9 - fila.length).fill(''), '1']), { extras: EXTRAS.red });
  assert.deepEqual(tabla.errores, []);
  assert.equal(tabla.tramos.length, 4);
  assert.equal(tabla.tramos.find(({ id }) => id === 'B-C').Lincl, Math.hypot(10, 1));
  const r = calcularRed({ ...aRed(tabla), Pf: 2500 });
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.cierres.length, 1);
});

test('sanitario y pluvial rechazan bifurcaciones', () => {
  for (const adaptar of [aSanitario, aPluvial]) {
    assert.deepEqual(adaptar(leerTablaPuntos([A, B, D])).errores, [
      'El punto A descarga en dos puntos (B, D); el alcantarillado no admite bifurcaciones',
    ]);
  }
});

test('extras de colectores se asignan al origen del tramo y se avisa para el punto final', () => {
  const sanitario = aSanitario(leerTablaPuntos([
    [...A, '', '', '', '', '', '1,5', 'p', '150'],
    [...B, '', '', '', '2', 'V', '200'],
  ], { extras: EXTRAS.sanitario }));
  assert.deepEqual(sanitario.errores, []);
  assert.deepEqual(sanitario.diametrosPorTramo, { 'A-B': 150 });
  assert.equal(sanitario.tramos[0].via, 'P');
  assert.equal(sanitario.camaras[1].descarga, 2);
  assert.match(sanitario.avisos[0], /punto B/);
  const pluvial = aPluvial(leerTablaPuntos([
    [...A, '', '', '', '', '', '0,3', '0,6', '1,5', 'V', '200'],
    [...B, '', '', '', '2'],
  ], { extras: EXTRAS.pluvial }));
  assert.deepEqual(pluvial.errores, []);
  assert.deepEqual(pluvial.diametrosPorTramo, { 'A-B': 200 });
  assert.equal(pluvial.tramos[0].area_ha, 0.3);
  assert.equal(pluvial.tramos[0].C, 0.6);
  assert.equal(pluvial.tramos[0].Qsanitario, 1.5);
  assert.match(pluvial.avisos[0], /punto B/);
});

test('reservorio identificado por la descripción', () => {
  for (const descripcion of ['Reservorio', 'TANQUE 1', 'R', 'Réservorio elevado']) {
    const red = aRed(leerTablaPuntos([[...A, descripcion], B]));
    assert.deepEqual(red.errores, []);
    assert.equal(red.nudos[0].reservorio, true);
    assert.equal(red.nudos[0].cota, 100);
  }
  assert.match(aRed(leerTablaPuntos([A, B])).errores[0], /al menos un reservorio/);
});

test('aducción ordena la línea, acumula distancias horizontales y conserva rótulos', () => {
  const perfil = aPerfil(leerTablaPuntos([C, B, [...A, 'Captación']]));
  assert.deepEqual(perfil.errores, []);
  assert.deepEqual([...perfil], [[0, 100], [10, 99], [20, 98]]);
  assert.deepEqual(perfil.rotulos, [{ progresiva: 0, texto: 'Captación' }]);
  assert.deepEqual(aPerfil(leerTablaPuntos([A, B, [...C, 'A']])).errores, ['La aducción debe ser una sola línea']);
});

test('DXF, EPANET y SWMM conservan Este y Norte UTM con decimales', () => {
  const r = calcularRed(casoRedTabla);
  const dxf = georreferenciarDxfRed(dxfRed(r), r.nudos);
  assert.match(dxf, / 10\n589900\.25\n 20\n8175000\.56\n 10\n590000\.25\n 20\n8175000\.56\n/);
  assert.match(redEpanetInp(r), /\[COORDINATES\]\nR 589900\.25 8175000\.56\nA 590000\.25 8175000\.56/);
  const sanitario = calcularSanitario(casosColectorTabla.colector_largo);
  assert.match(redSwmmInp(sanitario), /\[COORDINATES\][\s\S]*\nC1 590000\.25 8175000\.56\n/);
});
