const fs = require('node:fs');
const path = require('node:path');
const { ejemplo, calcularObra } = require('../src/ui/datos');
const { documentoMezclas } = require('../src/draw/documentoMezclas');
const { planilla } = require('../src/draw/filas');

const dir = path.join(__dirname, 'salida', 'memorias_mezclas');
fs.mkdirSync(dir, { recursive: true });
for (const [id, cambios] of Object.entries({
  hielo: { fc: 31, aireIncorporado: 'extrema', exposicion: { F: 'F3', C: 'C1' }, ensayo: { aire: 6 },
    cementante: { puzolana: 20, escoria: 15, humo: 5 },
    cloruros: { cemento: .02, agua: 300, arena: .01, grava: .005, aditivo: .01 },
    pruebas: [ { ac: .45, resistencia: 36, asentamiento: 90, aire: 6, probetas: 2, diametro: 150 },
      { ac: .4, resistencia: 42, asentamiento: 85, aire: 5.5, probetas: 3, diametro: 100 },
      { ac: .35, resistencia: 49, asentamiento: 80, aire: 6.2, probetas: 2, diametro: 150 } ] },
  sulfatos: { fc: 31, exposicion: { S: 'S2', C: 'C1' }, cementante: { tipo: 'IP', expansion6: .04 },
    cloruros: { ensayo: .12 } },
  'aire-bajo': { fc: 31, aireIncorporado: 'extrema', exposicion: { F: 'F3' }, ensayo: { ac: .42, aire: 1 },
    cementante: { puzolana: 0, escoria: 0, humo: 0 } },
  h21: {}, durabilidad: { exposicion: { C: 'C1' } }, h35: { fc: 35 },
  'no-cumple': { exposicion: { S: 'S2' } }, catalogo: {},
})) {
  const nombre = path.join(dir, 'mezcla-' + id);
  const multiple = id === 'catalogo';
  const { casos, ok, errores } = calcularObra(multiple ? 'catalogo' : 'diseno', { ...ejemplo, ...cambios });
  if (!ok) throw new Error(errores.join(' '));
  const { entrada, resultado } = casos[0];
  if (!multiple) fs.writeFileSync(nombre + '.json', JSON.stringify({ tipo: 'mezcla', entrada, resultado }, null, 2));
  fs.writeFileSync(nombre + '.html', documentoMezclas(casos, { fecha: new Date().toLocaleDateString('es-BO') }));
  fs.writeFileSync(nombre + (multiple ? '.csv' : '-dosificacion.csv'), planilla(casos));
}
