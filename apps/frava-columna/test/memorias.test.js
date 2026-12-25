const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular, campos } = require('../src/ui/datos');
const { diagramaSvg, graficoVerificacion } = require('../src/draw/diagramaSvg');
const { casos, memorias } = require('../tools/memorias_columna');

test('El factor sigue al refuerzo hasta editarlo y admite coma decimal', () => {
  const espiral = { ...inicial.diagrama, refuerzoTransversal: 'espiral' };
  const base = calcular('diagrama', espiral);
  assert.equal(base.entrada.factorPnMax, 0.8);
  const { entrada, resultado } = calcular('diagrama', { ...espiral, factorPnMax: '0,79' });
  assert.equal(entrada.factorPnMax, 0.79);
  assert.equal(campos.factorPnMax[0], 'Factor de carga axial máxima (C.10.3.6)');
  assert.equal(campos.cuantiaMax[0], 'Cuantía máxima (C.10.9.1)');
  assert.match(memorias.diagrama(entrada, resultado), /Factor de carga axial máxima \(C\.10\.3\.6\)<\/td><td>0.79<\/td><td><\/td><td>Usuario/);
});

test('Los campos borrados impiden emitir una memoria, incluso si el motor tiene valor por defecto', () => {
  for (const [tipo, campo] of [['diagrama', 'recubrimiento'], ['verificar', 'Muy'], ['esbeltez', 'betaDns']]) {
    const salida = calcular(tipo, { ...inicial[tipo], [campo]: '' });
    assert.equal(salida.ok, false);
    assert.ok(salida.errores.length);
    assert.match(salida.notas[0], /NSR-10/);
  }
});

test('Avisos independientes de cuantía, resistencia y amplificación', () => {
  const v = calcular('verificar', { ...inicial.verificar, cuantiaMax: 0.012, Pu: 5000 });
  assert.match(v.avisos.join(' '), /cuantía.*Pu es mayor/);
  assert.match(calcular('esbeltez', inicial.esbeltez).avisos.join(' '), /δ supera 1,4/);
  const corta = calcular('esbeltez', { ...inicial.esbeltez, lu: 1000 });
  assert.deepEqual(corta.avisos, []);
  assert.doesNotMatch(memorias.esbeltez(corta.entrada, corta.resultado), /Carga crítica Pc|No cumple/);
});

test('El tope axial es horizontal y el gráfico conserva los puntos del motor', () => {
  const { resultado } = calcular('diagrama', inicial.diagrama);
  const original = structuredClone(resultado);
  const svg = diagramaSvg(resultado);
  const curvas = [...svg.matchAll(/<polyline points="([^"]+)"/g)];
  assert.equal(curvas.length, 2);
  const [a, b] = curvas[1][1].split(' ').map(p => p.split(',').map(Number));
  assert.equal(a[1], b[1]);
  assert.ok(b[0] > a[0]);
  assert.deepEqual(resultado, original);
});

for (const [id, [tipo, datos]] of Object.entries(casos)) {
  test(id + ' · memoria con historial y observaciones', () => {
    const { entrada, resultado } = calcular(tipo, datos);
    const html = memorias[tipo](entrada, resultado, { revisiones: [{ rev: 1, motivo: 'A & B' }] });
    assert.ok(html.includes('A &amp; B'));
    for (const texto of [...resultado.avisos, ...resultado.notas]) assert.ok(html.includes(texto.replace(/(\d),(?=\d)/g, '$1.')));
    assert.doesNotMatch(html, /undefined|NaN|Infinity|FRAVA Canal|factorPnMax|cuantiaMax|barrasX|barrasY/);
    if (tipo === 'diagrama' || tipo === 'verificar') {
      assert.ok(html.includes('φPn,máx = α·φc·Po. α = ' + campos.factorPnMax[0]));
      assert.ok(html.includes('<td>' + campos.cuantiaMax[0] + '</td>'));
    }
    if (tipo === 'diagrama') assert.equal((html.match(/<td>Punto \d+<\/td>/g) || []).length, 26);
    if (id === 'columna-uniaxial') assert.ok(html.includes(graficoVerificacion(entrada)));
  });
}

test('La sección activa excluye datos ocultos y conserva los valores al volver', () => {
  const d = { ...inicial.verificar, b: '380', barrasX: '4', seccion: 'circular', D: '510', barras: '5', Muy: '35' };
  const circular = calcular('verificar', d);
  assert.equal(circular.ok, true);
  assert.equal(circular.entrada.D, 510);
  assert.equal(circular.entrada.armado.barras, 5);
  assert.ok(!('b' in circular.entrada || 'barrasX' in circular.entrada.armado));
  const invalida = calcular('verificar', { ...d, refuerzoTransversal: 'espiral' });
  assert.equal(invalida.ok, false);
  assert.match(invalida.errores.join(' '), /6 con espiral/);
  const { entrada } = calcular('verificar', { ...d, seccion: 'rectangular' });
  assert.equal(entrada.b, 380);
  assert.equal(entrada.armado.barrasX, 4);
  assert.equal(entrada.Muy, 35);
  assert.ok(!('D' in entrada || 'barras' in entrada.armado));
});

test('El punto del diagrama circular usa Mu compuesto también en la memoria', () => {
  const [tipo, datos] = casos['circular-dos-momentos'];
  const { entrada, resultado } = calcular(tipo, datos);
  const svg = graficoVerificacion(entrada, resultado);
  assert.match(svg, /\(Mu, Pu\) = \(200.0, 1500.0\)/);
  const html = memorias.verificar(entrada, resultado);
  assert.ok(html.includes(svg));
  assert.doesNotMatch(html, /Bresler|Barras por cara/);
});

test('Los estribos ignoran los campos exclusivos de espiral y la espiral los valida', () => {
  const d = { ...inicial.transversal, seccion: 'circular', fyt: '' };
  const { entrada, ok } = calcular('transversal', d);
  assert.equal(ok, true);
  assert.ok(!('fyt' in entrada || 'factorPnMax' in entrada || 'b' in entrada));
  assert.equal(calcular('transversal', { ...d, refuerzoTransversal: 'espiral' }).ok, false);
});

test('El croquis circular representa todas las barras, incluso con número impar', () => {
  const { croquisCircular } = require('../src/draw/diagramaSvg');
  const { entrada, resultado } = calcular('diagrama', { ...inicial.diagrama, seccion: 'circular', barras: 7 });
  const svg = croquisCircular(entrada);
  assert.equal(svg.match(/<circle cx=/g).length, 7);
  assert.ok(memorias.diagrama(entrada, resultado).includes(svg));
});
