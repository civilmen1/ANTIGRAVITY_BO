#!/usr/bin/env node
// Detalle de vigas que agrega la tarea 187 (NSR-10 C.7.6, C.10.6.7 y C.12). Cálculo de referencia propio.
const raiz = __dirname + '/../apps/frava-viga/src/calc/';
const { calcularFlexion } = require(raiz + 'flexion');
const { calcularFlexionT } = require(raiz + 'flexionT');
const { calcularFlecha } = require(raiz + 'flecha');
const { calcularFlechaT } = require(raiz + 'flechaT');
let fallas = 0;
const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const cerca = (a, b) => (b === null ? a === null : Number.isFinite(a) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)));

function detalle(d, bw, n1) {
  const { h, fc = 21, fy = 420, recubrimiento: rec = 40, estribo: de = 10, diametro: db = 16 } = d;
  const r = Math.min(Math.sqrt(fc), 8.3), cc = rec + de, libre = (bw - 2 * cc - db) / (n1 - 1) - db;
  const K = libre >= db - 1e-9 ? (db <= 20 ? 2.1 : 1.7) : (db <= 20 ? 1.4 : 1.1), l0 = fy * db / (K * r);
  const fs = 2 * fy / 3, s = Math.min(380 * 280 / fs - 2.5 * cc, 300 * 280 / fs), zona = h / 2 - cc - db / 2, n = Math.ceil(zona / s - 1e-9);
  return { libre, ld: Math.max(300, l0), ldSuperior: Math.max(300, 1.3 * l0), ldh: Math.max(0.24 * fy * db / r, 8 * db, 150),
    empalme: Math.max(300, 1.3 * l0), empalmeSuperior: Math.max(300, 1.69 * l0), piel: h > 900 ? { zona, n, separacion: zona / n } : null };
}
function compara(t, q, ref) {
  if (!q) return exige(false, t + ': falta resultado.detalle');
  for (const k of ['ld', 'ldSuperior', 'ldh', 'empalme', 'empalmeSuperior']) exige(cerca(q[k], ref[k]), `${t}: ${k} = ${q[k]}, se espera ${ref[k]}`);
  if (!ref.piel) exige(q.piel === null, t + ': no lleva acero de piel');
  else for (const k in ref.piel) exige(cerca(q.piel?.[k], ref.piel[k]), `${t}: piel.${k} = ${q.piel?.[k]}, se espera ${ref.piel[k]}`);
}

const base = { b: 300, h: 500, fc: 25, fy: 420, recubrimiento: 40, estribo: 10, diametro: 16, Mu: 150 };
const cabe = (d, n) => n <= 1 + Math.floor((d.b - 2 * (d.recubrimiento + d.estribo) - d.diametro) / (d.diametro + Math.max(25, d.diametro)) + 1e-9);
for (const [t, x] of [['base', {}], ['no caben', { b: 200, Mu: 180 }], ['no caben Ø12', { b: 200, diametro: 12 }], ['nueve barras', { b: 250, h: 600, Mu: 300 }],
  ['justas', { b: 100 + 16 + 3 * 41, barras: 4 }], ['una de más', { b: 100 + 16 + 3 * 41, barras: 5 }], ['Ø32', { b: 400, h: 700, diametro: 32, Mu: 500 }],
  ['Ø10', { diametro: 10, Mu: 40 }], ["f'c = 70", { fc: 70 }], ['alta', { b: 400, h: 1200, diametro: 25, Mu: 1500 }], ['h = 900', { b: 400, h: 900, diametro: 25, Mu: 900 }]]) {
  const d = { ...base, ...x }, caso = calcularFlexion(d), q = caso.resultado, ref = detalle(d, d.b, q.barras), ok = cabe(d, q.barras);
  compara(t, q.detalle, ref);
  exige(cerca(q.ld, ref.ld), t + ': ld');
  exige(cerca(q.separacionLibre, ref.libre) && q.separacionMinima === Math.max(d.diametro, 25), t + ': separación libre');
  exige(q.cumpleCabida === ok, `${t}: cumpleCabida = ${q.cumpleCabida}, se espera ${ok}`);
  if (!ok) exige(q.cumple === false && caso.avisos.some((a) => /no caben/i.test(a)), t + ': debe avisar y no cumplir');
  else exige(q.cumple === (q.cumpleResistencia && q.cumpleDuctilidad && q.cumpleMinimo && q.cumpleFisuracion), t + ': cumple cambió sin motivo');
  exige(caso.notas.some((a) => /C\.10\.4\.1/.test(a) && a.includes((50 * d.b / 1000).toFixed(2))), t + ': falta la nota de apoyos laterales');
  exige(caso.notas.some((a) => /C\.12\.11\.1/.test(a)), t + ': falta la nota de C.12.11.1');
}
const t8 = { forma: 'T', bw: 300, h: 600, hf: 100, L: 8, alaLibre: 2700, fc: 21, fy: 420, recubrimiento: 40, estribo: 10, separacionCapas: 25, diametro: 25, Mu: 400 };
for (const [t, x] of [['T', {}], ['T en dos capas', { Mu: 650 }], ['T alta', { h: 1100, Mu: 1200 }], ['T sin cabida', { barras: [6, 0] }], ['rectangular en dos capas', { forma: 'rectangular', b: 300, bw: undefined, h: 1000, Mu: 1100 }]]) {
  const d = { ...t8, ...x }, q = calcularFlexionT(d).resultado;
  if (!q?.barras) exige(false, t + ': sin barras'); else compara(t, q.detalle, detalle(d, d.b ?? d.bw, q.barras[0]));
}
const rec = (f, d) => f({ ...d, recubrimiento: 25 }).avisos.some((a) => /C\.7\.7\.1/.test(a)) && !f(d).avisos.some((a) => /C\.7\.7\.1/.test(a));
exige(rec(calcularFlexion, base), 'aviso de recubrimiento en flexión');
exige(rec(calcularFlexionT, t8), 'aviso de recubrimiento en flexión T');
const fle = { ...base, L: 6, wD: 15, wL: 10, fraccionSostenida: 0, xi: 2, AsCompresion: 0, limiteViva: 360, limiteTotal: 240 };
exige(calcularFlecha({ ...fle, barras: 9 }).avisos.some((a) => /no caben/i.test(a)) && !calcularFlecha({ ...fle, barras: 4 }).avisos.some((a) => /no caben/i.test(a)), 'aviso de cabida en flecha');
const flT = { ...t8, apoyo: 'simple', wD: 25, wL: 15, fraccionSostenida: 0.3, xi: 2, limiteViva: 360, limiteTotal: 240 };
exige(calcularFlechaT({ ...flT, barras: [6, 0] }).avisos.some((a) => /no caben/i.test(a)) && !calcularFlechaT({ ...flT, barras: [4, 2] }).avisos.some((a) => /no caben/i.test(a)), 'aviso de cabida en flecha T');
console.log(fallas + ' fallas');
process.exit(fallas ? 1 : 0);
