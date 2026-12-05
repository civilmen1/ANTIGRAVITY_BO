const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const tema = readFileSync(join(__dirname, '../src/ui/tema.js'), 'utf8');
const colores = Object.fromEntries(
  Array.from(tema.matchAll(/^\s*(\w+):\s*'(#[0-9a-f]{6})',/gim), ([, nombre, hex]) => [nombre, hex]),
);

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
  ['aviso', ['papel'], 3],
];

for (const [texto, fondos, minimo] of pares) {
  for (const fondo of fondos) {
    test(`contraste WCAG de ${texto} sobre ${fondo}`, () => {
      assert.ok(colores[texto], `Falta el color ${texto}`);
      assert.ok(colores[fondo], `Falta el color ${fondo}`);
      const a = luminancia(colores[texto]);
      const b = luminancia(colores[fondo]);
      const contraste = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(contraste >= minimo, `Contraste ${contraste.toFixed(3)}:1, mínimo ${minimo}:1`);
    });
  }
}
