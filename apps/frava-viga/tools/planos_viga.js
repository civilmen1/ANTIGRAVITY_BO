const fs = require('node:fs');
const path = require('node:path');
const { calcularFlexion } = require('../src/calc/flexion');
const { calcularFlexionT } = require('../src/calc/flexionT');
const { calcularCortante } = require('../src/calc/cortante');
const { cortanteAlma, armadoViga, acerosVigaCsv } = require('../src/draw/acerosViga');
const { planoVigaDxf, planoVigaHtml } = require('../src/draw/planosViga');

try {
  const [, , entrada, carpeta = path.join(__dirname, 'salida', 'planos_viga')] = process.argv;
  const { inicialV2, calcular } = require('../src/ui/datos');
  const { armadoTorsion } = require('../src/draw/armadoTorsion');
  const casos = entrada ? JSON.parse(fs.readFileSync(entrada, 'utf8')) : [{ id: 'torsion', torsion: inicialV2.torsion }];
  fs.mkdirSync(carpeta, { recursive: true });
  for (const { id, proyecto, luz, flexion, flexionT, cortante, torsion } of casos) {
    if (!id || /[/\\]/.test(id)) throw new Error('El identificador de la viga no es válido.');
    let armado;
    if (torsion) {
      const caso = calcular('torsion', torsion);
      if (!caso.ok || !caso.resultado.armado) throw new Error([...caso.errores, ...caso.avisos].join(' '));
      armado = armadoTorsion(caso.entrada, caso.resultado);
      fs.writeFileSync(path.join(carpeta, id + '-viga.html'), planoVigaHtml(armado, { proyecto }));
    } else {
      const f = flexionT ? { entrada: flexionT, ...calcularFlexionT(flexionT) }
        : { entrada: flexion, ...calcularFlexion(flexion) };
      const entradaC = flexionT ? cortanteAlma(f, cortante) : cortante;
      armado = armadoViga(luz, f, { entrada: entradaC, ...calcularCortante(entradaC) });
    }
    fs.writeFileSync(path.join(carpeta, id + '-viga.dxf'), planoVigaDxf(armado, { proyecto }));
    fs.writeFileSync(path.join(carpeta, id + '-aceros.csv'), acerosVigaCsv(armado));
  }
} catch (error) {
  console.error('No se pudo generar el plano de la viga. ' + error.message);
  process.exitCode = 1;
}
