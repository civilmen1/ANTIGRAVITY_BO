const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { planoColumnaDxf } = require('../src/draw/planosColumna');
const { acerosCsv } = require('../src/draw/acerosColumna');
const { esAxial, materialesCsv } = require('../src/draw/materialesAxial');

const { calcular, inicial } = require('../src/ui/datos');
const { planoNudoHtml, planoNudoDxf, acerosNudoCsv } = require('../src/draw/planosNudo');

try {
  const [entrada, carpeta = join(__dirname, 'salida', 'planos_columna')] = process.argv.slice(2);
  const casos = entrada ? JSON.parse(readFileSync(entrada, 'utf8')) : [
    { id: 'nudo-interior', tipo: 'nudo', datos: inicial.nudo },
    { id: 'nudo-extremo', tipo: 'nudo', datos: { ...inicial.nudo, nVigas: 1, nTrans: 1, columnaSuperior: false } },
  ];
  mkdirSync(carpeta, { recursive: true });
  for (const caso of casos) {
    if (!caso.id || /[/\\]/.test(caso.id)) throw new Error('Identificador de caso no válido.');
    if (caso.tipo === 'nudo') {
      const { armado, ...datos } = caso.datos ?? caso.entrada;
      const nudo = calcular('nudo', { ...datos, ...armado });
      if (!nudo.ok) throw new Error(nudo.errores.join(' '));
      const meta = { proyecto: caso.proyecto };
      writeFileSync(join(carpeta, caso.id + '-columna.dxf'), planoNudoDxf(nudo, meta));
      writeFileSync(join(carpeta, caso.id + '-columna.html'), planoNudoHtml(nudo, meta));
      if (nudo.resultado.cumplePaso) writeFileSync(join(carpeta, caso.id + '-aceros.csv'), acerosNudoCsv(nudo));
      continue;
    }
    const dxf = planoColumnaDxf(caso);
    writeFileSync(join(carpeta, caso.id + '-columna.dxf'), dxf);
    if (esAxial(caso.tipo)) writeFileSync(join(carpeta, caso.id + '-materiales.csv'), materialesCsv(caso));
    else writeFileSync(join(carpeta, caso.id + '-aceros.csv'), acerosCsv(caso));
  }
} catch (error) {
  console.error('No se pudo generar la entrega de columna. ' + error.message);
  process.exitCode = 1;
}
