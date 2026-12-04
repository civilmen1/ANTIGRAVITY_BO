const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { dxfLamina } = require('../src/draw/dxfLamina');
const { dxfSeccion, escalaNormalizada, geometria, laminaHtml, svgSeccion } = require('../src/draw/seccion');
const { meta: { centinelas } } = require('../src/draw/plantillaLamina');
const { memoriaHtml } = require('../src/draw/memoria');
const { todos: casos } = require('./casosDxf');

for (const [caso, entrada] of Object.entries(casos)) {
  test(`lámina DXF R2010 CR-01 · caso ${caso}`, () => {
    const r = calcularCanal(entrada);
    assert.equal(r.ok, true);
    const meta = { proyecto: ' Canal\r\nde prueba ', usuario: ' Equipo\tCAD ', fecha: '04/12/2026' };
    const { dxf, escala } = dxfLamina(r, meta);
    assert.equal(dxfSeccion(r, meta), dxf);
    assert.ok(dxf.startsWith('  0\nSECTION'));
    assert.ok(dxf.trimEnd().endsWith('EOF'));
    assert.ok(dxf.includes('AC1024'));
    for (const marca of ['__', ...Object.values(centinelas)]) assert.ok(!dxf.includes(marca));
    assert.match(dxf, /\nCANAL  DE PRUEBA\n/);
    assert.match(dxf, /\nEquipo CAD\n/);

    const { html } = laminaHtml(r, meta);
    const contenido = `SECCIÓN TÍPICA DE CANAL ${r.seccion} · ${r.revestimiento.nombre}`.toUpperCase();
    for (const lamina of [dxf, html]) {
      assert.ok(lamina.includes(contenido));
      if (['A', 'C', 'F'].includes(caso)) assert.match(lamina, /DETALLE DE JUNTA/);
      else assert.doesNotMatch(lamina, /DETALLE DE JUNTA|sello elastom/);
      if (['E', 'F'].includes(caso)) assert.doesNotMatch(lamina, /\bb =/);
      if (caso === 'F') assert.match(lamina, /Ø D/);
      if (entrada.revestimiento === 'tierra') {
        assert.doesNotMatch(lamina, /DETALLE DE JUNTA|sello elastom|revestimiento e/);
        assert.ok(lamina.includes('2. Canal en tierra sin revestimiento: perfilar y compactar taludes y fondo.'));
        assert.ok(lamina.includes('3. Sin juntas de contracción.'));

      }
    }
    if (entrada.revestimiento === 'tierra') {
      const memoria = memoriaHtml(r, meta);
      assert.match(memoria, /sin revestimiento/);
      assert.doesNotMatch(memoria, /Revestimiento por metro lineal|Revestimiento en .* m/);
      assert.doesNotMatch(svgSeccion(r), /#C5D1CF/);
    }

    const lineas = dxf.split('\n');
    const handles = new Set();
    let semilla;
    let escalaCajetin;
    let tipo;
    let texto;
    for (let i = 0; i + 1 < lineas.length; i += 2) {
      const codigo = Number(lineas[i]);
      const valor = lineas[i + 1];
      if (codigo === 0) tipo = valor;
      if (codigo === 1) texto = valor;
      if (codigo === 2 && tipo === 'ATTRIB' && valor === 'ESCALA') escalaCajetin = texto;
      if (codigo === 5) {
        const handle = parseInt(valor, 16);
        if (lineas[i - 1] === '$HANDSEED') semilla = handle;
        else {
          assert.ok(!handles.has(handle), `handle duplicado: ${valor}`);
          handles.add(handle);
        }
      }
    }
    assert.ok(semilla > Math.max(...handles));
    assert.equal(escala, escalaNormalizada(r, 262 - 30, 150 - 45));
    assert.equal(escalaCajetin, `1:${escala}`);
  });
}

test('la geometría circular comparte el anillo y el segmento mojado', () => {
  const r = calcularCanal(casos.F);
  const g = geometria(r);
  assert.ok(g.interior.length >= 65);
  assert.equal(g.interior.length, g.exterior.length);
  assert.ok(Math.abs(g.agua[1][0] - g.agua[0][0] - r.T) < 1e-9);
  assert.ok(g.mojada.every(([, y]) => y >= -1e-9 && y <= r.y + 1e-9));
});

test('la geomembrana prolonga el perfil 0.50 m en cada corona', () => {
  const g = geometria(calcularCanal(casos.E));
  const [izquierda, derecha] = [g.perfilMembrana[0], g.perfilMembrana.at(-1)];
  assert.equal(g.exterior.length, 0);
  assert.deepEqual(izquierda, [g.corona[0][0] - 0.5, g.H]);
  assert.deepEqual(derecha, [g.corona[1][0] + 0.5, g.H]);
});
