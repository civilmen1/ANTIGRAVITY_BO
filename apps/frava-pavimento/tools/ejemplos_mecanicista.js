const { writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { planoPavimentoDxf, planoPavimentoHtml } = require('../src/draw/planosPavimento');
const { memoriaMecanicistaHtml } = require('../src/draw/memoriaMecanicista');
const { viaInicial } = require('../src/draw/vistasPavimento');

const d = inicial.mecanicista;
const ejemplos = {
  'dap06-1': d,
  cemento: { ...d, base: { h: 20, E: 6000, nu: .25, tratamiento: 'cemento' } },
  'sin-subbase': { ...d, carpeta: { ...d.carpeta, h: 36 }, subbase: null },
};
if (require.main === module) {
  const dir = process.argv[2] ?? join(__dirname, 'salida', 'mecanicista');
  mkdirSync(dir, { recursive: true });
  const via = Object.fromEntries(Object.entries(viaInicial).map(([k, v]) => [k, Number(v)]));
  for (const [id, datos] of Object.entries(ejemplos)) {
    const caso = { tipo: 'mecanicista', via, ...calcular('mecanicista', datos) };
    if (!caso.ok) throw new Error(caso.errores.join(' '));
    const nombre = join(dir, id);
    writeFileSync(nombre + '.json', JSON.stringify(datos, null, 2));
    writeFileSync(nombre + '.html', memoriaMecanicistaHtml(datos, caso.resultado, { via }));
    writeFileSync(nombre + '-plano.html', planoPavimentoHtml(caso));
    writeFileSync(nombre + '.dxf', planoPavimentoDxf(caso));
  }
}
module.exports = { ejemplos };
