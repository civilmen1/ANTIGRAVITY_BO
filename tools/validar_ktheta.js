#!/usr/bin/env node
// Modelo k-θ en el pavimento flexible. Referencia independiente de la app (codex/fuentes/pavimento-ktheta.md).
const R = require('node:path').join(__dirname, '..', 'apps/frava-pavimento/src/');
const { calcularFlexible } = require(R + 'calc/flexible'), { memoriaFlexibleHtml } = require(R + 'draw/memoriaFlexible');
let fallas = 0; const exige = (ok, t) => { if (!ok && ++fallas <= 20) console.log('FALLA ' + t); };
const cerca = (a, b, t, tol = 1e-6) => exige(typeof a === 'number' && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), t + ': ' + a + ' / ' + b);
const PSI = 145.0377377, log = Math.log10, IN = 2.54;
const Z = { 90: -1.2815515655, 80: -0.8416212336 };
function sn(E, d) { // bisección propia
  const f = (x) => Z[d.R] * d.So + 9.36 * log(x + 1) - 0.2 + log((d.pi - d.pt) / 2.7) / (0.4 + 1094 / (x + 1) ** 5.19) + 2.32 * log(E) - 8.07 - log(d.W18);
  let a = 0, b = 30; for (let i = 0; i < 200; i++) { const c = (a + b) / 2; if (f(c) < 0) a = c; else b = c; } return b; }
const fila = (pulg) => pulg < 2 ? 0 : pulg <= 4 + 1e-9 ? 1 : pulg <= 6 + 1e-9 ? 2 : 3;
const thetaBase = (f, mr) => f === 3 ? 5 : [25, 15, 10][f] + (60000 / 73.5e6) * (Math.min(mr, 15000) - 8500);
const thetaSub = (f) => [10, 7.5, 5, 5][f];
const arriba = (x, paso, min) => Math.max(min, Math.ceil(x / paso - 1e-9) * paso);
const MIN = [[5e4, 1, 4], [1.5e5, 2, 4], [5e5, 2.5, 4], [2e6, 3, 6], [7e6, 3.5, 6], [Infinity, 4, 6]];
function referencia(d) {
  const mr = d.Mr * PSI, [, mc, mb] = MIN.find(([t]) => d.W18 <= t); let f = 0, pasos = [];
  for (let i = 0; i < 6; i++) {
    const tb = d.base.k1 ? thetaBase(f, mr) : null, Eb = tb ? d.base.k1 * tb ** d.base.k2 : 4511 * d.base.CBR ** 0.4189;
    const SN1 = sn(Eb, d), D1 = arriba(SN1 / d.carpeta.a * IN, d.redondeo, mc * IN); pasos.push({ f, tb, Eb, D1 });
    const g = fila(D1 / IN); if (g === f || !d.base.k1) { f = g; break; } f = g;
  }
  const { tb, Eb, D1 } = pasos.at(-1), ts = d.subbase.k1 ? thetaSub(f) : null, Es = ts ? d.subbase.k1 * ts ** d.subbase.k2 : 5229 * d.subbase.CBR ** 0.2963;
  const a2 = Math.min(0.2, 0.249 * log(Eb) - 0.977), a3 = Math.min(0.2, 0.227 * log(Es) - 0.839), m2 = d.base.m ?? 1, m3 = d.subbase.m ?? 1;
  const SN1 = sn(Eb, d), SN2 = sn(Es, d), SN3 = sn(mr, d); let s = d.carpeta.a * D1 / IN;
  const D2 = arriba(Math.max(0, SN2 - s) / (a2 * m2) * IN, d.redondeo, mb * IN); s += a2 * m2 * D2 / IN;
  const D3 = arriba(Math.max(0, SN3 - s) / (a3 * m3) * IN, d.redondeo, d.subbaseMin); s += a3 * m3 * D3 / IN;
  return { f, tb, ts, Eb, Es, a2, a3, SN1, SN2, SN3, D: [D1, D2, D3], s, pasos };
}
const ej = { W18: 4e6, R: 90, So: 0.442, pi: 4.2, pt: 1.5, Mr: 5161 / PSI, carpeta: { a: 0.44 }, base: { k1: 8000, k2: 0.6, humedad: 'seca', m: 1 }, subbase: { k1: 8000, k2: 0.5, humedad: 'seca', m: 1 }, redondeo: 0.5 * IN, subbaseMin: 6 * IN };
// La referencia reproduce el ejemplo publicado antes de juzgar a la app.
for (const [mr, t, Eb, s1, s3, D] of [[5161, 7.272, 26308, 2.580, 4.360, [6, 6, 8]], [9090, 10.478, 32754, 2.391, 3.659, [5.5, 6, 6]]]) {
  const x = { ...ej, Mr: mr / PSI }, r = referencia(x); cerca(r.tb, t, 'ficha θ', 1e-3); cerca(r.Eb, Eb, 'ficha E', 4e-4); cerca(r.Es, 17889, 'ficha Es', 1e-4); cerca(r.SN1, s1, 'ficha SN1', 2e-3); cerca(r.SN3, s3, 'ficha SN3', 2e-3);
  exige(r.D.every((v, i) => Math.abs(v / IN - D[i]) < 1e-6), 'ficha espesores ' + r.D.map((v) => v / IN)); }
if (fallas) { console.log('La referencia no reproduce el ejemplo'); process.exit(1); }
let casos = 0, cambian = 0; const filas = new Set();
for (const W18 of [4e4, 4e5, 1.5e6, 4e6, 2e7]) for (const mr of [3100, 5161, 9090, 14000, 20000]) for (const [k1, k2] of [[8000, 0.6], [5000, 0.5], [6000, 0.55]]) for (const modo of [0, 1, 2]) for (const redondeo of [1, 0.5 * IN]) {
  const d = { ...ej, W18, Mr: mr / PSI, redondeo, base: modo === 1 ? { CBR: 80, m: 1 } : { k1, k2, humedad: k1 < 6000 ? 'humeda' : 'seca', m: 1.1 }, subbase: modo === 2 ? { CBR: 30, m: 1 } : { k1: 7000, k2: 0.5, humedad: 'seca', m: 1 } };
  const q = referencia(d), c = calcularFlexible(d), id = JSON.stringify([W18, mr, k1, k2, modo, redondeo]);
  const mal = (q.tb && q.Eb > 40000) || q.Es > 40000 || q.a2 < 0.06 - 1e-12 || q.a3 < 0.06 - 1e-12;
  if (mal) { exige(!c.resultado, id + ' debió rechazarse'); continue; }
  if (!c.resultado) { exige(false, id + ' rechazado: ' + c.errores); continue; }
  casos++; filas.add(q.f); if (q.pasos.length > 1) cambian++; const r = c.resultado, M = r.materialesCapa;
  cerca(M[1].psi, q.Eb, id + ' E base'); cerca(M[2].psi, q.Es, id + ' E subbase'); for (const k of ['SN1', 'SN2', 'SN3']) cerca(r[k], q[k], id + ' ' + k); cerca(r.SNtotal, q.s, id + ' SNtotal');
  r.capas.forEach((x, i) => cerca(x.D, q.D[i], id + ' D' + (i + 1)));
  if (q.tb) { cerca(M[1].theta, q.tb, id + ' θ base'); exige(M[1].fila === q.f, id + ' fila'); exige(r.iteraciones?.length === q.pasos.length, id + ' iteraciones ' + r.iteraciones?.length + '/' + q.pasos.length); r.iteraciones?.forEach((p, i) => { cerca(p.D, q.pasos[i].D1, id + ' D it ' + i); cerca(p.theta, q.pasos[i].tb, id + ' θ it ' + i); }); } else exige(M[1].theta === undefined && r.iteraciones === undefined, id + ' claves de más');
  if (q.ts) cerca(M[2].theta, q.ts, id + ' θ subbase');
  exige((mr > 15000 && !!q.tb) === c.avisos.some((t) => /15[\s. ]?000|103[.,]4/.test(t)), id + ' aviso de Mr');
  const sub = q.D[2] / IN; exige(!!(q.ts && (sub < 6 - 1e-9 || sub > 12 + 1e-9)) === c.avisos.some((t) => /subbase/i.test(t) && /espesor/i.test(t)), id + ' aviso de espesor de subbase');
}
exige(casos >= 250 && cambian >= 60 && filas.size >= 3, 'cobertura ' + [casos, cambian, [...filas]]);
for (const [t, x] of [['k1 cero', { base: { ...ej.base, k1: 0 } }], ['k2 negativo', { base: { ...ej.base, k2: -1 } }], ['humedad', { base: { ...ej.base, humedad: 'x' } }], ['mezcla con E', { base: { ...ej.base, E: 200 } }], ['mezcla con CBR', { subbase: { ...ej.subbase, CBR: 30 } }], ['Mr bajo', { Mr: 2900 / PSI }], ['k-θ en base tratada', { base: { ...ej.base, tratamiento: 'cemento', m: 1 } }], ['sin k2', { base: { k1: 8000, humedad: 'seca' } }]]) { const c = calcularFlexible({ ...ej, ...x }); exige(!c.resultado && c.errores.length, t + ' debió rechazarse'); }
for (const [t, x] of [['k1 fuera', { W18: 1e6, Mr: 9090 / PSI, base: { ...ej.base, k1: 5500 } }], ['k2 fuera', { subbase: { ...ej.subbase, k2: 0.65 } }]]) { const c = calcularFlexible({ ...ej, ...x }); exige(c.resultado && c.avisos.some((a) => /k[12]/.test(a)), t + ' debió avisar'); }
exige(!calcularFlexible(ej).avisos.some((a) => /k[12]|40 ksi/.test(a)), 'el ejemplo no debe avisar');
{ const c = calcularFlexible({ ...ej, base: { tratamiento: 'cemento', E: 5000, m: 1 } }); exige(c.resultado && c.resultado.materialesCapa[2].theta === 7.5 && !c.resultado.iteraciones, 'base tratada con subbase k-θ: ' + (c.errores || '')); }
try { const c = calcularFlexible(ej), h = c.resultado ? memoriaFlexibleHtml(ej, { ...c.resultado, avisos: c.avisos, notas: c.notas }, {}).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|') : '';
  for (const [t, x] of [['θ de la base', /θ de la base\|50\.1[56]\|kPa/], ['θ de la subbase', /θ de la subbase\|34\.47\|kPa/], ['E de la base', /Módulo de la base\|181\.42\|MPa/], ['E de la subbase', /Módulo de la subbase\|123\.34\|MPa/], ['cita 63', /p(p)?\. 63/], ['cita 79', /79/], ['gráfica', /Módulo[^|]*θ/], ['recta', /mínimos cuadrados/]]) exige(x.test(h), 'memoria: ' + t);
  const ds = { ...ej, base: { CBR: 80, m: 1 }, subbase: { CBR: 30, m: 1 } }, sin = calcularFlexible(ds); exige(!/θ/.test(memoriaFlexibleHtml(ds, { ...sin.resultado, avisos: [], notas: [] }, {}) || ''), 'sin k-θ la memoria no cambia'); } catch (e) { exige(false, 'memoria: ' + e.message); }
console.log(casos + ' casos, ' + cambian + ' con cambio de fila, filas ' + [...filas].sort().join()); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
