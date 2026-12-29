const test = require('node:test');
const assert = require('node:assert/strict');
const { acerosCsv } = require('../src/draw/acerosColumna');
const { datosPlanoColumna, planoColumnaHtml, planoColumnaDxf } = require('../src/draw/planosColumna');
const { OBRAS } = require('../src/ui/menu');

const datos = { b: 400, h: 600, armado: { barrasX: 4, barrasY: 3, diametro: 20 } };
const caso = { tipo: 'diagrama', altura: 3.07, separacionEstribos: 150, datos };

test('Despiece sin duplicar esquinas, con separación no divisible y valores predeterminados', () => {
  assert.equal(acerosCsv(caso), [
    'Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    'Longitudinal,20,10,3.07,75.7', 'Estribo,10,21,1.68,21.8',
    'Grapa X,10,21,0.52,6.7', 'Grapa Y,10,21,0.32,4.1', 'Total,,,,108.3', '',
  ].join('\n'));
  assert.match(acerosCsv({ ...caso, altura: 4.2, separacionEstribos: 200 }), /Estribo,10,22,/);
});

test('Sección rectangular con diez barras en tres capas y radio real en DXF', () => {
  const html = planoColumnaHtml(caso);
  assert.equal(html.match(/<circle /g).length, 10);
  assert.match(html, /Escala 1:10/);
  const dxf = planoColumnaDxf(caso);
  const barras = [...dxf.matchAll(/AcDbCircle\n 10\n(.+)\n 20\n(.+)\n 30\n0\n 40\n(.+)\n/g)];
  assert.equal(barras.length, 10);
  assert.deepEqual(barras.map(m => Math.round(m[2] * 1000)), [240,240,240,240,0,0,-240,-240,-240,-240]);
  for (const m of barras) assert.ok(Math.abs(m[3] - .01) < 1e-9);
  assert.ok(Math.abs(barras[3][1] - barras[0][1] - .28) < 1e-9);
});

test('Verificación biaxial con proyección sobre X y curva de diseño limitada', () => {
  const ver = { ...caso, tipo: 'verificar', datos: { ...datos, Pu: 900, Mux: -80, Muy: 60 } };
  const { grupos, filas } = datosPlanoColumna(ver);
  const curvas = grupos[1].trazos.filter(t => t.capa === 'C-ANNO-GRAF');
  assert.equal(curvas[0].puntos.length, 26);
  const reducida = curvas[1].puntos;
  assert.equal(reducida[0][1], reducida[1][1]);
  assert.ok(reducida.every(p => p[1] <= reducida[0][1]));
  assert.ok(filas.some(([k]) => k === 'Pu/φPn'));
  assert.match(planoColumnaHtml(ver), /Proyección sobre X/);
  assert.match(planoColumnaDxf(ver), /Pu = 900 kN/);
});

test('Se rechazan datos de obra y cargas inválidos. Esbeltez y refuerzo transversal conservan solo la memoria', () => {
  for (const invalido of [{ altura: 0 }, { separacionEstribos: NaN }]) {
    assert.throws(() => acerosCsv({ ...caso, ...invalido }), /positivas/);
    assert.throws(() => planoColumnaHtml({ ...caso, ...invalido }), /positivas/);
  }
  assert.throws(() => planoColumnaDxf({ ...caso, tipo: 'verificar' }), /Pu/);
  for (const { id, entregables } of OBRAS) {
    assert.deepEqual(entregables, id === 'esbeltez' || id === 'transversal' ? ['Memoria'] : ['Memoria', 'Plano', 'DXF', 'Aceros']);
  }
});

const circular = { ...caso, separacionEstribos: 300,
  datos: { seccion: 'circular', D: 500, armado: { barras: 8, diametro: 20 } } };

test('Sección circular con la primera barra arriba y estribos medidos por el eje', () => {
  const html = planoColumnaHtml(circular);
  assert.equal(html.match(/<circle /g).length, 10);
  assert.match(html, /D = 0.50/);
  assert.match(html, /Estribos circulares Ø10 c\/300 mm/);
  assert.doesNotMatch(html, /undefined|NaN|vueltas/);
  const centros = [...planoColumnaDxf(circular).matchAll(/AcDbCircle\n 10\n(.+)\n 20\n(.+)\n 30\n0\n 40\n(.+)\n/g)];
  assert.equal(centros.length, 10);
  assert.ok(Math.abs(centros[2][1] - centros[0][1]) < 1e-9);
  assert.ok(Math.abs(centros[2][2] - centros[0][2] - .19) < 1e-9);
  assert.match(acerosCsv(circular), /Estribo,10,11,1\.29,8\.7\nTotal,,,,69\.3/);
});

test('Espiral continua con paso no divisible y anclaje en ambos extremos', () => {
  const espiral = { ...circular, separacionEstribos: 60,
    datos: { ...circular.datos, refuerzoTransversal: 'espiral' } };
  const html = planoColumnaHtml(espiral);
  assert.match(html, /Espiral Ø10 paso 60 mm/);
  assert.match(html, /1,5 vueltas adicionales/);
  assert.match(html, /C\.7\.10\.4\.4/);
  const etiqueta = 'Factor axial máx. (C.10.3.6)';
  assert.ok(html.includes(etiqueta));
  assert.ok(planoColumnaDxf(espiral).includes(etiqueta));
  assert.ok(datosPlanoColumna(espiral).filas.some(([k, v]) => k === etiqueta && v === '0.8'));
  assert.match(acerosCsv(espiral), /Longitudinal,20,8,3\.07,60\.6\nEspiral,10,1,69\.85,43\.1\nTotal,,,,103\.6/);
});

test('La isométrica proyecta los estribos y las barras de la sección sin duplicar las esquinas', () => {
  for (const modelo of [caso, circular]) {
    const [seccion, , iso] = datosPlanoColumna(modelo).grupos;
    const acero = v => v.trazos.filter(t => t.capa === 'S-CONC-RBAR');
    const longitudinales = acero(iso).filter(t => t.puntos.length === 2);
    // Las grapas llevan contorno propio y se repiten en cada nivel de estribos.
    const grapas = acero(seccion).filter(t => t.contorno).length;
    assert.equal(longitudinales.length, acero(seccion).length - 1 - grapas);
    const estribos = Math.floor(modelo.altura * 1000 / modelo.separacionEstribos) + 1;
    assert.equal(acero(iso).length, longitudinales.length + estribos * (1 + grapas));
  }
});

test('La salida para PDF y SVG conserva el contenido aprobado en la tarea 184', () => {
  const meta = { fecha: '04/12/2026' };
  const html = planoColumnaHtml(caso, meta);
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    'f97b23632181e864786f20930a7dbacacad8a6ef40204103b11679842655b839');
});
