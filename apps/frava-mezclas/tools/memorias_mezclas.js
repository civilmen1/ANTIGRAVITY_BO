const fs = require('node:fs');
const path = require('node:path');
const { ejemplo, calcularObra } = require('../src/ui/datos');
const { documentoMezclas } = require('../src/draw/documentoMezclas');
const { planilla } = require('../src/draw/filas');

const dir = path.join(__dirname, 'salida', 'memorias_mezclas');
fs.mkdirSync(dir, { recursive: true });
for (const [id, cambios] of Object.entries({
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
