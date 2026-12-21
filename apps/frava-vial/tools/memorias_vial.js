const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { DG14, EJ53, LLUVIA } = require('../src/ui/datos');
const { calcularCajonHidraulica } = require('../src/calc/cajonHidraulica');
const { calcularCuneta } = require('../src/calc/cuneta');
const { memoriaCajonHtml } = require('../src/draw/memoriaCajon');
const { memoriaCunetaHtml } = require('../src/draw/memoriaCuneta');

const { Q, ...geometria } = EJ53;
const casos = {
  'cajon-dg14': DG14,
  'cajon-sobrevertido': { ...DG14, B: 2, D: 2, Q: 12, fClima: 1.15, L: 15, S: 0.01,
    TW: 0.8, cotaEntrada: 3800, cotaCorona: 3803, longitudCorona: 80, Cr: 3, kt: 1, HWadm: 2.6, vAdm: 4.5 },
  'cajon-salida': { ...DG14, TW: 2, S: 0.001 },
  'cuneta-racional': { ...geometria, ...LLUVIA, fClima: 1.2 },
  'cuneta-desborda': { ...EJ53, h: 0.03 },
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_vial');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, entrada] of Object.entries(casos)) {
    const tipo = id.split('-')[0];
    const [calcular, memoria] = tipo === 'cajon'
      ? [calcularCajonHidraulica, memoriaCajonHtml] : [calcularCuneta, memoriaCunetaHtml];
    const { ok, errores, resultado } = calcular(entrada);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    writeFileSync(join(carpeta, id + '.html'), memoria(entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos };
