#!/usr/bin/env node
// Compara el panel de Losa escrito en Blood (WebAssembly) con el JavaScript que usan las apps.
const fs = require('node:fs'), path = require('node:path'), R = path.join(__dirname, '..');
const { calcularPanel } = require(R + '/apps/frava-losa/src/calc/panel');
const { inicial } = require(R + '/apps/frava-losa/src/ui/datos');
let fallas = 0, peor = 0; const falla = (t) => { if (++fallas <= 15) console.log('FALLA ' + t); };
function comparar(a, b, donde) {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Object.is(a, b) || a === b) return;
    const d = Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)); peor = Math.max(peor, d);
    if (!(d <= 1e-12)) falla(donde + ': ' + a + ' / ' + b);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    const k = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const c of k) { if (!(c in a) || !(c in b)) falla(donde + '.' + c + ' sobra o falta'); else comparar(a[c], b[c], donde + '.' + c); }
  } else if (a !== b) falla(donde + ': ' + a + ' / ' + b);
}
(async () => {
  const fuente = fs.readFileSync(R + '/blood/losa/panel.js', 'utf8');
  if (/require\(['"](node:|fs|path)|apps\//.test(fuente)) falla('panel.js depende de Node o de las apps');
  const bytes = fs.readFileSync(R + '/blood/losa/salida/panel.wasm');
  if (WebAssembly.Module.imports(new WebAssembly.Module(bytes)).some((i) => /acero|flex|panel|coef|verific/i.test(i.name))) falla('el cálculo importa funciones de JavaScript');
  let memoria = null; const original = WebAssembly.instantiate;
  WebAssembly.instantiate = async (...x) => { const r = await original(...x); const i = r.instance || r; memoria = Object.values(i.exports).find((e) => e instanceof WebAssembly.Memory); return r; };
  const panel = await require(R + '/blood/losa/panel.js').cargarPanel(bytes);
  const base = calcularPanel(inicial.panel).entrada || inicial.panel; let casos = 0, nulos = 0, con = 0; const lista = [];
  const probar = (x) => { const e = { ...base, ...x }, js = calcularPanel(e); if (!js.resultado) return; casos++; const r = js.resultado, limpio = { ...r }; delete limpio.avisos; delete limpio.notas; delete limpio.extras;
    if (r.esquinas) con++; if (Object.values(r.armado).some((f) => f && f.s === null)) nulos++; lista.push(js.entrada || e);
    const b = { ...panel(js.entrada || e) }; comparar(limpio, b, 'caso ' + JSON.stringify(x)); };
  for (let caso = 1; caso <= 9; caso++) for (const [la, lb] of [[3, 6], [3.37, 5.1], [4, 5], [5, 5], [2.5, 4.9]]) for (const h of [90, 130, 175]) for (const cargaViva of [2, 9.3, 60])
    for (const m of [{}, { fc: 21, fy: 420, diametro: 12 }, { fc: 35, fy: 280, recubrimiento: 30 }]) probar({ caso, la, lb, h, cargaViva, ...m });
  if (casos < 900 || con < 200 || nulos < 20) falla('pocos casos: ' + casos + ', con esquinas ' + con + ', sin armado ' + nulos);
  if (!memoria) falla('no se encontró la memoria del módulo');
  else { for (let i = 0; i < 2000; i++) panel(lista[i % lista.length]); const antes = memoria.buffer.byteLength; for (let i = 0; i < 100000; i++) panel(lista[i % lista.length]); if (memoria.buffer.byteLength !== antes) falla('la memoria crece: ' + antes + ' a ' + memoria.buffer.byteLength); }
  console.log(casos + ' casos, ' + bytes.length + ' bytes, diferencia relativa máxima ' + peor.toExponential(1)); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('FALLA ' + e.stack); process.exit(1); });
