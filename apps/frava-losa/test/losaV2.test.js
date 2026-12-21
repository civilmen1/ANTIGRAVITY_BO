const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularUnaDireccion } = require('../src/calc/unaDireccion');
const { calcularNervada } = require('../src/calc/nervada');

const maciza = { h: 180, ln: 3.6, tramo: 'simple', cargaMuerta: 1.5, cargaViva: 2 };
const nervada = { ...maciza, h: 250, ln: 4, hf: 50, bw: 100, s: 600, diametro: 12,
  aligeramiento: 'permanente', pesoAligeramiento: 0.6 };

test('Maciza simple de un metro con espesor justo y separaciones en múltiplos de 10 mm', () => {
  const { resultado: r } = calcularUnaDireccion(maciza);
  assert.equal(r.cumple, true);
  assert.equal(r.hMinimo, 180);
  assert.equal(r.AsMin, 324);
  assert.equal(r.franjas.positivo.s, 240);
  assert.deepEqual(r.temperatura, { As: 324, s: 240 });
  assert.equal(r.franjas.negativoInterior, null);
  const delgada = calcularUnaDireccion({ ...maciza, h: 179 });
  assert.equal(delgada.resultado.cumpleFlexion, true);
  assert.equal(delgada.resultado.cumple, false);
  assert.match(delgada.avisos.join(' '), /flechas/);
});

test('Extremo de dos vanos cambia el negativo interior al superar los 3 m', () => {
  for (const ln of [3, 3.001]) {
    const { resultado: r, notas } = calcularUnaDireccion({ ...maciza, tramo: 'extremo', ln, vanos: 2 });
    const base = r.qu * ln ** 2;
    assert.equal(r.franjas.negativoInterior.M, base / (ln === 3 ? 12 : 9));
    assert.equal(r.franjas.negativoExterior.M, base / 24);
    assert.match(notas.join(' '), /20 %.*uniformemente.*prismáticos/);
  }
});

test('El límite de carga viva incluye el peso propio y sólo rige en tramos continuos', () => {
  const datos = { ...nervada, tramo: 'interior', cargaViva: 3 * (2.6 + 1.5) };
  assert.equal(calcularNervada(datos).ok, true);
  const exceso = { ...datos, cargaViva: datos.cargaViva + 0.01 };
  assert.match(calcularNervada(exceso).errores[0], /tres veces/);
  assert.equal(calcularNervada({ ...exceso, tramo: 'simple' }).ok, true);
  assert.equal(calcularUnaDireccion({ ...maciza, tramo: 'interior', vanos: 2 }).ok, false);
});

test('Voladizo con momento superior y sin momento positivo en las dos losas', () => {
  for (const [calcular, datos] of [[calcularUnaDireccion, maciza], [calcularNervada, nervada]]) {
    const { resultado: r } = calcular({ ...datos, tramo: 'voladizo', ln: 1.5 });
    const armado = r.franjas || r.nervio;
    assert.equal(armado.positivo, null);
    assert.equal(armado.negativoExterior, null);
    assert.equal(armado.negativoInterior.M, (r.wu ?? r.qu) * 1.5 ** 2 / 2);
    assert.ok(armado.negativoInterior.As > 0);
  }
});

test('La geometría de la nervada distingue los aligeramientos y controla el resultado', () => {
  const datos = { ...nervada, hf: 40, ln: 2.5 };
  const { resultado: r } = calcularNervada(datos);
  assert.equal(r.riostras, 0);
  assert.equal(r.cumple, true);
  const removible = calcularNervada({ ...datos, aligeramiento: 'removible' });
  assert.equal(removible.resultado.geometria.cumpleLoseta, false);
  assert.equal(removible.resultado.cumple, false);
  assert.match(removible.avisos.join(' '), /losa y vigas/);
  assert.match(removible.notas.join(' '), /barra inferior continua/);
  assert.equal(calcularNervada({ ...datos, s: datos.bw }).ok, false);
});

test('Sección T con compresión en el alma y límite de cabida en una capa', () => {
  const datos = { ...nervada, h: 350, hf: 40, bw: 200, s: 300, diametro: 20, ln: 5,
    cargaMuerta: 0, pesoAligeramiento: 0, cargaViva: 40 };
  const { resultado: r } = calcularNervada(datos);
  assert.equal(r.nMax, 4);
  const f = r.nervio.positivo;
  assert.equal(f.barras, 2);
  assert.ok(Math.abs(f.AsReq - 594.9045) < 0.001);
  assert.ok(Math.abs(f.phiMn - 70.0456) < 0.001);
  const sobrecarga = calcularNervada({ ...datos, cargaViva: 90 }).resultado;
  assert.equal(sobrecarga.nervio.positivo.barras, null);
  assert.equal(sobrecarga.cumpleFlexion, false);
});
