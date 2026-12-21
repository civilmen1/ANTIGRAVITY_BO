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
    const salida = calcular(tipo, { ...inicial[tipo], MxD: '' });
    assert.equal(salida.ok, false);
    assert.ok(salida.errores.length);
    assert.equal(salida.notas.length, 4);
  }
});

test('Cada comprobación fallida tiene aviso y la sección insuficiente no propone armado', () => {
  const { entrada, resultado: r } = calcular('verificar', { ...inicial.verificar, PD: 5000, h: 0.2 });
  const fallas = verificacionesZapata(entrada, r).filter(f => f[2] === 'No cumple');
  assert.equal(fallas.length, 8);
  assert.equal(r.avisos.length, fallas.length);
  const html = memoriaZapataHtml(entrada, r);
  for (const eje of ['X', 'Y']) {
    for (const nombre of ['Acero', 'Barras', 'Separación']) assert.ok(html.includes(nombre + ' en ' + eje + '</td><td>—</td>'));
  }
});

test('El tanteo conserva las notas y el gancho no cambia el veredicto', () => {
  const { entrada, resultado: r } = calcular('dimensionar', { ...inicial.dimensionar, diametro: 25 });
  assert.ok(r.cumple && !r.desarrollo.cumple);
  assert.equal(r.avisos.length, 1);
  const html = memoriaZapataHtml(entrada, r);
  const bloque = html.split('4. Verificaciones')[1].split('5. Observaciones')[0];
  assert.match(bloque, /Requiere gancho/);
  assert.doesNotMatch(bloque, /No cumple/);
});

test('La memoria identifica el despegue, conserva la revisión y escapa los datos del proyecto', () => {
  const { entrada, resultado } = calcular('verificar', casos['zapata-despegue']);
  assert.ok(resultado.avisos.some(m => m.includes('contacto total')));
  const html = memoriaZapataHtml(entrada, resultado, {
    proyecto: 'A & B', revision: 1, revisiones: [{ rev: 0, motivo: 'Inicio' }, { rev: 1, motivo: 'Cambio de carga' }],
  });
  for (const texto of ['A &amp; B', 'FZ-verificar-', 'Cálculo: FRAVA Zapata v1.0.0', 'Rev. 1', 'Inicio', 'Cambio de carga']) {
    assert.ok(html.includes(texto), texto);
  }
  const observaciones = html.split('5. Observaciones')[1];
  for (const mensaje of [...resultado.avisos, ...resultado.notas]) assert.ok(observaciones.includes(mensaje));
});
