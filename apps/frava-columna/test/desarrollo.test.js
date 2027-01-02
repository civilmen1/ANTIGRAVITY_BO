const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { calcular, inicial } = require('../src/ui/datos');
const { planoColumnaHtml } = require('../src/draw/planosColumna');
const { casos: ejemplos, memorias } = require('../tools/memorias_columna');

for (const [id, [tipo, d]] of Object.entries(ejemplos)) test('Memoria · ' + id, () => {
  const { entrada, resultado } = calcular(tipo, d);
  const html = memorias[tipo](entrada, resultado, { fecha: '2026-01-01' });
  revisar('columna-' + tipo + '-0', html);
  if (tipo === 'acero-armada') assert.match(html, /FC-ACERO-[0-9A-F]{6}/);
  if (id === 'armada-angulares') {
    const plano = planoColumnaHtml({ tipo, datos: entrada, altura: 6 });
    assert.match(html, /Paso teórico/);
    assert.match(html, /288.7 mm/);
    assert.match(plano, /60.6° · Paso 282.1 mm/);
    assert.match(plano, /PLANILLA DE MATERIALES/);
    assert.match(plano, /L tot. \(m\)/);
  }
  if (id === 'madera-rectangular') {
    assert.doesNotMatch(html, /<td>—<\/td>/);
    const conPeso = calcular(tipo, { ...d, densidad: 800, longitudFisica: 4000, areaApoyo: 20000 });
    const pasos = revisar('columna-madera-0', memorias.madera(conPeso.entrada, conPeso.resultado));
    assert.ok(pasos.some(([nombre,,,valor]) => nombre === 'Peso total' && valor === '72'));
    assert.ok(pasos.some(([nombre,,,valor]) => nombre === 'Apoyo perpendicular' && valor === '4'));
  }
  if (id === 'circular-dos-momentos') assert.match(html, /aportes por capa/);
  if (id === 'columna-esbelta') assert.match(html, /10⁶ mm⁴/);
  if (tipo === 'verificar') assert.ok(html.split('Resultado</th>')[1]?.includes('Uso axial'));
  assert.ok(!html.includes('máx(0 − fy'));
  if (id === 'columna-esbelta') assert.match(html, /<td>1\.09<\/td>/);
});

for (const archivo of ['columna', 'columna_v2', 'columna_armada', 'planos_columna', 'planos_columna_v2', 'planos_columna_axial']) {
  for (const { id, tipo, datos } of casos('columna', archivo)) test(archivo + ' · ' + id, () => {
    if (!memorias[tipo]) return assert.equal(id, 'tipo-desconocido');
    const { armado, ...resto } = datos;
    const sinCarga = tipo === 'verificar' ? { Mux: 0, Muy: 0 } : tipo === 'esbeltez' ? { M1: 0 } : {};
    const d = datos.forma || tipo === 'madera' ? datos : { ...inicial[tipo], ...sinCarga, ...resto, ...armado };
    const { entrada, resultado, ok, errores } = calcular(tipo, d);
    if (!ok) return assert.match(id + ' ' + errores.join(' '), /mal|sin-|inestable/);
    const html = memorias[tipo](entrada, resultado, { fecha: '2026-01-01' });
    // Los mínimos de extensión corresponden al ejemplo web. Las ramas cortas terminan antes.
    revisar('columna-' + id, html);
    if (resultado.biaxial) assert.match(html, /Bresler con máximo/);
    if (resultado.esbelta === false) assert.doesNotMatch(html, /class="concepto">Carga crítica/);
  });
}
