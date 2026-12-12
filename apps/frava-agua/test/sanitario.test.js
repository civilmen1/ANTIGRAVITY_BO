const assert = require('node:assert/strict');
const test = require('node:test');
const { caudalesSanitarios, calcularSanitario, leerSanitario, ROTULO } = require('../src/calc/sanitario');
const { pendienteMinima } = require('../src/calc/colector');
const { memoriaSanitarioHtml } = require('../src/draw/memoriaSanitario');
const { colectorPrincipal, vistaPlantaSanitario, vistaPerfilSanitario, vistaSeccionSanitario } = require('../src/draw/esquemasSanitario');
const { variablesSanitario } = require('../src/ui/variablesDiseno');
const { OBRAS } = require('../src/ui/menu');
const { optimizarDiseno } = require('../../frava-canal/src/calc/optimizar');

const BASE = { P: 8193, Dot: 122.019 };
const cerca = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

function linea({ pendiente = 0.002, L = 50 } = {}) {
  return { ...BASE,
    camaras: [...'ABCDE'].map((id, i) => `${id} ${L * i} 0 ${100 - pendiente * L * i}`).join('\n'),
    tramos: 'T1 A B\nT2 B C\nT3 C D\nT4 D E',
  };
}

function verificarTramos(r) {
  assert.ok(r.ok, r.errores.join('\n'));
  const camaras = new Map(r.camaras.map((c) => [c.id, c]));
  for (const t of r.tramos) {
    assert.ok(t.yD <= (t.v > t.Vc ? 0.50 : 0.75));
    assert.ok(t.v <= 5 + 1e-9);
    assert.ok(camaras.get(t.a).terreno - t.fondoA - t.D >= t.rec - 1e-9);
    assert.ok(camaras.get(t.b).terreno - t.fondoB - t.D >= t.rec - 1e-9);
  }
}

test('Harmon, recorte y rango poblacional', () => {
  cerca(caudalesSanitarios({ P: 10000, Dot: 100, L: 100 }).M, 2.9546, 0.0001);
  const r = caudalesSanitarios({ P: 500, Dot: 100, L: 100 });
  assert.equal(r.M, 3.8);
  assert.match(r.avisos.join(), /limitó/);
  assert.match(r.avisos.join(), /1\.000/);
});

test('caudales sanitarios y coeficientes alternativos', () => {
  const r = caudalesSanitarios({ ...BASE, C: 0.8, CE: 10, L: 5000 });
  assert.ok(r.ok);
  // QMD = 0,8·8193·122,019/86400 = 9,2564969; M = 1+14/(4+√8,193) = 3,0401199.
  // QMH = 9,2564969·3,0401199 = 28,1408607; Qinf = 5000·0,00005 = 0,25.
  // QCE = 0,1·28,1408607 = 2,8140861; QDT = 28,1408607 + 0,25 + 2,8140861 = 31,2049467.
  cerca(r.QMD, 9.2564969);
  cerca(r.M, 3.0401199);
  cerca(r.QMH, 28.1408607);
  cerca(r.Qinf, 0.25);
  cerca(r.QCE, 2.8140861);
  cerca(r.QDT, 31.2049467);
  cerca(r.q, r.QDT / 5000);
  const datos = { P: 10000, Dot: 100, L: 100 };
  cerca(caudalesSanitarios({ ...datos, metodo: 'babbit' }).M, 5 / 10 ** 0.2);
  cerca(caudalesSanitarios({ ...datos, metodo: 'flores' }).M, 3.5 / 10000 ** 0.1);
  cerca(caudalesSanitarios({ ...datos, metodo: 'popel' }).M, 1.85);
  cerca(caudalesSanitarios({ ...datos, metodo: 'k1k2', k1: 1.3, k2: 1.9 }).M, 2.47);
  cerca(caudalesSanitarios({ ...datos, freatico: 'alto', union: 'hormigonHormigon' }).Qinf, 0.08);
});

test('red al 0,2 %, empalme por clave, recubrimiento y autolimpieza', () => {
  const r = calcularSanitario(linea());
  verificarTramos(r);
  for (const [i, t] of r.tramos.entries()) {
    assert.ok(t.S > 0.002);
    cerca(t.S, t.Smin);
    assert.ok(r.camaras[i + 1].profundidad > r.camaras[i].profundidad);
    if (!i) continue;
    const anterior = r.tramos[i - 1];
    assert.ok(t.D >= anterior.D);
    assert.ok(t.tau >= 1 - 1e-9);
    cerca(anterior.fondoB + anterior.D, t.fondoA + t.D);
  }
});

test('red al 15 %, límite de velocidad y caídas aguas abajo', () => {
  const r = calcularSanitario({ ...linea({ pendiente: 0.15 }), P: 100000 });
  verificarTramos(r);
  const limitados = r.tramos.filter((t) => t.S < 0.15);
  assert.ok(limitados.length);
  for (const t of limitados) {
    cerca(t.v, 5);
    const c = r.camaras.find(({ id }) => id === t.b);
    assert.ok(c.caida > 0);
    assert.match(c.tipoCaida, /codo de 90°/);
  }
});

test('las caídas en el extremo del tramo distinguen los tres tipos', () => {
  const datos = { ...BASE, P: 100000, tramos: 'T A B', diametrosPorTramo: { T: 300 } };
  const calcular = (cotaB) => calcularSanitario({ ...datos, camaras: `A 0 0 100\nB 100 0 ${cotaB}` });
  const { Smax } = calcular(85).tramos[0];
  for (const [h, tipo] of [[0.4, 'Canaleta rápida'], [0.75, 'Caída libre interior'], [0.8, 'Tubería de caída con codo de 90°']]) {
    const r = calcular(100 - 100 * Smax - h);
    verificarTramos(r);
    cerca(r.camaras[1].caida, h);
    assert.equal(r.camaras[1].tipoCaida, tipo);
  }
});

test('tramo inicial de bajo caudal usa la relación 0,10 y τ de referencia de 0,60 Pa', () => {
  const r = calcularSanitario({ P: 1, Dot: 100, camaras: 'A 0 0 1\nB 20 0 1', tramos: 'T A B P' });
  verificarTramos(r);
  const [t] = r.tramos;
  assert.equal(t.D, 0.1);
  assert.equal(t.rec, 0.75);
  assert.ok(t.tablaInicial);
  cerca(t.S, pendienteMinima(t.D, { tau: 0.6, relacion: 0.10 }));
  assert.ok(t.Q < 0.1 * t.Qll);
});

test('lector compartido, reparto con descargas puntuales y camino más largo', () => {
  const camaras = 'A;0;0;100;1,5\nB\t0\t50\t100\nC 50 0 99\nD 100 0 98 2';
  const tramos = 'T3 C D V\nT2;B;C;65;V\nT1;A;C;;P';
  const leidos = leerSanitario(camaras, tramos);
  assert.deepEqual(leidos.errores, []);
  assert.equal(leidos.camaras[0].descarga, 1.5);
  const r = calcularSanitario({ camaras, tramos, QDC: 1, poblacion: { Pf: BASE.P, Df: BASE.Dot } });
  verificarTramos(r);
  assert.deepEqual(colectorPrincipal(r.tramos).map((t) => t.id), ['T2', 'T3']);
  cerca(r.tramos.at(-1).Q + 2, r.caudales.QDT);
  cerca(r.Qsalida, r.caudales.QDT);
  cerca(r.tramos[0].Q, r.caudales.qDistribuido * 50 + 1.5);
});

test('ciclo, múltiples descargas, profundidad y separación de cámaras', () => {
  assert.match(calcularSanitario({ ...linea(), tramos: 'T A B\nU B A' }).errores.join(), /ciclo/);
  assert.match(calcularSanitario({ ...linea(), tramos: 'T A B\nU B C' }).errores.join(), /única/);
  assert.match(calcularSanitario(linea({ pendiente: -0.1 })).avisos.join(), /mayor que 5 m/);
  assert.match(calcularSanitario(linea({ L: 90 })).avisos.join(), /distancia entre cámaras/);
  assert.doesNotMatch(calcularSanitario({ ...linea({ L: 90 }), limpieza: 'mecanica' }).avisos.join(), /distancia entre cámaras/);
  assert.match(calcularSanitario({ ...linea({ L: 151 }), limpieza: 'mecanica' }).avisos.join(), /distancia entre cámaras/);
});

test('entregables, rótulo y variables de optimización', () => {
  const r = calcularSanitario(linea());
  const obra = OBRAS.find((o) => o.id === 'sanitario');
  assert.deepEqual(obra.entregables, ['Memoria', 'Planta', 'Perfil', 'DXF', 'SWMM', '3D']);
  const memoria = memoriaSanitarioHtml(r);
  assert.doesNotMatch(memoria, /preliminar/i);
  assert.match(memoria, /lang="es-BO"/);
  for (const documento of [memoria, vistaPlantaSanitario(r), vistaPerfilSanitario(r), vistaSeccionSanitario(r.tramos[0])]) {
    assert.ok(documento.includes(ROTULO));
  }
  assert.deepEqual(variablesSanitario(r.tramos).map((v) => v.campo), ['C', 'CE', 'diametro0', 'diametro1', 'diametro2', 'diametro3']);
});

test('el optimizador corrige un diámetro impuesto y conserva las entradas de la red', () => {
  const datos = { ...linea(), C: '80', CE: '10', diametro0: '100', diametro1: '', diametro2: '', diametro3: '' };
  const calcular = (d) => calcularSanitario({ ...d, C: Number(d.C), CE: Number(d.CE),
    diametrosPorTramo: { T1: Number(d.diametro0) } });
  assert.equal(calcular(datos).ok, false);
  const r = optimizarDiseno({ datos, calcular, variables: variablesSanitario(Array(4).fill(null)) });
  assert.ok(calcular(r.datos).ok);
  assert.deepEqual(r.cambios.map(({ campo }) => campo), ['diametro0']);
  assert.equal(r.datos.camaras, datos.camaras);
  assert.equal(r.datos.tramos, datos.tramos);
  assert.equal(r.datos.P, datos.P);
});

test('el reparto por longitud conserva los caudales y diámetros de referencia', () => {
  const r = calcularSanitario(linea());
  verificarTramos(r);
  assert.equal(r.modo, 'longitud');
  assert.deepEqual(r.tramos.map(({ Q, D }) => [Q, D]), [
    [7.741236684081711, 0.2], [15.482473368163422, 0.2],
    [23.22371005224513, 0.25], [30.964946736326844, 0.3],
  ]);
  assert.ok(r.tramos.every((t) => t.Apropia === null && t.Aacum === null && t.Qmax === t.Q));
});

test('reparto por área en confluencia con infiltración y descargas concentradas', () => {
  const datos = { ...BASE, QDC: 2, camaras: 'A 0 0 100 1\nB 50 40 100\nC 50 0 99\nD 110 0 98',
    tramos: 'T1 A C\nT2 B C\nT3 C D' };
  const red = leerSanitario(datos.camaras, datos.tramos);
  const longitud = calcularSanitario(datos);
  verificarTramos(longitud);
  const calcularArea = (areas) => calcularSanitario({ ...datos, ...red,
    tramos: red.tramos.map((t, i) => ({ ...t, area_ha: areas[i] })) });
  const proporcional = calcularArea(longitud.tramos.map((t) => t.L * 0.001));
  verificarTramos(proporcional);
  assert.equal(proporcional.modo, 'area');
  for (const [i, tramo] of proporcional.tramos.entries()) {
    assert.ok(Math.abs(tramo.Q - longitud.tramos[i].Q) < 1e-9);
  }
  const desigual = calcularArea([0.2, 0.4, 0.8]);
  verificarTramos(desigual);
  const salida = desigual.tramos.at(-1);
  cerca(desigual.tramos.reduce((s, t) => s + t.Qdom, 0), desigual.caudales.QMH, 1e-9);
  cerca(salida.Qmax, desigual.caudales.QDT, 1e-9);
  cerca(salida.Aacum, 1.4);
  assert.equal(salida.Qmax, salida.Q);
  assert.match(calcularArea([0.2, undefined, 0]).errores.join(), /Faltan: T2, T3/);
  assert.match(calcularArea([-1, 0.4, 0.8]).errores.join(), /T1: ÁREA \(ha\) inválida/);
  assert.match(calcularArea([0.2, 'x', 0.8]).errores.join(), /T2: ÁREA \(ha\) inválida/);
});
