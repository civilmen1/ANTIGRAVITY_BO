const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { calcularArmado } = require('../src/calc/armado');
const { despieceMuro } = require('../src/draw/acerosMuro');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { vacio, fhwa, llevarDiseno, calcularCostos } = require('../src/ui/datosCostos');
const { vistasCostos } = require('../../frava-canal/src/costos/graficasCostos');

function llevar(d, tipo, cambios = {}) {
  const { entrada, resultado, ok } = calcular(tipo, { ...inicial[tipo], ...cambios }, tipo === 'armado' ? calcularArmado : undefined);
  assert.ok(ok);
  return llevarDiseno(d, tipo, entrada, resultado);
}

test('Abre sin resultado, período ni tasa y el ejemplo de la FHWA da cuatro vistas', () => {
  assert.equal(vacio.periodo, undefined);
  assert.equal(vacio.tasa, undefined);
  assert.deepEqual(vacio.precios, {});
  assert.equal(calcular('costos', vacio).resultado, null);
  const caso = calcular('costos', fhwa);
  assert.ok(caso.ok);
  assert.deepEqual(vistasCostos(caso).map(v => v.generar().id), ['flujo', 'componentes', 'tasa', 'total']);
});

test('Los tres diseños aportan cantidades por metro sin precio y sin redondear el acero', () => {
  const d = llevar(llevar(llevar(fhwa, 'armado'), 'gavion'), 'gravedad');
  assert.equal(d.tasa, undefined);
  const [a, g, m] = d.alternativas;
  assert.deepEqual(d.alternativas.map(x => x.origen), ['armado', 'gavion', 'gravedad']);
  assert.ok(d.alternativas.every(x => x.partidas.every(p => p.precio == null && p.espesor == null)));
  assert.deepEqual(a.partidas.map(p => p.unidad), ['m³', 'kg', 'm²']);
  const acero = despieceMuro(inicial.armado, calcularArmado(inicial.armado).resultado);
  assert.equal(a.partidas[1].cantidad, acero.total);
  assert.notEqual(acero.total, Number(acero.filas.at(-1).at(-1)));
  assert.equal(g.condiciones.H, 4);
  assert.equal(g.partidas[0].cantidad, 7.5);
  assert.equal(m.partidas[0].cantidad, 7.4);
  assert.equal(m.partidas[1].cantidad, 4 + Math.hypot(4, 0.3));
});

test('El armado por sí solo no habilita un muro inestable y sin despiece se pide la cantidad', () => {
  const cambios = { B: 2.8, kh: 0, puntera: 0.5 };
  assert.ok(calcularArmado({ ...inicial.armado, ...cambios }).resultado.cumple);
  const [a] = llevar(vacio, 'armado', cambios).alternativas;
  assert.equal(a.cumple, false);
  const [b] = llevar(vacio, 'armado', { H: 7.5, B: 5.2, puntera: 1.2, espesorBase: 0.7, espesorZapata: 0.3 }).alternativas;
  assert.equal(b.partidas[1].cantidad, null);
});

test('Al actualizar se conservan precios, partidas propias, nombre y mantenimiento', () => {
  const d = llevar(vacio, 'armado');
  const [a] = d.alternativas;
  a.partidas[0].precio = '0';
  a.partidas.push({ concepto: 'Drenaje', cantidad: 1, unidad: 'm', precio: 10 });
  a.nombre = 'Tramo A';
  a.mantenimiento = '20';
  const [b] = llevar(d, 'armado', { B: 4 }).alternativas;
  assert.equal(b.nombre, a.nombre);
  assert.equal(b.mantenimiento, a.mantenimiento);
  assert.equal(b.partidas[0].precio, '0');
  assert.notEqual(b.partidas[0].cantidad, a.partidas[0].cantidad);
  assert.deepEqual(b.partidas.at(-1), a.partidas.at(-1));
  assert.equal(llevar({ alternativas: Array.from('ABCDEF', nombre => ({ nombre })) }, 'gavion'), null);
});

test('Condiciones distintas y alcance del cómputo se advierten en pantalla y memoria', () => {
  const d = llevar(llevar(vacio, 'armado'), 'gavion');
  assert.match(calcular('costos', d).avisos.join(' '), /Altura H: 5 m en «Muro armado», 4 m en «Gaviones»/);
  for (const a of d.alternativas) for (const p of a.partidas) p.precio = 0;
  const datos = { ...fhwa, ...d, precios: fhwa.precios };
  const { resultado } = calcularCostos(datos);
  const html = memoriaCostosHtml(datos, resultado);
  assert.match(html, /Las condiciones de diseño no son iguales/);
  assert.match(html, /por metro de muro/);
  assert.match(html, /armado y la estabilidad/);
  assert.doesNotMatch(html, /pavimento|compactación|espesor/i);
  d.alternativas[0].partidas[0].espesor = 1;
  assert.equal(calcularCostos({ ...datos, area: 1 }).ok, false);
});
