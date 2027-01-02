const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { armadoZapata } = require('../src/draw/acerosZapata');
const { datosPlanoZapata } = require('../src/draw/planosZapata');
const { mapasZapata } = require('../src/draw/mapasZapata');

const caso = (tipo, cambios = {}) => calcular(tipo, { ...inicial[tipo], ...cambios });
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('Pasadores de compresión, apoyo sobre dos capas y traslapo en columna débil', () => {
  const { pasadores: p } = caso('verificar').resultado;
  cerca(p.disponible, 329);
  cerca(p.ldc, 322.56);
  cerca(p.traslapo, 477.12);
  const c = caso('cabezal', { fcColumna: 17, fy: 500, diametroPasador: 28 });
  const q = c.resultado.pasadores;
  cerca(q.traslapo, (0.13 * 500 - 24) * 28 * 4/3);
  cerca(q.disponible, 900 - 100 - 75 - 40 - 140);
  assert.equal(q.cumple, false);
  assert.equal(c.resultado.cumple, false);
  assert.match(c.avisos.join(' '), /C\.12\.3/);
  for (const tipo of Object.keys(inicial)) {
    for (const diametroPasador of [9, 33]) assert.equal(caso(tipo, { diametroPasador }).ok, false);
  }
});

test('Aplastamiento con columna al ras y tronco limitado por la altura', () => {
  const c = caso('combinada', { a1: .2, fcColumna: 35 }).resultado;
  cerca(c.aplastamiento1.factor, 1);
  cerca(c.aplastamiento2.factor, 2);
  const a = caso('verificar', { B: 4, L: 4, cx: 1.6, cy: 1.6, h: .3 }).resultado;
  cerca(a.aplastamiento.factor, 1.75);
});

test('La envolvente mayorada detecta tracción aunque los momentos de servicio se cancelen', () => {
  const { resultado: r, avisos } = caso('verificar', { B: 2.6, L: 2.6, MxD: -60, MxL: 60 });
  assert.ok(r.traccionUnion && r.cumple);
  assert.equal(r.ex, 0);
  assert.match(avisos.join(' '), /C\.15\.8\.1\.3/);
});

test('Sin espacio vertical falla el gancho aunque la longitud horizontal alcance', () => {
  const { resultado: r } = caso('verificar', { diametro: 25, diametroPasador: 12 });
  assert.ok(r.pasadores.cumple && r.anclajeX.disponible >= r.anclajeX.ldh);
  assert.equal(r.anclajeX.tipo, null);
  assert.equal(r.cumple, false);
  const fila = caso('cabezal', { ny: 1 }).resultado;
  assert.equal(fila.anclajeY.tipo, 'sin acero');
  assert.equal(fila.anclajeX.tipo, 'gancho');
});

test('Combinada con un solo gancho longitudinal y dos por barra transversal', () => {
  const c = caso('combinada', { diametro: 28 });
  const { barras } = armadoZapata(c);
  const extra = (12 + Math.PI * 4.5 / 2 - 5) * .028;
  cerca(barras[0].longitud, 5.85 + extra);
  cerca(barras[2].longitud, 2.25 + 2 * extra);
  cerca(c.resultado.anclajeSuperior1.ld, 1.3 * 420 * 28 / (1.7 * Math.sqrt(21)));
  const [planta, corte, iso] = datosPlanoZapata(c).grupos;
  const trazos = v => v.trazos.filter(t => t.capa === 'S-CONC-RBAR');
  assert.equal(trazos(planta).length, trazos(iso).length);
  const inferior = trazos(corte)[0].puntos;
  cerca((inferior.at(-1)[1] - inferior.at(-2)[1]) * corte.factor, 12 * .028);
  assert.ok(corte.rotulos.some(t => t.valor === 'Traslapo 477.1 mm'));
});

test('El mapa de uso refleja el aplastamiento de una columna pequeña', () => {
  const c = caso('cabezal', { cx: .25, cy: .25, h: 1.2, fcColumna: 17 });
  const [m] = mapasZapata('cabezal', c, 'uso');
  const r = c.resultado;
  assert.equal(r.aplastamiento.cumple, false);
  cerca(m.valores[m.ys.indexOf(m.punto.y)][m.xs.indexOf(m.punto.x)], r.Pu / r.aplastamiento.phiPnbColumna);
});

test('Hormigón simple vaciado contra el suelo descuenta 50 mm del espesor', () => {
  const { momentoSimple } = require('../src/calc/union');
  cerca(momentoSimple(0.199, 25), 0);
  cerca(momentoSimple(0.20, 25), 4.725);
  cerca(momentoSimple(0.50, 25, 2), 85.05);
  const { entrada, resultado } = caso('combinada');
  cerca(resultado.momentoSimple, momentoSimple(entrada.h, entrada.fc, entrada.B));
});
