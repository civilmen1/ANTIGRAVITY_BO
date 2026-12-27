const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularAsfalto } = require('../src/calc/asfalto');
const { ejemploAsfalto, entradaAsfalto, cambiarUnidad, leerFilas, hojaNumerica, filasNumericas } = require('../src/ui/datosAsfalto');
const { documentoAsfalto, csvAsfalto } = require('../src/draw/documentoAsfalto');
const { escribirXlsx } = require('../../frava-agua/src/calc/xlsx');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');
const d = entradaAsfalto(ejemploAsfalto);
const caso = cambios => calcularAsfalto({ ...d, ...cambios });
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('UN-06 · volumetría, corrección de 4.5-B, óptimo y consumos', () => {
  const { resultado: r, avisos } = caso({ area: 100, espesor: 5, desperdicio: 2 });
  assert.deepEqual(
    r.contenidos.map(t => t.va.toFixed(2)),
    ['7.28', '5.96', '4.69', '3.42', '2.54'],
  );
  assert.equal(r.contenidos[2].muestras[1].factor, 0.96);
  assert.equal(r.pb4.toFixed(2), '4.77');
  assert.equal(r.tmn, 19);
  assert.equal(r.diseno.pb, r.pb4);
  assert.ok(r.cumple && avisos.some(a => a.includes('ligante')));
  cerca(
    r.dosificacion.reduce((s, m) => s + m.tonelada, 0),
    1000,
  );
  cerca(
    r.dosificacion.reduce((s, m) => s + m.total, 0),
    5.1 * r.diseno.densidad,
  );
  assert.match(csvAsfalto(r), /Óptimo.*4.77/);
});
test('Sin cruce no extrapola, y recomienda el lado del nuevo ensayo', () => {
  for (const [briquetas, lado] of [
    [d.briquetas.slice(0, 9), 'mayores'],
    [d.briquetas.slice(-9).map(b => ({ ...b, pb: b.pb + 0.7 })), 'menores'],
  ]) {
    const c = caso({ briquetas });
    assert.equal(c.resultado.pb4, null);
    assert.equal(c.resultado.diseno, null);
    assert.ok(!c.resultado.cumple && c.avisos.join().includes(lado));
  }
});
test('Intersección de criterios, desplazamiento, rediseño y huso', () => {
  const c = caso({ limites: { vfaMax: 70 } });
  cerca(c.resultado.diseno.pb, c.resultado.intervalo[1]);
  cerca(c.resultado.diseno.vfa, 70);
  assert.match(c.avisos.join(), /VFA/);
  const falla = caso({ limites: { estabilidadMin: 15 } });
  assert.equal(falla.resultado.intervalo, null);
  assert.equal(falla.resultado.diseno.pb, falla.resultado.pb4);
  assert.match(falla.avisos.join(), /Estabilidad baja/);
  assert.equal(caso({ huso: { 2.36: [43, 46] } }).resultado.cumple, false);
});
test('INVÍAS · capa y límites del pliego', () => {
  const inv = { criterio: 'invias', capa: 'base' };
  assert.equal(caso(inv).ok, false);
  const { resultado: r } = caso({ ...inv, limites: { vaMin: 3, vaMax: 5, vmaMin: 13 } });
  assert.equal(r.golpes, 75);
  assert.equal(r.limites.relacionMin, 3);
  assert.ok(r.cumple);
});
test('Las unidades de la prensa cambian sin alterar los ensayos', () => {
  for (const u of ['kgf', 'kN', 'lbf']) {
    const f = cambiarUnidad(cambiarUnidad(ejemploAsfalto, 'fuerza', u), 'recorrido', 'mm');
    entradaAsfalto(f).briquetas.forEach((b, i) => {
      cerca(b.estabilidad, d.briquetas[i].estabilidad);
      cerca(b.flujo, d.briquetas[i].flujo);
    });
  }
});
test('Importación numérica desde XLSX, CSV y portapapeles', () => {
  const filas = [['Pb %', 'A', 'W', 'S', 'E', 'F'], ...ejemploAsfalto.briquetas];
  const bytes = escribirXlsx([{ nombre: 'Marshall', filas }]);
  assert.deepEqual(leerFilas(hojaNumerica(bytes), 6), ejemploAsfalto.briquetas);
  for (const sep of [';', ',', '\t'])
    assert.deepEqual(
      leerFilas(filasNumericas(filas.map(f => f.join(sep)).join('\r\n')), 6),
      ejemploAsfalto.briquetas,
    );
  assert.deepEqual(leerFilas(filasNumericas('Tamiz;Pasa\n2,36;41'), 4, true), [[2.36, 41, '', '']]);
  assert.throws(() => leerFilas([['x', 'y']], 2));
  assert.throws(() => hojaNumerica(new Uint8Array(16)));
});
test('Entradas inválidas devuelven errores sin lanzar excepciones', () => {
  for (const cambios of [
    { gse: 2 },
    { gsa: 2.6 },
    { gb: NaN },
    { rice: { pb: 5, gmm: 0 } },
    { aridos: [] },
    { aridos: [{ ...d.aridos[0], pasa: { 19: 100 } }] },
    { briquetas: d.briquetas.slice(0, 6) },
    { briquetas: [{ ...d.briquetas[0], agua: 500 }, ...d.briquetas] },
  ]) {
    const c = caso(cambios);
    assert.ok(!c.ok && c.errores.length);
  }
});
test('La memoria reproduce las cuentas en SI y presenta el esquema, los mapas y las gráficas', () => {
  for (const cambios of [
    {},
    { rice: { pb: 5, gmm: 2.511 } },
    { limites: { vfaMax: 70 }, area: 300, espesor: 5 },
    { criterio: 'invias' },
  ]) {
    const html = documentoAsfalto({ ...d, ...cambios }, caso(cambios));
    assert.deepEqual(circulares(revisar('mezclas-asfalto-0', html)), []);
    // Esquema 3D, tres mapas de isovalores y diez gráficas; con espesor se suma el perfil de la carpeta.
    assert.equal(html.match(/<svg/g).length, cambios.espesor ? 15 : 14);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    assert.match(html, /Verificaciones[\s\S]*Gráficas de diseño[\s\S]*Observaciones/);
  }
});

test('Los intervalos disjuntos no incluyen el tramo que falla', () => {
  const c = caso({
    briquetas: d.briquetas.map(b => ({ ...b, estabilidad: b.pb === 4.5 ? 4 : 14 })),
    limites: { vaMin: 2, vaMax: 8, vmaMin: 10, vfaMin: 40, vfaMax: 90, flujoMin: 1 },
  });
  const { rangos, intervalo, diseno } = c.resultado;
  assert.equal(rangos.comun.length, 2);
  assert.ok(rangos.comun[0][1] < 4.5 && rangos.comun[1][0] > 4.5);
  assert.deepEqual(intervalo, rangos.comun[1]);
  assert.ok(diseno.estabilidad >= 8.006);
});
test('K entre filas, más de 15 % y serie corta', () => {
  const conFinos = c => caso({ aridos: [{ ...d.aridos[0], pasa: { ...d.aridos[0].pasa, 0.18: 18, 0.075: c } }] });
  const c = conFinos(5.5);
  cerca(c.resultado.inicial.K, 0.19);
  assert.match(c.avisos.join(), /K interpolado/);
  assert.equal(conFinos(16).resultado.inicial.pb, null);
  const corta = caso({ briquetas: d.briquetas.filter((_, i) => i % 3 === 0).slice(-3) });
  assert.match(corta.avisos.join(), /UN-06/);
  revisar(
    'mezclas-asfalto-0',
    documentoAsfalto({ ...d, briquetas: d.briquetas.filter((_, i) => i % 3 === 0).slice(-3) }, corta),
  );
});
