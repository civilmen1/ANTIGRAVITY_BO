const fs = require('node:fs');
const path = require('node:path');
const { calcularFlexible } = require('../src/calc/flexible');
const { calcularRigido } = require('../src/calc/rigido');
const { planoPavimentoDxf } = require('../src/draw/planosPavimento');
const { civil3dPavimento } = require('../src/draw/civil3dPavimento');

const { calcularJuntasPlano, planillaJuntas } = require('../src/draw/planillaJuntas');
const { planoJuntasDxf } = require('../src/draw/planoJuntas');

try {
  const [archivo, carpeta] = process.argv.slice(2);
  if (!archivo || !carpeta) throw new Error('Uso: node tools/planos_pavimento.js entrada.json carpeta');
  const casos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  fs.mkdirSync(carpeta, { recursive: true });
  for (const entrada of Array.isArray(casos) ? casos : [casos]) {
    const { id, tipo, proyecto, via, datos } = entrada;
    if (!id || /[/\\]/.test(id)) throw new Error('Identificador de caso no válido.');
    if (tipo === 'juntas') {
      const { ok, errores, resultado } = calcularJuntasPlano(entrada);
      if (!ok) throw new Error(id + ': ' + errores.join(' '));
      const base = path.join(carpeta, id + '-juntas');
      fs.writeFileSync(base + '.dxf', planoJuntasDxf(resultado, { proyecto }));
      fs.writeFileSync(base + '.csv', planillaJuntas(resultado));
      continue;
    }
    if (tipo !== 'flexible' && tipo !== 'rigido') throw new Error('Indique pavimento flexible, rígido o juntas.');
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
