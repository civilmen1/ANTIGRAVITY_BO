const test = require('node:test');
const assert = require('node:assert/strict');
const { obras } = require('./casosDxf');
const planos = require('../src/draw/planos');
const { calcularEscalonada } = require('../src/calc/rapidas');

const casos = [
  ...obras.aforos.map(([r]) => ['Aforo', r]),
  ...[obras.tirolesa, obras.galeria, obras.galeriaCepis].map(r => ['Toma', r]),
  ...[obras.caida, obras.escalonada, calcularEscalonada({ ...obras.escalonada.entrada, alturaTotal: 5 })]
    .map(r => ['Rapida', r]),
];

for (const [i, [modulo, r]] of casos.entries()) {
  test(`A3 · ${i + 1} · ${r.tipo} · rótulos ISO y contenido dentro de cada ventana`, () => {
    const { html } = planos[`lamina${modulo}Html`](r);
    const dxf = planos[`dxf${modulo}`](r);
    for (const [, h] of html.matchAll(/font-size="([^"]+)"/g)) assert.ok([2.5, 3.5, 5, 7, 10].includes(+h));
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
      for (const [, x, y, ancla, h, giro, texto] of svg.matchAll(/<text x="([^"]+)" y="([^"]+)" text-anchor="([^"]+)" font-size="([^"]+)"[^>]*?(?:transform="rotate\(([-\d.]+) [^"]+\)")?>([^<]+)<\/text>/g)) {
        const w = [...texto].reduce((s, c) => s + (/[ il.,]/.test(c) ? .28 : .58) * h, 0);
        const a = ancla === 'middle' ? -w / 2 : ancla === 'end' ? -w : 0;
        const angulo = (giro || 0) * Math.PI / 180;
        for (const u of [a, a + w]) for (const v of [-h, .25 * h]) {
          dentro(+x + u * Math.cos(angulo) - v * Math.sin(angulo), +y + u * Math.sin(angulo) + v * Math.cos(angulo));
        }
      }
    });
  });
}
