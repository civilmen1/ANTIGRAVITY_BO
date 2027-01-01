// Comprueba el «Desarrollo numérico» de las memorias (de Claude; ni Codex ni Antigravity lo modifican).
// Vuelve a calcular cada sustitución tal como la lee el usuario y la compara con el resultado impreso.
//   node desarrollo.js     prueba el evaluador
const MINIMOS = { 'zapata-verificar-0': 45, 'zapata-dimensionar-0': 45, 'viga-flexion-0': 9, 'viga-cortante-0': 7,
  'viga-flexionT-0': 10, 'viga-flecha-0': 12, 'viga-flechaT-0': 14, 'zapata-combinada-0': 30, 'zapata-medianera-0': 45, 'zapata-corrida-0': 20, 'zapata-losaCimentacion-0': 25, 'zapata-pilote-0': 6, 'zapata-cabezal-0': 25,
  'muro-gravedad-0': 12, 'muro-gavion-0': 18, 'muro-voladizo-0': 24, 'muro-armado-0': 25, 'muro-talud-0': 5,
  'losa-unaDireccion-0': 14, 'losa-nervada-0': 20, 'losa-panel-0': 24, 'losa-directo-0': 8, 'losa-vigueta-0': 8, 'losa-sinVigas-0': 60,
  'columna-diagrama-0': 25, 'columna-verificar-0': 25, 'columna-esbeltez-0': 9, 'columna-transversal-0': 1, 'columna-acero-armada-0': 25, 'columna-madera-0': 8,
  'pavimento-transito-0': 6, 'pavimento-flexible-1': 8, 'pavimento-rigido-1': 8, 'pavimento-amarre-0': 8, 'pavimento-juntas-0': 7,
  'pavimento-losa-0': 18, 'pavimento-pasadores-0': 12, 'pavimento-pca-0': 10, 'pavimento-piso-0': 20, 'pavimento-costos-0': 16, 'muro-costos-0': 16, 'zapata-costos-0': 16, 'columna-costos-0': 16, 'viga-costos-0': 16, 'losa-costos-0': 16, 'canal-costos-0': 16, 'agua-costos-0': 16, 'vial-costos-0': 16, 'mezclas-costos-0': 16,
  'vial-cajon-0': 14, 'vial-cuneta-0': 7, 'vial-estructura-0': 25,
  'canal-canal-0': 14, 'canal-resalto-0': 14, 'canal-remanso-0': 14, 'canal-transiciones-0': 22, 'canal-infiltracion-0': 14,
  'canal-alcantarilla-0': 24, 'canal-sifon-0': 26,
  'canal-tomas-0': 16, 'canal-tomaCanal-0': 24, 'canal-rapidas-0': 24, 'canal-desarenador-0': 26, 'canal-puenteCanal-0': 22,
  'canal-caudales-0': 2,
  'agua-poblacion-0': 5, 'agua-captacion-0': 14, 'agua-aduccion-0': 8, 'agua-tanque-0': 12, 'agua-rompePresion-0': 10, 'agua-camarasPurga-0': 14, 'agua-red-0': 20,
  'agua-sanitario-0': 20, 'agua-pluvial-0': 24, 'agua-sumidero-0': 8, 'mezclas-diseno-0': 20, 'mezclas-catalogo-0': 30, 'mezclas-asfalto-0': 40 };

function evaluar(texto) {
  let s = texto.replace(/\s+/g, '').replace(/−/g, '-').replace(/[·×]/g, '*').replace(/;/g, ',').replace(/\[/g, '(').replace(/\]/g, ')')
    .replace(/⌈/g, 'ceil(').replace(/⌊/g, 'floor(').replace(/[⌉⌋]/g, ')').replace(/²/g, '**2').replace(/³/g, '**3').replace(/\^/g, '**')
    .replace(/√(\d+(?:\.\d+)?)/g, 'sqrt($1)').replace(/√\(/g, 'sqrt(').replace(/máx?\(/g, 'max(').replace(/mín?\(/g, 'min(')
    .replace(/\|([^|]+)\|/g, 'abs($1)').replace(/π/g, 'PI')
    .replace(/log₁₀|\blog\b/g, 'log10').replace(/\bln\b/g, 'log');
  const resto = s.replace(/\b(sqrt|max|min|abs|ceil|floor|sin|cos|tan|atan|asin|acos|log10|log|exp|PI)\b/g, '');
  if (!s || /[^\d.+\-*/(),]/.test(resto)) return { error: `no se puede calcular «${texto}»` };
  s = s.replace(/\b(sqrt|max|min|abs|ceil|floor|sin|cos|tan|atan|asin|acos|log10|log|exp|PI)\b/g, 'Math.$1');
  try { const v = Function(`"use strict";return (${s})`)(); return Number.isFinite(v) ? { v } : { error: `«${texto}» no da un número` }; } catch { return { error: `no se puede calcular «${texto}»` }; }
}

const cerca = (v, impreso) => {
  const dec = (impreso.split('.')[1] || '').length;
  return Math.abs(v - Number(impreso)) <= Math.max(0.005 * Math.abs(Number(impreso)), 0.51 * 10 ** -dec);
};

// Los operandos se imprimen con dos decimales (o dos cifras si son menores de 0.1). Cuánto puede cambiar la cuenta por ese redondeo:
// cada número se mueve media unidad de su última cifra y se suman los cambios. Los exponentes enteros no se mueven.
function holgura(texto, v) {
  let suma = 0;
  for (const m of texto.matchAll(/\d+(?:\.\d+)?/g)) {
    const previo = texto[m.index - 1] || '';
    if (/[\d.]/.test(previo) || previo === '^' && !m[0].includes('.')) continue;
    const dec = (m[0].split('.')[1] || '').length, media = 0.5 * 10 ** -Math.max(2, dec);
    const con = (x) => evaluar(texto.slice(0, m.index) + '(' + x.toFixed(9) + ')' + texto.slice(m.index + m[0].length)).v;
    const c = [Number(m[0]) + media, Math.max(0, Number(m[0]) - media)].map(con).filter((x) => x !== undefined).map((x) => Math.abs(x - v));
    if (c.length) suma += Math.max(...c);
  }
  return suma;
}

// Hasta dos decimales. Un valor menor de 0.1 lleva dos cifras significativas: 0.014 no se puede leer 0.01.
const demasiados = (n) => { const x = n.replace('−', '-'), d = (x.split('.')[1] || '').length; return d > 2 && (Math.abs(Number(x)) >= 0.1 || Number(x) === 0 || cifras(x) > 2); };

// Cifras significativas de un número escrito con decimales; un entero se escribe completo.
const cifras = (n) => n.includes('.') ? n.replace(/[^\d]/g, '').replace(/^0+/, '').length : 0;

// «a = b − c» seguida de «b = a + c» no calcula nada: solo devuelve un dato.
const nombres = (t) => new Set(t.match(/[\p{L}′][\p{L}\d′,]*/gu) || []);
function circulares(pasos) {
  const p = pasos.map(([concepto, f]) => { const i = f.indexOf('='); return { concepto, sale: f.slice(0, i).trim(), usa: nombres(f.slice(i + 1)) }; });
  return p.flatMap((b, j) => p.slice(Math.max(0, j - 12), j).filter((a) => b.usa.has(a.sale) && a.usa.has(b.sale)).map((a) => `«${a.concepto}» y «${b.concepto}» se calculan una con otra: es un dato, no una cuenta`));
}

// pasos: [[concepto, fórmula, sustitución, valor, unidad]]; calculados: columna «Calculado» de Verificaciones;
// entradas: números de «Datos de entrada», que se verifican tal cual y no necesitan un paso.
function revisarDesarrollo(id, pasos, calculados, entradas = []) {
  const r = [];
  if (pasos.length < (MINIMOS[id] ?? 0)) r.push(`el desarrollo numérico tiene ${pasos.length} pasos; se piden al menos ${MINIMOS[id]}`);
  for (const [concepto, formula, sustitucion, valor] of pasos) {
    if (!formula || !/[a-zA-Zφ]/.test(formula)) r.push(`«${concepto}» no muestra la fórmula con letras`);
    if (!/^-?\d+(\.\d+)?$/.test(valor.replace('−', '-'))) { r.push(`«${concepto}» tiene el resultado «${valor}»`); continue; }
    if (!/[+−·×/√²^(⌈]/.test(sustitucion)) r.push(`«${concepto}» no sustituye valores: «${sustitucion}»`);
    // Más cifras no hacen más exacta la cuenta. Dentro de ⌈ ⌉ y ⌊ ⌋ pueden hacer falta para no saltar de entero.
    if (cifras(valor) > 5 || /\.\d{4,}$/.test(valor) && Number(valor.replace('−', '-')) === 0) r.push(`«${concepto}» da ${valor}: el resultado lleva 5 cifras significativas como máximo`);
    if (demasiados(valor)) r.push(`«${concepto}» da ${valor}: dos decimales como máximo`);
    if (/\d{4,}\.\d{2,}$/.test(valor)) r.push(`«${concepto}» da ${valor}: desde 1000 basta un decimal`);
    const maximo = /[⌈⌊]/.test(sustitucion) ? 9 : 6;
    const largo = (sustitucion.match(/\d+(\.\d+)?/g) || []).find((n) => cifras(n) > maximo && !formula.includes(n));
    if (largo) r.push(`«${concepto}» sustituye ${largo}: ${maximo} cifras significativas como máximo`);
    const { v, error } = evaluar(sustitucion);
    if (error) r.push(`«${concepto}»: ${error}`);
    else if (!cerca(v, valor.replace('−', '-')) && Math.abs(v - Number(valor.replace('−', '-'))) > (/[⌈⌊]/.test(sustitucion) ? 0 : 1.05 * holgura(sustitucion, v) + 0.51 * 10 ** -(valor.split('.')[1] || '').length)) r.push(`«${concepto}»: ${sustitucion} da ${Number(v.toPrecision(5))} y la memoria dice ${valor}`);
  }
  if (id in MINIMOS) for (const [nombre, texto] of calculados) {
    const n = texto.match(/-?\d+(\.\d+)?/)?.[0];
    if (n && !entradas.includes(Number(n)) && !pasos.some((p) => cerca(Number(p[3].replace('−', '-')), n) || Math.abs(Number(p[3].replace('−', '-')) - n) <= 1.5 * 10 ** -(n.split('.')[1] || '').length)) r.push(`«${nombre}» usa ${n} y ese valor no sale en el desarrollo`);
  }
  return r;
}

module.exports = { demasiados, revisarDesarrollo, circulares, evaluar, MINIMOS };

if (require.main === module) {
  const assert = require('node:assert/strict');
  const es = (t, x) => assert.ok(Math.abs(evaluar(t).v - x) < 1e-3 * Math.max(1, Math.abs(x)), `${t} → ${JSON.stringify(evaluar(t))}`);
  es('0.75·0.17·√25·1850·267/1000', 314.9); es('216.2·1.85·máx(0; 0.725 − 0.267)', 183.186); es('2·(0.4 + 0.4)²', 1.28);
  es('8·π·16²/4', 1608.495); es('⌈1165.5/201.1⌉', 6); es('mín[0.17·(1 + 2/1); 0.33]', 0.33); es('2^0.5', 1.41421); es('√(9 + 16)', 5);
  assert.ok(evaluar('qu·L').error); assert.ok(evaluar('process.exit()').error); assert.ok(evaluar('').error);
  assert.equal(cifras('-382.06'), 5); assert.equal(cifras('−0.0025'), 2);
  const p = ['Cortante', 'Vu = qu·b', '2·3', '6.0', 'kN'];
  assert.equal(revisarDesarrollo('x', [p], []).length, 0);
  assert.match(revisarDesarrollo('x', [['Cortante', 'Vu = qu·b', '2·3', '6.1', 'kN']], [])[0], /la memoria dice 6.1/);
  assert.match(revisarDesarrollo('x', [['Cortante', 'Vu = qu·b', '6', '6', 'kN']], [])[0], /no sustituye/);
  assert.match(revisarDesarrollo('x', [['Cortante', 'Vu = qu·b', '2·3', '6.00000', 'kN']], [])[0], /5 cifras/);
  assert.match(revisarDesarrollo('x', [['Cortante', 'Vu = qu·b', '2·3.0000001', '6.0', 'kN']], [])[0], /6 cifras/);
  assert.equal(revisarDesarrollo('x', [['Deformación', 'εt = a·b', '2·0.0070087', '0.014', '']], []).length, 0);
  assert.match(revisarDesarrollo('x', [['Deformación', 'εt = a·b', '2·0.0070087', '0.014017', '']], [])[0], /dos decimales/);
  assert.match(revisarDesarrollo('x', [['Empuje', 'E = Ka·P', '0.333·100', '33.333', 'kN']], [])[0], /dos decimales/);
  assert.equal(revisarDesarrollo('x', [['Empuje', 'E = Ka·P', '0.33·100', '33.3', 'kN']], []).length, 0);
  assert.match(revisarDesarrollo('x', [['Empuje', 'E = Ka·P', '0.33·100', '34.1', 'kN']], [])[0], /la memoria dice/);
  assert.match(revisarDesarrollo('x', [['Barras', 'n = ⌈A/a⌉', '⌈4.02/2.01⌉', '3', '']], [])[0], /la memoria dice/);
  assert.deepEqual(['0.33', '0.014', '0.0018', '21.3', '5'].filter(demasiados), []);
  assert.deepEqual(['0.333', '0.0140', '1.005', '0.000', '0.01402'].filter(demasiados).length, 5);
  assert.match(revisarDesarrollo('viga-cortante-0', Array(7).fill(p), [['φVn', '9.0 kN']])[0], /no sale en el desarrollo/);
  assert.equal(revisarDesarrollo('viga-cortante-0', Array(7).fill(p), [['bw', '9.0 mm']], [9]).length, 0);
  assert.match(circulares([['Canto', 'd = h − rec', '10 − 2', '8', 'mm'], ['Espesor', 'h = d + rec', '8 + 2', '10', 'mm']])[0], /una con otra/);
  es('acos(0.5)', 1.0472); es('log10(100)', 2); es('log(1000)', 3); es('log₁₀(10)', 1); es('ln(10)', 2.302585);
  console.log('desarrollo.js: evaluador correcto');
}
