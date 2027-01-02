const assert = require('node:assert/strict');
const fs = require('node:fs');
const tablas = require('../../apps/frava-losa/src/calc/tablasMetodo3');
const { cargarPanel } = require('./panel');

(async () => {
  const bytes = fs.readFileSync(__dirname + '/salida/panel.wasm');
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)), []);
  const panel = await cargarPanel(bytes);
  for (let caso = 1; caso <= 9; caso++) {
    for (let la = 10; la <= 20; la++) {
      const { coeficientes } = panel({ la, lb: 20, caso, h: 150, cargaViva: 2 });
      const esperados = Object.values(tablas).flatMap(t => {
        const fila = t[la / 20];
        return [fila.a[caso - 1], fila.b[caso - 1]];
      });
      assert.deepEqual(Object.values(coeficientes), esperados, 'caso ' + caso + ', m = ' + la / 20);
    }
  }
  console.log('ok: 792 celdas de las tablas del método 3');
})();
