const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial } = require('../src/ui/datos');
const { casos, memorias, calcular } = require('../tools/memorias_muro');

test('El sismo admite coma decimal y omite datos ocultos al desactivarlo', () => {
  const d = { ...inicial.voladizo, kh: '0,10' };
  const s = calcular('voladizo', d);
  assert.equal(s.resultado.cumple, true);
  assert.ok(s.avisos.some(m => m.includes('tercio central')));
  const sin = calcular('voladizo', { ...d, kh: '0', kv: '', qadmSismo: '' });
  assert.equal(sin.ok, true);
  assert.ok(!('sismo' in sin.resultado));
  assert.ok(!('qadmSismo' in sin.entrada));
  assert.ok(!('kv' in sin.entrada));
});

test('Presión y factores insuficientes quedan identificados aunque el cálculo sea válido', () => {
  const s = calcular('gravedad', { ...inicial.gravedad, qadm: 1, fsVuelco: 90, fsDeslizamiento: 90 });
  assert.equal(s.ok, true);
  assert.equal(s.resultado.cumple, false);
  for (const texto of ['presión', 'vuelco', 'deslizamiento']) assert.ok(s.avisos.some(m => m.includes(texto)));
  assert.equal(calcular('gravedad', { ...inicial.gravedad, fsVuelco: '' }).ok, false);
});

test('Gavión admite peso directo y no usa una hilada incompleta', () => {
  const { gammaPiedra, porosidad, ...d } = inicial.gavion;
  const s = calcular('gavion', { ...d, gammaGavion: '17,5' });
  assert.equal(s.resultado.gammaGavion, 17.5);
  assert.equal(s.resultado.juntas.length, 3);
  assert.equal(calcular('gavion', { ...d, gammaGavion: 17, hiladas: [{ ancho: '', alto: 1, desfase: 0 }] }).ok, false);
});

test('Talud sin cohesión avisa y aplica los mínimos según kh salvo edición expresa', () => {
  const d = { ...inicial.talud, c: 0 };
  const s = calcular('talud', d);
  assert.equal(s.entrada.fsMinimo, 1.5);
  assert.ok(s.avisos.some(m => m.includes('c = 0')));
  assert.equal(calcular('talud', casos['talud-sismo']).entrada.fsMinimo, 1.1);
  assert.equal(calcular('talud', { ...d, fsMinimo: 2, kh: 0.1 }).entrada.fsMinimo, 2);
});

test('Memorias conservan el control documental, observaciones y verificaciones aplicables', () => {
  for (const [id, d] of Object.entries(casos)) {
    const tipo = id.split('-')[0];
    const { entrada, resultado } = calcular(tipo, d);
    const html = memorias[tipo](entrada, resultado, { proyecto: 'A & B' });
    assert.match(html, /A &amp; B/);
    assert.match(html, tipo === 'costos' ? /3\. Desarrollo numérico[\s\S]*4\. Comparación económica[\s\S]*7\. Control del documento/ : /3\. Desarrollo numérico[\s\S]*4\. Resultados[\s\S]*7\. Control del documento/);
    assert.match(html, /Cálculo: FRAVA Muro v1\.1\.0/);
    const observaciones = html.split('6. Observaciones')[1];
    for (const m of [...resultado.notas, ...resultado.avisos]) assert.ok(observaciones.includes(m.replace(/(\d),(?=\d)/g, '$1.')));
    if (tipo === 'talud') assert.equal(html.includes('Fellenius'), !entrada.kh);
    if (tipo === 'gavion') assert.equal(html.match(/esfuerzo (normal|cortante) admisible/g).length, 6);
  }
});

test('Armado ofrece memoria, plano, DXF y aceros, parte del voladizo sísmico y valida los datos editables', () => {
  const { OBRAS } = require('../src/ui/menu');
  const obra = OBRAS[OBRAS.findIndex(o => o.id === 'voladizo') + 1];
  assert.equal(obra.id, 'armado');
  assert.deepEqual(obra.entregables, ['Memoria', 'Plano', 'DXF', 'Aceros']);
  const base = calcular('armado', inicial.armado);
  assert.equal(base.resultado.cumple, true);
  assert.equal(base.resultado.horizontal.capas, 2);
  assert.equal(base.entrada.H, inicial.voladizo.H);
  assert.equal(calcular('armado', { ...inicial.armado, fc: '25,5' }).entrada.fc, 25.5);
  for (const k of Object.keys(inicial.armado)) {
    assert.equal(calcular('armado', { ...inicial.armado, [k]: '' }).ok, false, k);
  }
});

test('Armado muestra la cara calculada y solo las verificaciones estructurales', () => {
  for (const [cara, cambios] of [['superior', {}], ['inferior', { H: 1, B: 4, puntera: 1, q: 0 }]]) {
    const { entrada, resultado } = calcular('armado', { ...inicial.armado, ...cambios });
    assert.equal(resultado.talonZapata.cara, cara);
    const html = memorias.armado(entrada, resultado);
    assert.ok(html.includes('Talón · cara ' + cara));
    assert.equal(html.match(/Ø\d+ c\/\d+ cm<\/text>/g).length, 6);
    assert.doesNotMatch(html, /Bishop|undefined|NaN/);
    assert.equal(html.match(/ · Separación libre<\/td>/g).length, 6);
    assert.equal(html.match(/ · Cortante<\/td>/g).length, 3);
    assert.equal(html.match(/ · Flexión<\/td>/g).length, 3);
  }
});

test('Sección insuficiente conserva la memoria sin dibujar una barra inexistente', () => {
  const { entrada, resultado } = calcular('armado', casos['armado-pantalla-delgada']);
  const html = memorias.armado(entrada, resultado);
  assert.match(html, /Pantalla: acero adoptado<\/td><td>—<\/td>/);
  assert.match(html, /Veredicto global · No cumple/);
  assert.doesNotMatch(html, /stroke="#ad2929"|null|NaN/);
});
