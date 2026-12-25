const test = require('node:test');
const assert = require('node:assert/strict');
const { A, obras } = require('./casosDxf');
const planos = require('../src/draw/planos');
const { esc } = require('../src/draw/controlDocumento');
const { calcularCanal } = require('../src/calc/canal');
const { laminaHtml } = require('../src/draw/seccion');
const { dxfLamina } = require('../src/draw/dxfLamina');
const { calcularResalto } = require('../src/calc/resalto');
const { calcularRemansoUI, INICIAL_REMANSO } = require('../src/ui/herramientas');
const { calcularRapida, calcularEscalonada } = require('../src/calc/rapidas');
const { calcularToma } = require('../src/calc/tomas');
const { calcularTransicion } = require('../src/calc/transiciones');
const { calcularDesarenador } = require('../src/calc/desarenador');
const { calcularPuenteCanal } = require('../src/calc/puenteCanal');
const { calcularSifon } = require('../src/calc/sifon');
const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
const { calcularTomaCanal, REFERENCIA_TOMA_CANAL } = require('../src/calc/tomaCanal');
const tomaLateral = calcularToma({ tipo: 'lateral', Q: 2.8, H: 1, Z: 0.10, M: 2.037,
  K: 0.85, Vr: 0.218, Vc: 1, anchoCanal: 1.30, azud: { L: 40, P: 3, Qcrecida: 400, dn: 2.5 } });
const rapida = calcularRapida({ Q: 4.46, b: 2.5, n: 0.015, S0: 0.27, y0: 0.69,
  dx: 0.7164, longitud: 22 * 0.7164, cotaInicio: 300, dn: 1 });

const casos = [
  ['Canal', calcularCanal(A)],
  ['Resalto', calcularResalto({ seccion: 'rectangular', dims: { b: 2 }, Q: 5, y1: .4 })],
  ['Remanso', calcularRemansoUI(INICIAL_REMANSO)],
  ['Rapida', rapida], ['Toma', tomaLateral],
  ['Transicion', calcularTransicion({ Q: 5, bf: 3, nf: .015, bc: 5, Zc: 1.5, S: .0005, n: .025, dh: .10, K: .20 })],
  ['Desarenador', calcularDesarenador({ Q: 1, rhoS: 2.43, llegada: { b: 1.1, z: 0.5, n: 0.025, S: 0.002 } })],
  ['PuenteCanal', calcularPuenteCanal({ Q: 0.8, b_canal: 1, Z: 1.5, S: 0.0005, n: 0.025, L_conducto: 25 })],
  ['Sifon', calcularSifon({ Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.3, Z5: 80.8,
    Z2: 80.1, Z1: 80.6, L: 80, cotaTerreno: 81.2, cotaCauce: 81.0, fondoBarril: 78.6 })],
  ['Alcantarilla', calcularAlcantarilla({ Q: 0.5, b: 0.8, zCanal: 1, n: 0.025, S: 0.0005,
    cotaA: 105.5, H: 1, anchoCamino: 6 })],
  ['TomaCanal', calcularTomaCanal(REFERENCIA_TOMA_CANAL)],

  ...obras.aforos.map(([r]) => ['Aforo', r]),
  ...[obras.tirolesa, obras.galeria, obras.galeriaCepis].map(r => ['Toma', r]),
  ...[obras.caida, obras.escalonada, calcularEscalonada({ ...obras.escalonada.entrada, alturaTotal: 5 })]
    .map(r => ['Rapida', r]),
];

for (const [i, [modulo, r]] of casos.entries()) {
  test(`A3 · ${i + 1} · ${r.tipo ?? modulo} · rótulos ISO y contenido dentro de cada ventana`, () => {
    const { html } = modulo === 'Canal' ? laminaHtml(r) : planos[`lamina${modulo}Html`](r);
    const dxf = modulo === 'Canal' ? dxfLamina(r).dxf : planos[`dxf${modulo}`](r);
    for (const [, h] of html.matchAll(/font-size="([^"]+)"/g)) assert.ok([2.5, 3.5, 5, 7, 10].includes(+h));
    const textos = [...html.matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*?font-size="([^"]+)"[^>]*>([^<]*)<\/text>/g)];
    for (const [, , , , valor] of textos) assert.doesNotMatch(valor, /cotejo|_/i);
    const filas = textos.filter(([, x, y]) => ['292', '404'].includes(x) && +y >= 36 && +y < 125);
    assert.ok(filas.length);
    for (const [, , , h, valor] of filas) {
      assert.equal(+h, 2.5, valor);
      assert.doesNotMatch(valor, /ALTURA DE MURO/);
    }
    const notasSvg = textos.filter(([, x, y]) => x === '16' && +y >= 246).map(t => t[4]);
    const notasDxf = [], filasDxf = [];
    for (const [, registro] of dxf.matchAll(/^  0\nTEXT\n([^]*?)(?=^  0\n)/gm)) {
      const valor = registro.match(/^  1\n(.*)$/m)?.[1];
      if (!valor) continue;
      assert.doesNotMatch(valor, /cotejo|_/i);
      if (!registro.includes(' 67\n1\n')) continue;
      const x = +registro.match(/^ 10\n(.*)$/m)[1], y = +registro.match(/^ 20\n(.*)$/m)[1];
      if (x === 6 && y <= 40) notasDxf.push(esc(valor.replaceAll('^ ', '^')));
      if ([282, 394].includes(x) && y <= 251 && y > 162) {
        assert.equal(+registro.match(/^ 40\n(.*)$/m)[1], 2.5, valor);
        filasDxf.push(esc(valor));
      }
    }
    assert.deepEqual(notasDxf, notasSvg);
    assert.deepEqual(filasDxf.sort(), filas.map(t => t[4]).sort());
    const notas = notasSvg.join('\n')
      .split(/(?:\n| {4})(?=\d+\. )/);
    assert.ok(notas.length >= 2);
    const contenido = notas.map((n, i) => {
      assert.ok(n.startsWith(`${i + 1}. `), n);
      return n.slice(n.indexOf(' ') + 1).toLowerCase().replace(/[^a-záéíóúñ0-9]+/g, ' ').trim();
    });
    contenido.forEach((n, j) => assert.ok(!contenido.some((otra, k) => j !== k && otra.includes(n)), n));
    const vistas = [...html.matchAll(/<g data-vista="([^"]+)"><g aria-label="\1">([^]*?)<\/g><\/g>/g)];
    assert.ok(vistas.length >= 3);
    assert.equal(vistas.filter(([, titulo]) => titulo === 'VISTA ISOMÉTRICA').length, 1);
    const ventanas = dxf.split(/^  0\nVIEWPORT\n/m).slice(2);
    assert.equal(ventanas.length, vistas.length);
    vistas.forEach(([, titulo, svg], j) => {
      assert.ok(svg.includes(`font-size="3.5">${titulo}</text>`));
      assert.match(svg, />(Esc\. (H )?1:\d+|Sin escala)/);
      const campo = codigo => Number(ventanas[j].match(new RegExp('^ ' + codigo + '\\n([^\\n]+)', 'm'))[1]);
      const cx = campo(10) + 10, cy = 287 - campo(20);
      const ancho = campo(40), alto = campo(41);
      const dentro = (x, y) => assert.ok(Math.abs(x - cx) <= ancho / 2 + .01 && Math.abs(y - cy) <= alto / 2 + .01,
        `${titulo} · ${x}, ${y} fuera de ${ancho} × ${alto}`);
      for (const [, puntos] of svg.matchAll(/(?:points|d)="([^"]+)"/g)) {
        for (const [, x, y] of puntos.matchAll(/([-\d.]+),([-\d.]+)/g)) dentro(+x, +y);
      }
      const cajas = [];
      for (const [, x, y, ancla, h, giro, texto] of svg.matchAll(/<text x="([^"]+)" y="([^"]+)" text-anchor="([^"]+)" font-size="([^"]+)"[^>]*?(?:transform="rotate\(([-\d.]+) [^"]+\)")?>([^<]+)<\/text>/g)) {
        const w = [...texto].reduce((s, c) => s + (/[ il.,]/.test(c) ? .28 : .58) * h, 0);
        const a = ancla === 'middle' ? -w / 2 : ancla === 'end' ? -w : 0;
        const angulo = (giro || 0) * Math.PI / 180;
        const extremos = [];
        for (const u of [a, a + w]) for (const v of [-h, .25 * h]) {
          const punto = [+x + u * Math.cos(angulo) - v * Math.sin(angulo), +y + u * Math.sin(angulo) + v * Math.cos(angulo)];
          dentro(...punto);
          extremos.push(punto);
        }
        cajas.push([0, 1].map(k => [Math.min(...extremos.map(p => p[k])), Math.max(...extremos.map(p => p[k]))]));
      }
      for (const [, puntos] of svg.matchAll(/<polyline data-directriz="true" points="([^"]+)"/g)) {
        const vertices = puntos.split(' ').map(p => p.split(',').map(Number));
        assert.ok([2, 3].includes(vertices.length));
        assert.ok([vertices[0], vertices.at(-1)].some(p => cajas.some(caja =>
          caja.every(([min, max], k) => p[k] >= min - 3 && p[k] <= max + 3))), titulo + ' · ' + puntos);
      }
    });
  });
}
