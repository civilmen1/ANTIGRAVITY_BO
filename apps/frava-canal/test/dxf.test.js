const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { dxfLamina } = require('../src/draw/dxfLamina');
const { dxfSeccion, geometria, laminaHtml, svgSeccion } = require('../src/draw/seccion');
const { meta: { centinelas } } = require('../src/draw/plantillaLamina');
const { memoriaHtml } = require('../src/draw/memoria');
const { textoEscala } = require('../src/draw/laminaA3');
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
    const espejo = caso === 'B' ? `T = ${(3 + 2 * 2 * r.y).toFixed(2)}`
      : caso === 'I' ? 'T = 1.80' : `T = ${r.T.toFixed(2)}`;
    const corona = caso === 'B' ? 'Tc = 14.00'
      : caso === 'I' ? `Tc = ${(2 * Math.sqrt(2 * r.p * r.H)).toFixed(2)}` : `Tc = ${r.Tcorona.toFixed(2)}`;
    const pantalla = svgSeccion(r);
    if (caso === 'F') {
      assert.ok(pantalla.includes(espejo));
      assert.doesNotMatch(pantalla, /Tc =/);
    } else {
      assert.ok(pantalla.includes(corona));
      assert.doesNotMatch(pantalla, /\bT =/);
    }
    const contenido = `SECCIÓN TÍPICA DE CANAL ${caso === 'I' ? 'parabólico' : r.seccion} · ${r.revestimiento.nombre}`.toUpperCase();
    for (const lamina of [dxf, html]) {
      assert.doesNotMatch(lamina, /app 01 de 10/);
      assert.match(lamina, /HOJA 1 DE 1/);
      assert.ok(lamina.includes(contenido));
      for (const rotulo of ['VISTA ISOMÉTRICA', 'PLANTA', 'CORTE A–A', 'CORTE B–B', 'Altura de muro']) {
        assert.ok(lamina.includes(rotulo), rotulo);
      }
      for (const { altura } of r.muros) assert.ok(lamina.includes(`H muro = ${altura.toFixed(2)} m`));
      assert.doesNotMatch(lamina, /\b(?:undefined|NaN|null)\b/);
      assert.ok(lamina.includes(espejo));
      if (caso === 'F') assert.doesNotMatch(lamina, /Tc =/);
      else assert.ok(lamina.includes(corona));
      if (['A', 'C', 'F', 'I'].includes(caso)) assert.match(lamina, /DETALLE DE JUNTA/);
      else assert.doesNotMatch(lamina, /DETALLE DE JUNTA|sello elastom/);
      if (['E', 'F'].includes(caso)) assert.doesNotMatch(lamina, /\bb =/);
      if (caso === 'I') {
        assert.doesNotMatch(lamina, /\bb =|1 :/);
        assert.match(lamina, /x² = 2p·y, p = /);
        assert.match(lamina, /Parámetro p/);
      }
      if (caso === 'F') assert.match(lamina, /Ø D/);
      if (entrada.revestimiento === 'tierra') {
        assert.doesNotMatch(lamina, /DETALLE DE JUNTA|sello elastom|revestimiento e/);
        assert.ok(lamina.includes('Canal en tierra sin revestimiento: perfilar y compactar taludes y fondo.'));
        assert.ok(lamina.includes('Sin juntas de contracción.'));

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
    let capa;
    for (let i = 0; i + 1 < lineas.length; i += 2) {
      const codigo = Number(lineas[i]);
      const valor = lineas[i + 1];
      if (codigo === 0) tipo = valor;
      if (codigo === 8) capa = valor;
      if (codigo === 1 && (valor === espejo || valor === corona)) {
        assert.equal(tipo, 'TEXT');
        assert.equal(capa, 'C-ANNO-DIMS');
      }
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
    assert.equal(escalaCajetin, textoEscala(escala));
    assert.equal([...dxf.matchAll(/^  0\nVIEWPORT$/gm)].length,
      [...html.matchAll(/<g aria-label="/g)].length + 1);
    assert.match(dxf, /  0\nHATCH\n(?:(?!  0\n)[^\n]*\n)*?  8\nC-ANNO-ISOM\n/);
    assert.match(dxf, /  0\nLAYER\n(?:(?!  0\n)[^\n]*\n)*?  2\nC-ANNO-ISOM\n/);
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

test('el perfil parabólico desplaza el exterior en la normal y recorta el agua al tirante', () => {
  const r = calcularCanal(casos.I);
  const g = geometria(r);
  assert.ok(g.interior.length >= 65);
  assert.equal(g.interior.length, g.exterior.length);
  for (const [i, [x, y]] of g.interior.entries()) {
    const [xe, ye] = g.exterior[i];
    assert.ok(Math.abs(Math.hypot(xe - x, ye - y) - g.e) < 1e-9);
    assert.ok(Math.abs(xe - x + (ye - y) * x / r.p) < 1e-9);
  }
  assert.ok(g.mojada.every(([, y]) => y >= 0 && y <= r.y));
  assert.ok(Math.abs(g.agua[1][0] - g.agua[0][0] - r.T) < 1e-9);
});

test('la sección usa el escape HTML compartido', () => {
  const { readFileSync } = require('node:fs');
  const fuente = readFileSync(require.resolve('../src/draw/seccion'), 'utf8');
  assert.match(fuente, /\{ esc \} = require\('\.\/controlDocumento'\)/);
  assert.doesNotMatch(fuente, /\b(?:function|const|let|var)\s+esc\b/);
});

test('el cajetín DXF guarda hoja, revisión y versión como atributos', () => {
  const revisiones = ['Emisión inicial', 'Ajuste intermedio', 'M'.repeat(61)]
    .map((motivo, rev) => ({ rev, fecha: '04/12/2026', motivo }));
  const r = calcularCanal(casos.A);
  for (const [meta, hoja, revision, version] of [
    [{ revision: 2, revisiones, hoja: 2, hojas: 3, version: '1.2.3' }, 'HOJA 2 DE 3', '2', 'FRAVA Canal v1.2.3'],
    [{ hoja: 5, hojas: 3, revision: -1 }, 'HOJA 1 DE 1', '0', 'FRAVA Canal vs/v'],
    [{ hoja: NaN, hojas: NaN, revision: NaN }, 'HOJA 1 DE 1', '0', 'FRAVA Canal vs/v'],
  ]) {
    const { dxf } = dxfLamina(r, meta);
    const atributos = new Map([...dxf.matchAll(/^  0\nATTRIB\n((?:(?!  0\n)[^\n]*\n)*)/gm)]
      .map(([, datos]) => [datos.match(/^  2\n([^\n]+)/m)[1], datos.match(/^  1\n([^\n]*)/m)[1]]));
    assert.equal(atributos.get('HOJA'), hoja);
    assert.equal(atributos.get('REV'), revision);
    assert.equal(atributos.get('VERSION'), version);
    assert.doesNotMatch(dxf, /NaN|undefined|app 01 de 10/);
    if (meta.revisiones) {
      assert.match(dxf, /M{60}\n[\s\S]*Ajuste intermedio[\s\S]*Emisión inicial/);
      assert.doesNotMatch(dxf, /M{61}/);
    }
  }
});

test('La salida para PDF y SVG conserva el contenido anterior al cambio de color DXF', () => {
  const meta = { fecha: '04/12/2026' };
  const html = laminaHtml(calcularCanal(casos.A), meta).html;
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    '72686059c081c5cb38ed04773151ec2af0253d113316a926d57a0f699ef8517d');
});
