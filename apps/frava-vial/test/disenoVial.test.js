const test = require('node:test');
const assert = require('node:assert/strict');
const datos = require('../src/ui/datos');
const { mapasVial } = require('../src/draw/mapasVial');
const { vistaVial } = require('../src/draw/planosVial');
const { disenoVial } = require('../src/draw/graficasVial');

for (const [obra, cambios] of [['Cajon', { HWadm: '0.1', vAdm: '2' }],
  ['Cuneta', { h: '0.01', metodo: 'racional', fClima: '1.2' }],
  ['Estructura', { qadm: '1', relleno: '0' }]]) {
  const tipo = obra.toLowerCase();
  for (const cumple of [true, false]) test(obra + (cumple ? ' cumple' : ' no cumple'), () => {
    const caso = datos['formulario' + obra]({ ...datos['inicial' + obra], ...(cumple ? {} : cambios) });
    const { entrada: d, resultado: r } = caso;
    assert.equal(r.cumple, cumple);
    assert.deepEqual(mapasVial(tipo, { ...caso, ok: false }), []);
    const mapas = mapasVial(tipo, caso);
    assert.equal(mapas.length, tipo === 'estructura' ? 1 : 2);
    for (const m of mapas) {
      const i = m.xs.indexOf(m.punto.x), j = m.ys.indexOf(m.punto.y);
      const esperado = { carga: r.HW, tirante: r.y, velocidad: r.vSalida ?? r.V,
        corte: r.elementos && Math.max(...Object.values(r.elementos).map(e => e.Vu / e.phiVc)) }[m.id];
      assert.ok(Math.abs(m.valores[j][i] * m.escala.valor - esperado) < 1e-10);
      if (tipo === 'cajon') assert.equal(m.limite?.valor, m.id === 'carga' ? d.HWadm : d.vAdm);
    }
    assert.notEqual(vistaVial(tipo, caso, '3d'), vistaVial(tipo, caso, '3d', { giro: 55 }));
    const html = disenoVial(tipo, d, r);
    assert.doesNotMatch(html, /NaN|undefined|Infinity/);
    assert.match(html, /Esquema de diseño.*Gráficas de diseño/s);
    if (tipo === 'estructura') {
      for (const e of Object.values(r.elementos)) for (const v of [e.MuPos, e.MuNeg, e.Vu]) assert.ok(html.includes(v.toFixed(2)));
      assert.ok(html.includes(r.presionSuelo.qmax.toFixed(2)));
    } else {
      for (const v of [r.Qd, r.HW ?? r.y, r.ySalida ?? r.Qmax]) assert.ok(html.includes(v.toFixed(2)));
    }
  });
}

test('la geometría enlazada se usa solo con dimensiones compatibles', () => {
  const hid = datos.formularioCajon(datos.inicialCajon);
  const est = datos.formularioEstructura({ ...datos.inicialEstructura, luz: datos.inicialCajon.B,
    altura: datos.inicialCajon.D });
  const sinMarco = vistaVial('cajon', hid, '3d');
  assert.equal(vistaVial('cajon', hid, '3d', {}, datos.formularioEstructura(datos.inicialEstructura)), sinMarco);
  assert.notEqual(vistaVial('cajon', hid, '3d', {}, est), sinMarco);
  assert.match(vistaVial('cajon', hid, 'perfil', {}, est), /Rasante/);
  assert.match(vistaVial('estructura', est, 'planta', {}, hid), /76.20 m/);
  assert.match(vistaVial('estructura', est, 'perfil'), /Ancho total = 2.02 m/);
});

test('la pendiente nula conserva el diseño y una malla de ancho positivo', () => {
  const caso = datos.formularioCajon({ ...datos.inicialCajon, S: '0' });
  const mapas = mapasVial('cajon', caso, 'velocidad');
  assert.equal(mapas.length, 1);
  assert.equal(mapas[0].xs[0], 0);
  assert.ok(mapas[0].xs.at(-1) > 0);
  assert.equal(mapas[0].valores[mapas[0].ys.indexOf(caso.entrada.Q)][0], caso.resultado.vSalida);
});

test('la memoria mantiene las verificaciones juntas y presenta las figuras antes de las observaciones', () => {
  const { entrada, resultado } = datos.formularioCuneta(datos.inicialCuneta);
  const { memoriaCunetaHtml } = require('../src/draw/memoriaCuneta');
  const html = memoriaCunetaHtml(entrada, resultado);
  assert.match(html, /Verificaciones.*Veredicto global.*Esquema de diseño.*Gráficas de diseño.*Observaciones/s);
  assert.equal(html.match(/<figure\b/g).length, 6);
});
