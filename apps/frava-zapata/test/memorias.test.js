const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaZapataHtml, verificacionesZapata } = require('../src/draw/memoriaZapata');
const { casos } = require('../tools/memorias_zapata');

test('El formulario admite coma decimal, conserva la resistencia explícita y rechaza campos borrados', () => {
  const datos = { ...inicial.verificar, fc: '23,5' };
  assert.equal(calcular('verificar', datos).entrada.fcColumna, 23.5);
  assert.equal(calcular('verificar', { ...datos, fcColumna: '21' }).entrada.fcColumna, 21);
  for (const tipo of Object.keys(inicial)) {
    const salida = calcular(tipo, { ...inicial[tipo], [tipo === 'combinada' ? 'PD1' : 'MxD']: '' });
    assert.equal(salida.ok, false);
    assert.ok(salida.errores.length);
    assert.equal(salida.notas.length, { verificar: 4, dimensionar: 4, combinada: 5, cabezal: 6 }[tipo]);
  }
});

test('Cada comprobación fallida tiene aviso y la sección insuficiente no propone armado', () => {
  const { entrada, resultado: r } = calcular('verificar', { ...inicial.verificar, PD: 5000, h: 0.2 });
  const fallas = verificacionesZapata(entrada, r).filter(f => f[3] === 'No cumple');
  assert.equal(fallas.length, 11);
  assert.equal(r.avisos.length, fallas.length);
  const html = memoriaZapataHtml(entrada, r);
  for (const eje of ['X', 'Y']) {
    for (const nombre of ['Acero', 'Barras', 'Separación']) assert.ok(html.includes(nombre + ' en ' + eje + '</td><td>—</td>'));
  }
});

test('El tanteo conserva las notas y el gancho no cambia el veredicto', () => {
  const { entrada, resultado: r } = calcular('dimensionar', { ...inicial.dimensionar, diametro: 25 });
  assert.ok(r.cumple && !r.desarrollo.cumple);
  assert.equal(r.avisos.length, 0);
  const html = memoriaZapataHtml(entrada, r);
  assert.match(html, /<h2>3\. Desarrollo numérico<\/h2>[\s\S]*<h2>4\. Resultados<\/h2>/);
  const bloque = html.split('<h2>5. Verificaciones</h2>')[1].split('<h2>6. Observaciones</h2>')[0];
  assert.match(bloque, /Anclaje X con gancho/);
  assert.doesNotMatch(bloque, /No cumple/);
});

test('La memoria identifica el despegue, conserva la revisión y escapa los datos del proyecto', () => {
  const { entrada, resultado } = calcular('verificar', casos['zapata-despegue']);
  assert.ok(resultado.avisos.some(m => m.includes('contacto total')));
  const html = memoriaZapataHtml(entrada, resultado, {
    proyecto: 'A & B', revision: 1, revisiones: [{ rev: 0, motivo: 'Inicio' }, { rev: 1, motivo: 'Cambio de carga' }],
  });
  for (const texto of ['A &amp; B', 'FZ-VERIFICAR-', 'Cálculo: FRAVA Zapata v1.1.0', 'Rev. 1', 'Inicio', 'Cambio de carga']) {
    assert.ok(html.includes(texto), texto);
  }
  const observaciones = html.split('<h2>6. Observaciones</h2>')[1].split('<h2>7. Control del documento</h2>')[0];
  for (const mensaje of [...resultado.avisos, ...resultado.notas]) assert.ok(observaciones.includes(mensaje.replace(/(\d),(?=\d)/g, '$1.')));
});

test('Franjas opcionales y cuantía por metro con anchos editados', () => {
  for (const [fy, rho] of [[280, 0.002], [419, 0.002], [420, 0.0018], [500, 0.001512], [550, 0.0014]]) {
    const { entrada, resultado } = calcular('combinada', {
      ...inicial.combinada, h: '0,8', fy, franja1: '1,35', franja2: '',
    });
    assert.equal(entrada.Df, 0.8);
    assert.equal(resultado.transversal1.ancho, 1.35);
    assert.ok(!('franja2' in entrada));
    assert.ok(Math.abs(resultado.transversalMinimo - rho * 800000) < 1e-8);
  }
  assert.equal(calcular('combinada', { ...inicial.combinada, franja1: 'abc' }).ok, false);
});

test('La planta a escala omite la separación inactiva y dibuja un círculo por pilote', () => {
  const { memoriaCabezalHtml } = require('../src/draw/memoriaCabezal');
  for (const [nx, ny] of [[1, 2], [2, 1], [3, 3]]) {
    const { entrada, resultado } = calcular('cabezal', { ...inicial.cabezal, nx, ny,
      sx: nx === 1 ? '' : 1.2, sy: ny === 1 ? '' : 1.2, fc: '27,5' });
    assert.equal('sx' in entrada, nx > 1);
    assert.equal('sy' in entrada, ny > 1);
    assert.equal(entrada.fcPilote, 27.5);
    const html = memoriaCabezalHtml(entrada, resultado);
    assert.equal(html.match(/<circle /g).length, nx * ny);
    assert.doesNotMatch(html, /NaN|undefined/);
  }
  assert.equal(calcular('cabezal', { ...inicial.cabezal, nx: 1, ny: 1 }).ok, false);
});

test('Las memorias nuevas conservan el momento y marcan el armado inexistente', () => {
  const { memoriaCabezalHtml } = require('../src/draw/memoriaCabezal');
  const { memoriaCombinadaHtml } = require('../src/draw/memoriaCombinada');
  for (const [tipo, h, memoria, etiqueta] of [
    ['combinada', 0.12, memoriaCombinadaHtml, 'Longitudinal superior'],
    ['cabezal', 0.21, memoriaCabezalHtml, 'Flexión en X'],
  ]) {
    const { entrada, resultado } = calcular(tipo, { ...inicial[tipo], h });
    const html = memoria(entrada, resultado);
    for (const fila of ['acero', 'barras', 'separación']) {
      assert.ok(html.includes(etiqueta + ': ' + fila + '</td><td>—</td>'));
    }
    assert.ok(html.includes(etiqueta + ': separación</td><td>—</td><td>cm</td>'));
    assert.match(html, new RegExp(etiqueta + ': momento de diseño</td><td>[0-9]'));
  }
});
