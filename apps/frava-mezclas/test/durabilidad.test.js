const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularMezcla } = require('../src/calc/mezcla');
const { ejemplo, inicial, entradaFormulario, calcularObra, leerPruebas, titulosPrueba } = require('../src/ui/datos');
const { filasNumericas } = require('../src/ui/datosAsfalto');
const { documentoMezclas } = require('../src/draw/documentoMezclas');
const { planilla } = require('../src/draw/filas');
const { mapasMezclas } = require('../src/draw/mapasMezclas');
const { revisar } = require('../../frava-canal/test/desarrollo');
const calcular = cambios => calcularMezcla({ ...ejemplo, ...cambios }).resultado;
const hielo = { fc: 35, exposicion: { F: 'F3' }, aireIncorporado: 'extrema' };
const componentes = { cemento: .02, agua: 300, arena: .01, grava: .005, aditivo: .01 };
const pruebas = [ { ac: .4, resistencia: 45, asentamiento: 85, aire: 6, probetas: 3, diametro: 100 },
  { ac: .5, resistencia: 33, asentamiento: 90, aire: 5, probetas: 2, diametro: 150 } ];

test('F3 requiere nivel y aire medido, con reducción solo por encima de 35 MPa', () => {
  const r = calcular({ ...hielo, ensayo: { aire: 1, ac: .4 } });
  assert.equal(r.cumple, false);
  assert.deepEqual(r.aireLimites, [4.5, 7.5]);
  for (const [fc, aire, esperado] of [[35, 3.5, false], [36, 3.5, true], [36, 7.5, true], [36, 7.6, false]])
    assert.equal(calcular({ ...hielo, fc, ensayo: { aire, ac: .4 } }).cumple, esperado);
  assert.equal(calcular({ ...hielo, aireIncorporado: 'moderada', ensayo: { aire: 6 } }).cumpleAire, false);
  assert.equal(calcular({ ...hielo, cementante: { puzolana: 22, escoria: 25, humo: 5 } }).cumpleAdiciones, false);
});

test('S2 admite expansión y S3 exige adición o expansión, sin cloruro de calcio', () => {
  const sulfatos = (S, cementante) => calcular({ fc: 31, exposicion: { S }, cementante });
  const pendiente = sulfatos('S2', { tipo: 'I' });
  assert.equal(pendiente.cumpleCementante, null);
  assert.ok(pendiente.cumple && pendiente.avisos.some(a => /no verificado.*C3A/.test(a)));
  assert.equal(sulfatos('S2', { tipo: 'I', c3a: 5 }).cumple, false);
  assert.equal(sulfatos('S2', { tipo: 'IP', expansion12: .1 }).cumple, true);
  assert.equal(sulfatos('S3', { tipo: 'V' }).cumple, false);
  assert.equal(sulfatos('S3', { tipo: 'V', adicionEnObra: true }).cumple, true);
  assert.equal(sulfatos('S3', { expansion18: .1, cloruroCalcio: true }).cumple, false);
});

test('Cloruros del preesforzado y estimación por componentes con la dosificación elegida', () => {
  const d = { uso: 'preesforzado', regla: 'cbh', exposicion: { C: 'C1' } };
  const r = calcular({ ...d, cloruros: { ...componentes, aditivo: 2 } });
  const q = r.dosificaciones.cbh;
  const esperado = .02 + (.03 * q.aguaCorregida + .01 * q.arenaSeca + .005 * q.gravaSeca + 200) / q.cemento;
  assert.ok(Math.abs(r.cloruros.valor - esperado) < 1e-9);
  assert.equal(r.cumpleCloruros, null);
  assert.ok(r.cumple && r.avisos.some(a => a.includes('ensayo soluble')));
  assert.equal(calcular({ ...d, cloruros: { ensayo: .061 } }).cumple, false);
  for (const cloruros of [{ agua: 100 }, { ...componentes, ensayo: 0 }])
    assert.equal(calcularMezcla({ ...ejemplo, cloruros }).ok, false);
});

test('La tabla pegada respeta el aire opcional y omite controles ocultos', () => {
  const texto = [titulosPrueba.join('\t'), '0,4\t45\t85\t\t3\t100', '0,5\t33\t90\t\t2\t150'].join('\n');
  const form = { ...inicial, 'cementante.tipo': 'I', 'cementante.humo': '99', 'cementante.expansion18': '1',
    'cloruros.agua': '100', 'cloruros.ensayo': '0,12', pruebas: leerPruebas(filasNumericas(texto)) };
  const d = entradaFormulario(form);
  assert.equal(d.cementante, undefined);
  assert.deepEqual(d.cloruros, { ensayo: .12 });
  assert.equal(d.pruebas[0].aire, undefined);
  assert.equal(d.pruebas[0].ac, .4);
  assert.equal(entradaFormulario({ ...form, uso: 'simple' }).cloruros, undefined);
  assert.deepEqual(entradaFormulario({ ...form, 'exposicion.S': 'S2' }).cementante, { tipo: 'I' });
});

test('Interpolación sin extrapolar, errores por fila, mapas y memoria', () => {
  const d = { ...ejemplo, ...hielo, fc: 31, pruebas, cementante: { puzolana: 20, escoria: 10, humo: 5 },
    cloruros: componentes };
  const { casos } = calcularObra('diseno', d);
  const r = casos[0].resultado;
  assert.ok(Math.abs(r.dosificaciones.aci.acResistencia - .4475) < 1e-9);
  assert.match(calcular({ pruebas }).motivo.aci, /mayor/);
  assert.match(calcular({ pruebas, fc: 50 }).motivo.aci, /menor/);
  for (const cambio of [{ aire: 3 }, { probetas: 1 }, { ac: .4 }, { resistencia: 50 }, { asentamiento: 50 }]) {
    const error = calcularMezcla({ ...d, pruebas: [pruebas[0], { ...pruebas[1], ...cambio }] });
    assert.match(error.errores[0], /fila 2/i);
  }
  for (const m of mapasMezclas('diseno', casos[0])) {
    assert.ok(m.valores.flat().includes(null));
    assert.match(m.nota, /en blanco/);
  }
  const html = documentoMezclas(casos);
  revisar('mezclas-diseno-0', html);
  assert.match(html, /Rige la curva de laboratorio/);
  assert.match(html, /Cl = 100·Mcl/);
  assert.match(planilla(casos), /Origen de la a\/c,,pruebas/);
});

test('En agua marina decide la a/c adoptada por la regla elegida', () => {
  const d = { fc: 31, exposicion: { S: 'S1' }, cementante: { tipo: 'I', c3a: 10, aguaMarina: true } };
  const aci = calcular(d), cbh = calcular({ ...d, regla: 'cbh' });
  assert.ok(aci.dosificaciones.aci.ac > .4 && cbh.dosificaciones.cbh.ac < .4);
  assert.equal(aci.cumpleCementante, false);
  assert.equal(cbh.cumpleCementante, true);
  assert.equal(calcular({ ...d, cementoMinimo: 520 }).cumpleCementante, true);
});

test('La curva permite diseñar H-50 y conserva el aviso de alta resistencia', () => {
  const alta = { fc: 50, pruebas: pruebas.map(p => ({ ...p, resistencia: p.resistencia + 20 })) };
  const r = calcular(alta);
  assert.equal(r.origenAc, 'pruebas');
  assert.equal(r.resistenciaMedia.aci.toFixed(2), '60.00');
  assert.ok(r.dosificaciones.aci && r.avisos.some(a => a.includes('CR5.3.3')));
  assert.equal(r.dosificaciones.apnb, null);
  assert.equal(calcularMezcla({ ...ejemplo, ...alta, ensayo: { ac: .4 } }).ok, false);
  assert.ok(calcular({ fc: 50 }).avisos.some(a => a.includes('C.5.4.1')));
  assert.ok(!calcular({ fc: 15, uso: 'simple' }).avisos.some(a => a.includes('C.5.4.1')));
});
