const { planillaMuro, acerosMuroCsv } = require('../src/draw/acerosMuro');
const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcularVoladizo } = require('../src/calc/voladizo');
const { calcularArmado } = require('../src/calc/armado');
const { calcularGravedad } = require('../src/calc/gravedad');
const { calcularGavion } = require('../src/calc/gavion');
const { calcularCirculo, calcularTalud } = require('../src/calc/talud');
const { planoMuroDxf } = require('../src/draw/planosMuro');

const motores = { armado: calcularArmado, voladizo: calcularVoladizo, gravedad: calcularGravedad, gavion: calcularGavion,
  circulo: calcularCirculo, talud: calcularTalud };
const [, , archivo, carpeta = join(__dirname, 'salida', 'planos_muro')] = process.argv;
try {
  const casos = archivo ? JSON.parse(readFileSync(archivo, 'utf8')) :
    Object.entries({ ...require('./memorias_muro').casosVoladizo, ...require('./memorias_muro').casosArmado })
      .map(([id, datos]) => ({ id, tipo: id.split('-')[0], datos }));
  if (!Array.isArray(casos)) throw new Error('Se esperaba una lista de casos.');
  mkdirSync(carpeta, { recursive: true });
  for (const { id, tipo, datos, proyecto } of casos) {
    if (!Object.hasOwn(motores, tipo) || !id || /[/\\]/.test(id)) throw new Error('Tipo o identificador inválido.');
    const salida = motores[tipo](datos);
    if (!salida.ok) throw new Error(id + ' · ' + salida.errores.join(' '));
    const talud = tipo === 'talud' || tipo === 'circulo';
    const ruta = join(carpeta, id + (talud ? '-talud' : tipo === 'armado' ? '-armado' : '-muro'));
    const dxf = planoMuroDxf(tipo, { ...salida, entrada: datos }, { proyecto });
    writeFileSync(ruta + '.dxf', dxf);
    if (tipo === 'armado') {
      const filas = planillaMuro(datos, salida.resultado);
      if (filas) writeFileSync(ruta + '.csv', acerosMuroCsv(filas));
      else require('node:fs').rmSync(ruta + '.csv', { force: true });
    }
    if (talud) {
      const { xc, yc, R } = tipo === 'circulo' ? datos : salida.resultado;
      writeFileSync(ruta + '.json', JSON.stringify({ FS: salida.resultado.FS, xc, yc, R }) + '\n');
    }
  }
} catch (error) {
  console.error('No se pudo generar el plano.', error.message);
  process.exitCode = 1;
}
