const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcularPanel } = require('../src/calc/panel');
const { armadoLosa, acerosLosaCsv } = require('../src/draw/acerosLosa');
const { planoLosaDxf } = require('../src/draw/planosLosa');

try {
  const [archivo, carpeta] = process.argv.slice(2);
  if (!archivo || !carpeta) throw new Error('Uso: node tools/planos_losa.js entrada.json carpeta');
  const casos = JSON.parse(readFileSync(archivo, 'utf8'));
  if (!Array.isArray(casos)) throw new Error('Se esperaba una lista de paneles.');
  mkdirSync(carpeta, { recursive: true });
  for (const { id, proyecto, panel, extensionSuperior } of casos) {
    if (!id || /[/\\]/.test(id)) throw new Error('Identificador de panel inválido.');
    const modelo = armadoLosa({ ...calcularPanel(panel ?? {}), entrada: panel }, extensionSuperior);
    writeFileSync(join(carpeta, id + '-losa.dxf'), planoLosaDxf(modelo, { proyecto }));
    writeFileSync(join(carpeta, id + '-aceros.csv'), acerosLosaCsv(modelo));
  }
} catch (error) {
  console.error('No se pudo generar la lámina: ' + error.message);
  process.exitCode = 1;
}
