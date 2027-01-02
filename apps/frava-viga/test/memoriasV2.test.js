const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicialV2, calcularSeccion, compararSecciones, resistencias } = require('../src/ui/datos');
const { OBRAS } = require('../src/ui/menu');
const { casosV2, memorias } = require('../tools/memorias_viga');

test('El menú conserva las obras anteriores y ofrece las tres memorias antes del plano', () => {
  assert.deepEqual(OBRAS.map(o => o.id), ['flexion', 'cortante', 'flecha', 'flexionT', 'flechaT', 'alternativas', 'plano', 'sismica', 'torsion']);
  for (const o of OBRAS.slice(3, 6)) assert.deepEqual(o.entregables, ['Memoria']);
});

test('Se omiten campos ocultos y se distingue el armado automático del indicado', () => {
  const base = { ...inicialV2.flexionT, forma: 'rectangular', b: '400', hf: '', L: '', n1: '', n2: '' };
  const s = calcularSeccion('flexionT', base);
  assert.ok(s.ok);
  for (const k of ['barras', 'L', 'hf', 'bw', 'alaLibre']) assert.ok(!(k in s.entrada));
  const manual = calcularSeccion('flexionT', { ...base, n1: '4', n2: '1' });
  assert.deepEqual(manual.resultado.barras, [4, 1]);
  assert.equal(calcularSeccion('flexionT', { ...base, n2: '1' }).ok, false);
  const aislada = calcularSeccion('flexionT', { ...base, forma: 'aislada', bf: 600, hf: 150 });
  assert.ok(aislada.ok);
  assert.ok(!('alaLibre' in aislada.entrada));
});

test('Flecha exige sección rectangular en voladizo y ambas cantidades de barras', () => {
  const d = { ...inicialV2.flechaT, n1: '4', n2: '2', fraccionSostenida: '0,3' };
  assert.equal(calcularSeccion('flechaT', d).resultado.cumple, true);
  assert.equal(calcularSeccion('flechaT', { ...d, n2: '' }).ok, false);
  assert.equal(calcularSeccion('flechaT', { ...d, apoyo: 'voladizo' }).ok, false);
  assert.ok(calcularSeccion('flechaT', { ...d, apoyo: 'voladizo', forma: 'rectangular', b: 400 }).ok);
});

test('Sin armado se conservan bf y cabida, y se indican las magnitudes ausentes', () => {
  const { entrada, resultado } = calcular('flexionT', { ...inicialV2.flexionT, Mu: 10000 });
  assert.equal(resultado.barras, null);
  const html = memorias.flexionT(entrada, resultado);
  assert.match(html, /Canto útil d<\/td><td>—/);
  assert.match(html, /Veredicto global · No cumple/);
  assert.doesNotMatch(html, /undefined|NaN|null/);
});

test('Alternativas combina los anchos y la losa, distingue los tres estados y valida las selecciones', () => {
  const d = { ...inicialV2.alternativas, anchos: [300, 400], conLosa: true, hf: '120',
    alaLibre: '3000', hormigones: resistencias, alturaMaxima: 100, L: 15 };
  const { entrada, resultado } = compararSecciones(d);
  assert.equal(resultado.filas.length, 36);
  assert.deepEqual(entrada.secciones.map(s => s.forma), ['rectangular', 'rectangular', 'T', 'T']);
  assert.deepEqual(entrada.hormigones[1], { nombre: 'H-12,5', fc: 12.5 });
  const html = memorias.alternativas(entrada, resultado);
  assert.match(html, /No admisible<\/td><td>12/);
  assert.match(html, /Sin solución<\/td><td>24/);
  assert.match(html, /Cumple<\/td><td>0/);
  assert.doesNotMatch(html, /Veredicto global|undefined|NaN|null/);
  for (const cambio of [{ anchos: [] }, { hormigones: [] }, { diametros: [] }, { alaLibre: '' }, { L: '15,1' }])
    assert.equal(compararSecciones({ ...d, ...cambio }).ok, false);
});

test('Las cinco memorias incluyen el control documental y las observaciones del motor', () => {
  for (const [tipo, datos] of Object.values(casosV2)) {
    const { entrada, resultado } = calcular(tipo, datos);
    const html = memorias[tipo](entrada, resultado);
    assert.match(html, /Cálculo: FRAVA Viga v1\.1\.0/);
    assert.doesNotMatch(html, /Se excluyen las vigas T|undefined|NaN|null/);
    const alternativas = tipo === 'alternativas';
    assert.equal(html.includes('<h2>3. Desarrollo numérico</h2>'), !alternativas);
    const observaciones = html.split(alternativas ? '5. Observaciones' : '6. Observaciones')[1].split('<h2>')[0];
    for (const nota of [...resultado.avisos, ...resultado.notas]) assert.ok(observaciones.includes(nota));
  }
});
