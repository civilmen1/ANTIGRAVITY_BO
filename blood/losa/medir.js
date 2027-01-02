const fs = require('node:fs');
const { calcularPanel } = require('../../apps/frava-losa/src/calc/panel');
const { cargarPanel } = require('./panel');

const entradas = Array.from({ length: 9 }, (_, i) => ({
  caso: i + 1, la: 3.37, lb: 5.1, h: 150, cargaViva: 12,
}));

function medir(calcular, cantidad) {
  let suma = 0;
  const inicio = performance.now();
  for (let i = 0; i < cantidad; i++) {
    suma += calcular(entradas[i % entradas.length]).armado.aPos.As;
  }
  if (!Number.isFinite(suma)) throw new Error('Resultado inesperado');
  return (performance.now() - inicio) * 1000 / cantidad;
}

(async () => {
  const bytes = fs.readFileSync(__dirname + '/salida/panel.wasm');
  const wasm = await cargarPanel(bytes);
  const js = entrada => calcularPanel(entrada).resultado;
  for (const calcular of [js, wasm]) medir(calcular, 10000);
  const tiempos = { js: [], wasm: [] };
  for (let i = 0; i < 5; i++) {
    tiempos.js.push(medir(js, 100000));
    tiempos.wasm.push(medir(wasm, 100000));
  }
  console.log(process.version, process.arch, bytes.length, 'bytes');
  for (const [nombre, serie] of Object.entries(tiempos)) {
    console.log(nombre, serie.sort((a, b) => a - b)[2].toFixed(2), 'µs/panel');
  }
})();
