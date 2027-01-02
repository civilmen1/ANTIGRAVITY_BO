const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const tema = readFileSync(join(__dirname, '../src/ui/tema.js'), 'utf8');
const paletas = Object.fromEntries(Array.from(tema.matchAll(/const (light|dark) = \{([^}]+)\}/g),
  ([, modo, cuerpo]) => [modo, Object.fromEntries(
    Array.from(cuerpo.matchAll(/^\s*(\w+):\s*'(#[0-9a-f]{6})',/gim), ([, nombre, hex]) => [nombre, hex]),
  )],
));

test('las dos paletas ofrecen los mismos colores', () => {
  assert.deepEqual(Object.keys(paletas.dark).sort(), Object.keys(paletas.light).sort());
});

function luminancia(hex) {
  const [rojo, verde, azul] = hex.slice(1).match(/../g).map((canal) => {
    const srgb = parseInt(canal, 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rojo + 0.7152 * verde + 0.0722 * azul;
}

const pares = [
  ['tinta', ['papel', 'papel2', 'aguaClara', 'blanco'], 4.5],
  ['gris', ['papel', 'papel2', 'blanco'], 4.5],
  ['papel', ['tinta'], 4.5],
  ['blanco', ['agua', 'ok', 'mal', 'obra'], 4.5],
  ['aviso', ['papel', 'papel2', 'blanco'], 4.5],
  ['sobreAcento', ['agua', 'ok', 'mal', 'aviso'], 4.5],
  ['agua', ['papel', 'papel2', 'aguaClara', 'blanco'], 4.5],
  ['ok', ['papel', 'papel2', 'blanco'], 4.5],
  ['mal', ['papel', 'papel2', 'blanco'], 4.5],
];

for (const modo of ['light', 'dark']) {
  const colores = paletas[modo];
  for (const [texto, fondos, minimo] of pares) {
    for (const fondo of fondos) {
      test(`contraste WCAG en ${modo} de ${texto} sobre ${fondo}`, () => {
        assert.ok(colores[texto], `Falta el color ${texto}`);
        assert.ok(colores[fondo], `Falta el color ${fondo}`);
        const a = luminancia(colores[texto]);
        const b = luminancia(colores[fondo]);
        const contraste = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        assert.ok(contraste >= minimo, `Contraste ${contraste.toFixed(3)}:1, mínimo ${minimo}:1`);
      });
    }
  }
}
