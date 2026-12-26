const fs = require('node:fs');
const path = require('node:path');
const { calcularFlexion } = require('../src/calc/flexion');
const { calcularFlexionT } = require('../src/calc/flexionT');
const { calcularCortante } = require('../src/calc/cortante');
const { cortanteAlma, armadoViga, acerosVigaCsv } = require('../src/draw/acerosViga');
const { planoVigaDxf } = require('../src/draw/planosViga');

try {
  const [, , entrada, carpeta] = process.argv;
  const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
  fs.mkdirSync(carpeta, { recursive: true });
  for (const { id, proyecto, luz, flexion, flexionT, cortante } of casos) {
    if (!id || /[/\\]/.test(id)) throw new Error('El identificador de la viga no es válido.');
    const f = flexionT ? { entrada: flexionT, ...calcularFlexionT(flexionT) }
      : { entrada: flexion, ...calcularFlexion(flexion) };
    const entradaC = flexionT ? cortanteAlma(f, cortante) : cortante;
    const armado = armadoViga(luz, f, { entrada: entradaC, ...calcularCortante(entradaC) });
    fs.writeFileSync(path.join(carpeta, id + '-viga.dxf'), planoVigaDxf(armado, { proyecto }));
    fs.writeFileSync(path.join(carpeta, id + '-aceros.csv'), acerosVigaCsv(armado));
  }
} catch (error) {
  console.error('No se pudo generar el plano de la viga. ' + error.message);
  process.exitCode = 1;
}
