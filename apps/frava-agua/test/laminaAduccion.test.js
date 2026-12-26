const assert = require('node:assert/strict');
const test = require('node:test');
const { calcularAduccion } = require('../src/calc/aduccion');
const { particionar, laminaAduccionHtml, dxfAduccion, dibujoHoja } = require('../src/draw/laminaAduccion');
const { vista3dAduccion } = require('../src/draw/vista3dAduccion');
const { progresiva, formatoBO } = require('../src/draw/perfilAduccion');
const { ESCALAS } = require('../../frava-canal/src/draw/laminaA3');
const { casos } = require('../tools/casos_agua');

for (const [caso, entrada] of Object.entries(casos)) {
  const r = calcularAduccion(entrada);
  test(`lámina de aducción: ${caso}`, () => {
    assert.ok(r.ok, r.errores.join('\n'));
    const { html, hojas } = laminaAduccionHtml(r);
    assert.deepEqual(hojas, particionar(r));
    assert.ok(hojas.length <= 8);
    assert.equal(hojas.length, (html.match(/<section>/g) ?? []).length);
    assert.equal(hojas[0].desde, entrada.perfil[0][0]);
    assert.equal(hojas.at(-1).hasta, entrada.perfil.at(-1)[0]);
    assert.ok(Math.abs(hojas.reduce((suma, h) => suma + h.longitud, 0)
      - (hojas.at(-1).hasta - hojas[0].desde)) < 1e-8);
    assert.doesNotMatch(html, /preliminar|El desnivel requiere reducirla para encajar/i);
    const svg = vista3dAduccion(r);
    const paginas = html.split('<section>').slice(1);
    const encontrados = { CRP: 0, VA: 0, VP: 0 };
    hojas.forEach((h, i) => {
      if (i) assert.equal(h.desde, hojas[i - 1].hasta);
      assert.ok(h.escalaH >= 1000 && ESCALAS.includes(h.escalaH));
      assert.ok(ESCALAS.includes(h.escalaV));
      assert.ok(h.exageracion >= 5 && h.exageracion <= 20, `Hoja ${h.numero}: ${h.exageracion}×`);
      assert.equal(h.exageracion, hojas[0].exageracion);
      const exageracion = `Exageración vertical ≈ ${h.exageracion.toFixed(1)}×`;
      assert.ok(paginas[i].includes(exageracion));
      assert.ok(svg.includes(exageracion));
      const cajetin = new RegExp(`HOJA ${h.numero} DE ${hojas.length}`);
      assert.match(paginas[i], cajetin);
      assert.match(dxfAduccion(r, {}, h.numero), cajetin);
      const { grupo, guitarra } = dibujoHoja(r, h, hojas.length);
      const alturas = [...new Set(guitarra.map(c => c.arriba))];
      assert.equal(alturas.length, 8);
      alturas.slice(1).forEach((y, j) => assert.equal(y - alturas[j], 5));
      const [cx, cy] = grupo.centro;
      for (const [x, y] of grupo.trazos.flatMap((t) => t.puntos)) {
        assert.ok(Math.abs(x - cx) <= grupo.ancho / 2 + 1e-8);
        assert.ok(Math.abs(y - cy) <= grupo.alto / 2 + 1e-8);
      }
      for (const [j, a] of guitarra.entries()) {
        for (const b of guitarra.slice(j + 1)) {
          assert.ok(a.derecha <= b.izquierda || b.derecha <= a.izquierda
            || a.abajo <= b.arriba || b.abajo <= a.arriba, `${a.valor} · ${b.valor}`);
        }
      }
      const perfiles = grupo.trazos.filter(({ capa }) =>
        ['C-CANL-SECT', 'C-TOPO-EXST', 'C-CANL-AGUA'].includes(capa));
      for (const { p: [x, y], valor, giro } of grupo.rotulos) {
        if (!/^(CRP-|V[AP] Ø)/.test(valor)) continue;
        const ancho = [...valor].reduce((suma, letra) => suma + (/[., ]/.test(letra) ? 0.65 : 1.6), 0);
        const [izq, der, inferior, superior] = giro === 90
          ? [x - 3, x + 1, y - 0.6, y + ancho * 1.2] : [x - ancho / 2, x + ancho / 2, y - 0.6, y + 2.5];
        for (const { puntos } of perfiles) {
          for (let j = 1; j < puntos.length; j++) {
            const [[a, c], [b, d]] = [puntos[j - 1], puntos[j]];
            const desde = Math.max(a, izq), hasta = Math.min(b, der);
            if (desde > hasta) continue;
            const cotas = a === b ? [c, d] : [desde, hasta].map((u) => c + (d - c) * (u - a) / (b - a));
            assert.ok(Math.max(...cotas) < inferior || Math.min(...cotas) > superior, `${caso} AD-${h.numero}: ${valor}`);
          }
        }
      }
      const rotulos = new Set(grupo.rotulos.map((t) => t.valor));
      for (const [tipo, lista] of [['CRP', r.camaras], ['VA', r.valvulasAire], ['VP', r.purgas]]) {
        lista.forEach((p, j) => {
          if (!(p.x >= h.desde && p.x < h.hasta)) return;
          const esperado = tipo === 'CRP' ? `CRP-${j + 1} · ${progresiva(p.x)} · ${formatoBO(p.cota)} m`
            : `${tipo} Ø${formatoBO(p.D * 1000)} mm · ${progresiva(p.x)}`;
          assert.ok(rotulos.has(esperado), esperado);
          assert.ok(guitarra.some((v) => v.prog === p.x));
          encontrados[tipo]++;
        });
      }
    });
    assert.deepEqual(encontrados, { CRP: r.camaras.length, VA: r.valvulasAire.length, VP: r.purgas.length });
    if (caso === 'largo') {
      assert.equal(r.camaras.length, 3);
      assert.ok(html.includes("estática = 156.00 m"));
    }
    if (caso === 'corto') {
      assert.equal(r.camaras.length, 0);
      assert.ok(r.valvulasAire.length && r.purgas.length);
    }
    if (caso === 'diametros') assert.equal(r.tramos.length, 2);
    assert.notEqual(svg, vista3dAduccion(r, { giro: 0, elevacion: 10 }));
    assert.match(vista3dAduccion(r, { zoom: 2 }), /viewBox="130 70 260 140"/);
  });
}

test('AD-02: llamadas de accesorios cortas y progresivas con separación', () => {
  const r = calcularAduccion(casos.largo);
  const hojas = particionar(r);
  const { grupo, guitarra } = dibujoHoja(r, hojas[1], hojas.length);
  const guias = grupo.trazos.filter((t) => t.capa === 'C-CANL-REVS' && t.puntos.length === 2);
  assert.ok(guias.length > 0);
  for (const { puntos: [[x1, y1], [x2, y2]] } of guias) {
    assert.equal(x1, x2);
    assert.ok(y2 > y1 && y2 - y1 <= 5);
  }
  const rotados = grupo.rotulos.filter(({ giro, valor }) => giro === 90 && /^(CRP-|V[AP] Ø)/.test(valor));
  assert.ok(rotados.length > 0);
  for (const { p: [x, y], valor } of rotados) {
    const ancho = [...valor].reduce((suma, letra) => suma + (/[., ]/.test(letra) ? 0.65 : 1.6), 0);
    for (const { puntos: [[u, abajo], [, arriba]] } of guias) {
      assert.ok(u < x - 3 || u > x + 1 || arriba < y - 0.6 || abajo > y + ancho * 1.2, valor);
    }
  }
  const progresivas = ['0+520,00', '0+600,00'].map((valor) => guitarra.find((g) => g.valor === valor));
  assert.ok(progresivas.every(Boolean));
  const [a, b] = progresivas;
  assert.ok(b.izquierda - a.derecha >= 3);
});
