// Regla del usuario: «todo cálculo con dos decimales máximo» (de Claude; ni Codex ni Antigravity lo modifican). Tarea 195.
// Un valor menor de 0.1 lleva dos cifras significativas. Los datos se muestran como los escribió el proyectista y las constantes, como en la fuente.
//   node decimales.js carpeta   revisa los documentos .html de una carpeta
const { demasiados } = require('./desarrollo.js');

// Constantes con nombre propio que se citan en una frase, no en una fórmula.
const FUENTE = new Set(['9.80665', '0.113', '0.122', '1.919', '0.0762', '99.999', '0.765', '0.164', '0.342']);
const NUMERO = /(?<![\w.])\d+\.\d+(?![\w]|\.\d)/g;

// Se ejecuta dentro de la página. Devuelve [zona, texto].
const leerTextos = () => {
  const r = []; let seccion = '';
  const esMemoria = /Control del documento/.test(document.body.textContent);
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const e = w.currentNode.parentElement, t = w.currentNode.data;
    if (e.closest('style,script')) continue;
    if (e.closest('h2')) seccion = t;
    const zona = !esMemoria ? 'lámina' : e.closest('svg') ? 'gráfico' : e.closest('.formula,.eq,.cita') || /Método y ecuaciones/.test(seccion) ? 'fuente'
      : /Datos de entrada/.test(seccion) ? 'dato' : /Trazabilidad/.test(seccion) ? 'fuente' : e.closest('.sustitucion') ? 'cuenta' : 'resultado';
    r.push([zona, t.replace(/\s+/g, ' ').trim()]);
  }
  return r;
};

// Algunas pantallas escriben coma decimal.
const punto = (t) => t.replace(/(\d),(?=\d)/g, '$1.');

function revisarDecimales(textos, datos = []) {
  textos = textos.map(([z, t]) => [z, punto(t)]);
  const libres = new Set([...FUENTE, ...datos.map(punto), ...textos.filter(([z]) => z === 'dato' || z === 'fuente').flatMap(([, t]) => t.match(NUMERO) || [])]);
  const malos = new Map();
  for (const [zona, t] of textos) {
    if (zona === 'dato' || zona === 'fuente' || zona === 'cuenta' && /[⌈⌊]/.test(t)) continue;
    for (const n of t.match(NUMERO) || []) if (demasiados(n) && !libres.has(n)) (malos.get(zona) || malos.set(zona, []).get(zona)).push(zona === 'cuenta' || t === n ? n : `${n} en «${t.slice(0, 50)}»`);
  }
  return [...malos].map(([z, l]) => `${l.length} números con más de dos decimales (${z}): ${[...new Set(l)].slice(0, 5).join(', ')}`);
}

// Un «No cumple» no puede mostrar los mismos números en «Calculado» y «Límite»: el redondeo escondería la diferencia.
const ocultos = () => [...document.querySelectorAll('.controles tbody tr')].map((f) => [...f.children].map((c) => c.textContent.trim()))
  .filter(([, c, l, e]) => e === 'No cumple' && /\d/.test(c) && c.match(/-?\d+(\.\d+)?/)?.[0] === l.match(/-?\d+(\.\d+)?/)?.[0] && !/^[<>]/.test(l))
  .map(([n, c, l]) => `«${n}» no cumple y muestra ${c} con límite ${l}: redondea hacia el lado que falla`);

// El mismo texto que en la referencia, con los números redondeados a la regla.
// También vale al revés: 0.04 pasa a 0.043, 113100 a 113097.34 y 0 a 0.00.
const unidadFinal = (t) => 0.51 * 10 ** -(t.split('.')[1] || '').length;
const redondeado = (x, n) => x === n || !demasiados(x) && ((n.split('.')[1] || '').length > 2 && x.includes('.') && Math.abs(x - n) <= unidadFinal(x) + 1e-9
  || Math.abs(x - n) <= (/^\d{4}\d?0+$/.test(n) ? 5e-5 * n : /^0\.\d+$/.test(n) && x.includes('.') ? unidadFinal(n) : 0));
const partes = (t) => punto(t).split(/(\d+(?:\.\d+)?(?:e-?\d+)?)/);
const mismoTexto = (a, b) => { const x = partes(a), n = partes(b); return x.length === n.length && x.every((v, i) => i % 2 ? redondeado(v, n[i]) : v === n[i]); };

module.exports = { leerTextos, revisarDecimales, ocultos, redondeado, mismoTexto };

if (require.main === module) {
  const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
  assert.equal(revisarDecimales([['dato', '0.125'], ['cuenta', '2·0.125'], ['resultado', 'n = 0.014, C.9.2.1, v1.2.3']]).length, 0);
  assert.equal(revisarDecimales([['resultado', 'FS 1.606'], ['cuenta', '⌈1.606/2⌉']]).length, 1);
  assert.ok(mismoTexto('Ka = 0.33 m', 'Ka = 0.333 m') && !mismoTexto('Ka = 0.34 m', 'Ka = 0.333 m') && !mismoTexto('Kp = 0.33', 'Ka = 0.333') && mismoTexto('0,26', '0,2555'));
  assert.equal(revisarDecimales([['resultado', '0,2555']]).length, 1);
  if (!process.argv[2]) return console.log('decimales.js: reglas correctas');
  (async () => {
    const b = await require('playwright').chromium.launch(), p = await b.newPage(); let fallas = 0;
    for (const f of fs.readdirSync(process.argv[2]).filter((x) => x.endsWith('.html'))) {
      await p.setContent(fs.readFileSync(path.join(process.argv[2], f), 'utf8'));
      for (const m of [...revisarDecimales(await p.evaluate(leerTextos)), ...await p.evaluate(ocultos)]) { fallas++; console.log(`FALLA ${f}: ${m}`); }
    }
    await b.close(); console.log(`${fallas} fallas`); process.exit(fallas ? 1 : 0);
  })();
}
