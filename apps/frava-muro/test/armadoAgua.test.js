const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularArmado } = require('../src/calc/armado');
const { inicial, completar } = require('../src/ui/datos');
const { disenoMuro } = require('../src/ui/datosCostos');
const { calcular, casosArmado } = require('../tools/memorias_muro');
const { acerosMuro, despieceMuro } = require('../src/draw/acerosMuro');
const { planoMuroDxf, planoMuroHtml } = require('../src/draw/planosMuro');

const base = inicial.armado, agua = casosArmado['armado-agua'], diente = casosArmado['armado-dentellon'];
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('Armado drenado conserva entradas, resultados, planilla y plano sin las opciones', () => {
  const a = calcular('armado', base);
  const b = calcular('armado', { ...base, nivelAgua: 0, gammaSat: 21, dentellonProfundidad: 0,
    dentellonAncho: 0, diametroDentellon: 20, fisuracionZapata: false });
  assert.deepEqual(a, b);
  assert.deepEqual(despieceMuro(a.entrada, a.resultado), despieceMuro(b.entrada, b.resultado));
  assert.equal(planoMuroHtml('armado', a), planoMuroHtml('armado', b));
});

test('Agua · equilibrio de la zapata y subpresión incluso fuera del contacto', () => {
  const { resultado: r } = calcularArmado(agua);
  assert.deepEqual(r.combinaciones.slice(0, 6), calcularArmado(base).resultado.combinaciones);
  const c = r.combinaciones.at(-1), B = 3.8, t = 2.55;
  const suelo = t * (18 * 3 + 20 * 1.5), peso = 24 * (B * .5 + .35 * 4.5);
  const U = 1.6 * 9.81 * B;
  cerca(c.Nu, .9 * (peso + suelo) - U);
  const L = 3 * (B / 2 - c.eu);
  assert.ok(L < B && L > 1.25);
  cerca(c.quPuntera * L / 2, c.Nu);
  cerca(c.Nu * L / 3, c.Mr - c.Mv);
  const reaccion = c.quPuntera * (L - 1.25) ** 2 / (2 * L);
  cerca(c.Vtalon, .9 * (12 * t + suelo) - reaccion - U * (1 - (1.25 / B) ** 2));
  cerca(c.Mpuntera, (c.quPuntera - .9 * 12) * .8 ** 2 / 2 + (2 * U / B ** 2 - c.quPuntera / L) * .8 ** 3 / 6);
});

test('Dentellón · pasivo completo, dos caras y anclajes de la U', () => {
  const { resultado: r } = calcularArmado({ ...diente, fraccionPasivo: 0 });
  const e = r.dentellon;
  cerca(e.Mu, 1.6 * 3 * 18 * (.18 + .072));
  cerca(e.Vu, 1.6 * 3 * 18 * .78);
  cerca(e.d, 319);
  cerca(e.longitudinal.As, 432);
  assert.equal(e.longitudinal.barras, 6);
  assert.equal(e.anclaje.arriba, 'gancho');
  cerca(e.longitud, 2 * (525 + 397) + 250 + 288);
  cerca(r.sFisuracionZapata, 192.5);
  for (const parte of [e, r.puntera, r.talonZapata]) assert.ok(parte.separacion <= 190);
  const angosto = calcularArmado({ ...diente, dentellonAncho: .2 });
  assert.equal(angosto.resultado.cumple, false);
  assert.match(angosto.avisos.join(' '), /U no cabe/);
});

test('La U y los longitudinales aportan el mismo peso a planilla y costo por metro', () => {
  const d = { ...agua, ...diente };
  const caso = calcular('armado', d);
  const { resultado: r, entrada } = caso;
  const planilla = despieceMuro(entrada, r);
  const sin = { ...agua, fisuracionZapata: true };
  const kg = (1000 / 150 * 2.382 + 6) * Math.PI * .006 ** 2 * 7850;
  cerca(planilla.total - despieceMuro(sin, calcularArmado(sin).resultado).total, kg);
  const costo = disenoMuro({ origen: 'armado', datos: d }).resultado;
  const referencia = disenoMuro({ origen: 'armado', datos: sin }).resultado;
  cerca(costo.aceroPlanilla, planilla.total);
  cerca(costo.partidas[0].cantidad - referencia.partidas[0].cantidad, .24);
  cerca(costo.partidas[2].cantidad, referencia.partidas[2].cantidad);
  assert.equal(costo.condiciones.nivelAgua, 2);
  assert.equal(costo.cumple, false);
  const [u, l] = acerosMuro(entrada, r).slice(-2);
  assert.equal(l.centros.length, 6);
  for (const [x,y] of [...u.perfil, ...l.centros]) {
    assert.ok(y >= -.525 && y <= .397 && (y < 0 ? x >= .875 && x <= 1.125 : x >= .075 && x <= 3.725));
  }
  for (const plano of [planoMuroDxf, planoMuroHtml]) {
    const doc = plano('armado', caso);
    assert.match(doc, /DETALLE U/);
    assert.match(doc, /Longitudinal del dentellón/);
    assert.doesNotMatch(doc, /NaN|undefined/);
  }
});

test('Armado · referencias dependientes, entradas parciales y errores identificables', () => {
  const datos = completar('armado', { ...diente, puntera: .95, gamma: 19, nivelAgua: 1 });
  assert.equal(datos.dentellonX, .95);
  assert.equal(datos.gammaSat, 19);
  assert.equal(datos.diametroDentellon, 12);
  for (const k of ['nivelAgua', 'gammaSat', 'diametroDentellon', 'dentellonX']) {
    for (const valor of ['', '2,']) assert.equal(calcular('armado', { ...datos, [k]: valor }).ok, false);
  }
  assert.match(calcularArmado({ ...agua, nivelAgua: 5 }).errores.join(' '), /con agua/);
  assert.match(calcularArmado({ ...diente, recubrimientoZapata: 155 }).errores.join(' '), /fisuración/);
});
