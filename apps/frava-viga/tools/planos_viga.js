const fs = require('node:fs');
const path = require('node:path');
const { calcularFlexion } = require('../src/calc/flexion');
const { calcularCortante } = require('../src/calc/cortante');
const { armadoViga, acerosVigaCsv } = require('../src/draw/acerosViga');
const { planoVigaDxf } = require('../src/draw/planosViga');

try {
  const [, , entrada, carpeta] = process.argv;
  const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
  fs.mkdirSync(carpeta, { recursive: true });
  for (const { id, proyecto, luz, flexion, cortante } of casos) {
    if (!id || /[/\\]/.test(id)) throw new Error('El identificador de la viga no es válido.');
    const armado = armadoViga(luz, { entrada: flexion, ...calcularFlexion(flexion) },
      { entrada: cortante, ...calcularCortante(cortante) });
    fs.writeFileSync(path.join(carpeta, id + '-viga.dxf'), planoVigaDxf(armado, { proyecto }));
    fs.writeFileSync(path.join(carpeta, id + '-aceros.csv'), acerosVigaCsv(armado));
  }
} catch (error) {
  console.error('No se pudo generar el plano de la viga. ' + error.message);
  process.exitCode = 1;
}
