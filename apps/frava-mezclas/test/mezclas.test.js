const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularMezcla } = require('../src/calc/mezcla');
const { inicial, ejemplo, entradaFormulario, calcularObra } = require('../src/ui/datos');
const { documentoMezclas } = require('../src/draw/documentoMezclas');
const { planilla } = require('../src/draw/filas');

test('cada celda y referencia coincide con la ficha de tablas', () => {
  const { durabilidad, ...tablas } = require('../src/calc/tablas');
  assert.deepEqual(durabilidad.cloruros, { C0: 1, C1: .30, C2: .15, preesforzado: .06 });
  assert.deepEqual(tablas, require('../../../codex/fuentes/mezclas-tablas.json'));
});

test('H-21 inicial, balance de volúmenes y desperdicio', () => {
  const d = entradaFormulario({ ...inicial, volumen: '12,5', desperdicio: '5' });
  const { resultado: r } = calcularMezcla(d);
  assert.equal(r.cumple, true);
  assert.equal(r.agua, 205);
  assert.equal(r.resistenciaMedia.aci, 29.3);
  assert.equal(r.resistenciaMedia.apnb, 29.5);
  for (const q of Object.values(r.dosificaciones)) {
    assert.ok(Math.abs(q.volumenArena + q.gravaSeca / 2680 + q.cemento / 3150 + 0.205 + 0.02 - 1) < 1e-10);
    assert.equal(q.total.bolsas, Math.ceil(q.bolsas * 13.125));
    assert.ok(Math.abs(q.aguaCorregida + q.gravaSeca * 0.012 + q.arenaSeca * 0.028 - 205) < 1e-9);
  }
});

test('UNAM 1 por peso y CHARCAS con ensayo', () => {
  const unam = calcularMezcla({ ...ejemplo, fc: 25, moduloFinura: 2.6, metodoArena: 'peso', ensayo: { ac: 0.617 } });
  assert.equal(unam.resultado.dosificaciones.aci.arenaSeca.toFixed(2), '796.55');
  const d = { ...ejemplo, tmn: 12.5, pesoEspecificoCemento: 3040,
    ensayo: { agua: 200, aire: 2.5, ac: 0.464285714285714, volumenGrava: 0.57 },
    grava: { pesoEspecifico: 2547, pesoCompactado: 1629, humedad: 2.8, absorcion: 2.6 },
    arena: { pesoEspecifico: 2611, humedad: 4.8, absorcion: 1 } };
  const { resultado, avisos } = calcularMezcla(d);
  assert.equal(resultado.dosificaciones.cbh.aguaCorregida.toFixed(3), '171.479');
  assert.equal(resultado.dosificaciones.cbh.porBolsa.arenaLitros, null);
  assert.equal(avisos.filter(t => t.includes('laboratorio')).length, 4);
});

test('reglas fuera de tabla, límite inferior, resistencia y exposición', () => {
  const { resultado: r } = calcularMezcla({ ...ejemplo, regla: 'cbh', fc: 35 });
  assert.equal(r.cumple, false);
  assert.ok(r.dosificaciones.aci);
  assert.match(r.motivo.cbh, /prueba/);
  const bajo = calcularMezcla({ ...ejemplo, fc: 10, desviacion: 1, exposicion: { F: 'F1' }, espesorLosa: 30 });
  assert.ok(bajo.avisos.some(t => t.includes('14 MPa')));
  assert.equal(bajo.resultado.dosificaciones.aci.rige, 'durabilidad');
  for (const k of ['cumpleResistencia', 'cumpleTmn', 'cumpleAire']) assert.equal(bajo.resultado[k], false);
  const sinRegistro = calcularMezcla({ ...ejemplo, fc: 38, ensayo: { ac: 0.42 } });
  assert.match(sinRegistro.resultado.motivo.apnb, /35 MPa/);
});

test('campos inválidos se rechazan y los opcionales vacíos conservan las omisiones', () => {
  for (const cambio of [{ fc: '' }, { 'grava.pesoCompactado': '3000' }, { 'ensayo.ac': '0.1' }, { ensayos: '1.5' }])
    assert.equal(calcularMezcla(entradaFormulario({ ...inicial, ...cambio })).ok, false);
  assert.equal(calcularMezcla(entradaFormulario({ ...inicial, ensayos: '', 'arena.pesoSuelto': '' })).ok, true);
});

test('catálogo comparte los áridos, respeta la regla y exporta los nueve grados', () => {
  const d = entradaFormulario({ ...inicial, regla: 'cbh', 'grava.pesoCompactado': '1600' });
  const { casos } = calcularObra('catalogo', d);
  assert.deepEqual(casos.map(c => c.entrada.fc), [10, 15, 17, 20, 21, 25, 28, 30, 35]);
  assert.deepEqual(casos.filter(c => c.entrada.uso === 'simple').map(c => c.entrada.fc), [10, 15]);
  assert.ok(casos.every(c => c.entrada.grava.pesoCompactado === 1600));
  assert.equal(planilla(casos).trim().split('\n').length, 10);
  assert.match(planilla(casos), /H-35,estructural,,,,,No cumple,CBH-87/);
  assert.match(documentoMezclas(casos), /FMZ-CATALOGO-/);
});

test('memoria con barras, historial y datos escapados', () => {
  const html = documentoMezclas(calcularObra('diseno', ejemplo).casos, { proyecto: '<obra>', revision: 2 });
  const barras = html.split('Volúmenes absolutos en L por m³')[1].split('</svg>')[0];
  assert.equal(barras.match(/<rect /g).length, 15);
  for (const texto of ['&lt;obra&gt;', 'Rev. 2', 'Historial de revisiones', 'Cálculo: FRAVA Mezclas v1.0.0'])
    assert.ok(html.includes(texto));
});

test('UNAM 2 con aire, arena por volumen y por peso', () => {
  const datos = { ...ejemplo, fc: 20, tmn: 25, asentamiento: '25-50', moduloFinura: 2.8, aireIncorporado: 'moderada',
    ensayo: { ac: 0.5, aire: 5 }, grava: { pesoEspecifico: 2680, pesoCompactado: 1520, humedad: 3, absorcion: 0.5 },
    arena: { pesoEspecifico: 2640, humedad: 4, absorcion: 0.7 } };
  const volumen = calcularMezcla(datos).resultado.dosificaciones.aci;
  const peso = calcularMezcla({ ...datos, metodoArena: 'peso' }).resultado.dosificaciones.aci;
  assert.equal(volumen.cemento, 320);
  assert.ok(Math.abs(volumen.volumenArena - 0.309) < 0.001);
  assert.ok(Math.abs(peso.arenaSeca - 792) < 1);
  assert.ok(Math.abs(peso.aguaCorregida - 108) < 1);
});

test('una arena no positiva no impide calcular las demás reglas', () => {
  const { resultado: r } = calcularMezcla({ ...ejemplo, regla: 'cbh', ensayo: { volumenGrava: 0.95 },
    grava: { ...ejemplo.grava, pesoCompactado: 1856 } });
  assert.ok(r.dosificaciones.aci);
  assert.equal(r.dosificaciones.cbh, null);
  assert.match(r.motivo.cbh, /arena/);
  assert.equal(r.cumple, false);
});
