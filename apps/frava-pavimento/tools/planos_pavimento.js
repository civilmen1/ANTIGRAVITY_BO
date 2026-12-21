const fs = require('node:fs');
const path = require('node:path');
const { calcularFlexible } = require('../src/calc/flexible');
const { calcularRigido } = require('../src/calc/rigido');
const { planoPavimentoDxf } = require('../src/draw/planosPavimento');
const { civil3dPavimento } = require('../src/draw/civil3dPavimento');

try {
  const [archivo, carpeta] = process.argv.slice(2);
  if (!archivo || !carpeta) throw new Error('Uso: node tools/planos_pavimento.js entrada.json carpeta');
  const casos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  fs.mkdirSync(carpeta, { recursive: true });
  for (const { id, tipo, proyecto, via, datos } of casos) {
    if (!id || /[/\\]/.test(id)) throw new Error('Identificador de caso no válido.');
    if (tipo !== 'flexible' && tipo !== 'rigido') throw new Error('Indique pavimento flexible o rígido.');
    const calculo = tipo === 'flexible' ? calcularFlexible(datos) : calcularRigido(datos);
    if (!calculo.ok) throw new Error(id + ': ' + calculo.errores.join(' '));
    const caso = { tipo, via, entrada: datos, resultado: calculo.resultado };
    const dxf = planoPavimentoDxf(caso, { proyecto });
    fs.writeFileSync(path.join(carpeta, id + '-seccion.dxf'), dxf);
    fs.writeFileSync(path.join(carpeta, id + '-civil3d.csv'), civil3dPavimento(caso));
  }
} catch (error) {
  console.error('No se pudieron generar los planos:', error.message);
  process.exitCode = 1;
}
