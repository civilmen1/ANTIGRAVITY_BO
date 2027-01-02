#!/usr/bin/env node
// Verificación mecanicista del pavimento flexible. Referencias publicadas y casos de un motor independiente (codex/fuentes/pavimento-mecanicista.md).
const path = require('node:path'), R = path.join(__dirname, '..', 'apps/frava-pavimento/src/');
let fallas = 0; const exige = (ok, t) => { if (!ok && ++fallas <= 25) console.log('FALLA ' + t); };
const cerca = (a, b, t, tol = 1e-3) => exige(typeof a === 'number' && Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), t + ': ' + a + ' / ' + b);
const { respuestasMulticapa } = require(R + 'calc/multicapa'), { calcularMecanicista, carpetaMinima } = require(R + 'calc/mecanicista');
const { casos, series } = require('./validar_mecanicista.json');
// 1. Publicados: PITRA-PAVE (LEA p. 57) y semiespacio de Boussinesq.
{ const c = [{ E: 1.4e6, nu: 0.5, h: 0.1 }, { E: 7e5, nu: 0.5, h: 0.2 }, { E: 35000, nu: 0.5 }];
  const [x, y, z] = respuestasMulticapa(c, { q: 600, a: 0.16 }, [{ r: 0, z: 0.1, capa: 0 }, { r: 0, z: 0.3, capa: 2 }, { r: 0, z: 0.3, capa: 1 }]);
  cerca(x.sz, 414.595, 'σz1', 1e-4); cerca(x.sr, -102.576, 'σr1', 1e-4); cerca(x.er * 1e6, -184.704, 'εr1', 1e-4); cerca(y.sz, 38.8564, 'σz2', 1e-4); cerca(y.sr, 11.5061, 'σr3', 1e-4); cerca(y.ez * 1e6, 781.436, 'εz3', 1e-4); cerca(z.sr, -508.1, 'σr2', 5e-4); }
{ const c = [{ E: 1e5, nu: 0.35, h: 0.2 }, { E: 1e5, nu: 0.35 }], q = 500, a = 0.15, p = [0.1, 0.3, 0.8].map((z) => ({ r: 0, z, capa: z > 0.2 ? 1 : 0 }));
  const s = respuestasMulticapa(c, { q, a }, [...p, { r: 0, z: 0, capa: 0 }]);
  p.forEach(({ z }, i) => { const k = z / Math.hypot(a, z), sz = q * (1 - k ** 3), sr = q / 2 * (1.7 - 2 * 1.35 * k + k ** 3); cerca(s[i].sz, sz, 'Boussinesq σz ' + z, 1e-4); exige(Math.abs(s[i].sr - sr) < 1e-3 * q, 'Boussinesq σr ' + z + ': ' + s[i].sr + ' / ' + sr); });
  cerca(Math.abs(s[3].uz), 2 * (1 - 0.35 ** 2) * q * a / 1e5, 'Boussinesq uz', 1e-3); }
// 2. WinDEPAV (DAP-06 pp. 50 y 54) y Nf con el C de ese programa.
const ej = casos[0].d;
for (const [d, et, ez, D0] of [[ej, 206, 476, 0.6525], [casos[2].d, 184, 384, 0.5953]]) { const r = calcularMecanicista(d).resultado; exige(r, 'ejemplo WinDEPAV'); if (!r) continue;
  exige(Math.abs(r.carpeta.epsilon - et) <= 0.7 && r.carpeta.punto === 'C', 'εt ' + r.carpeta.epsilon); exige(Math.abs(r.subrasante.epsilon - ez) <= 0.7 && r.subrasante.punto === 'C', 'εz ' + r.subrasante.epsilon); cerca(r.deflexion.centro, D0, 'D0', 1e-3); }
{ const r = calcularMecanicista({ ...ej, C: 1.1842e-6 / (0.414 * (30584 * 98.0665) ** -0.854) }).resultado; cerca(r?.carpeta.Nadm, 1.6014e6, 'Nf WinDEPAV', 3e-3); cerca(r?.subrasante.Nadm, 1.0221e6, 'Nd WinDEPAV', 6e-3); cerca(r?.FS, 3.685, 'F.S.', 1e-3); }
{ const r = calcularMecanicista(ej).resultado, I = r?.interfaces ?? []; [[0.165, 0, 198], [0.165, 1, 475], [0.315, 1, 324], [0.315, 2, 350], [0.505, 2, 316], [0.505, 3, 476]].forEach(([z, capa, ez]) => { const f = I.find((x) => Math.abs(x.z - z) < 1e-9 && x.capa === capa); exige(f && Math.abs(f.ez - ez) <= 0.7, 'interfaz ' + z + '/' + capa + ': ' + f?.ez + ' / ' + ez); }); }
// 3. Casos del motor independiente.
let si = 0, cem = 0; const puntos = new Set();
casos.forEach(({ d, r: q }, i) => { const c = calcularMecanicista(d), r = c.resultado, id = 'caso ' + i; exige(c.ok && r, id + ' rechazado: ' + c.errores); if (!r) return;
  si += q.cumple; puntos.add(q.ptCarpeta); cerca(r.FS, q.FS, id + ' FS', 1e-6); cerca(r.N, q.N, id + ' N', 1e-6);
  cerca(r.carpeta.epsilon, q.etCarpeta, id + ' εt'); cerca(r.subrasante.epsilon, q.ezSub, id + ' εz'); cerca(r.subrasante.sz, q.szSub, id + ' σz');
  cerca(r.deflexion.centro, q.D0, id + ' D0'); cerca(r.deflexion.maxima, q.uz, id + ' uz'); cerca(r.deflexion.Nadm, q.Nad, id + ' Nad', 5e-3);
  if (q.NfCarpeta == null) exige(r.carpeta.Nadm === Infinity && r.carpeta.dano === 0, id + ' carpeta comprimida'); else { cerca(r.carpeta.Nadm, q.NfCarpeta, id + ' Nf', 5e-3); cerca(r.carpeta.dano, q.dFat, id + ' daño', 5e-3); }
  cerca(r.subrasante.Nadm, q.Nd, id + ' Nd', 5e-3); cerca(r.subrasante.dano, q.dAhu, id + ' huella', 5e-3);
  if (d.base.tratamiento === 'cemento') { cem++; cerca(r.base?.epsilon, q.etBase, id + ' εt base'); cerca(r.base?.dano, q.dBase, id + ' daño base', 2e-2); } else exige(r.base == null, id + ' base granular sin veredicto');
  exige(r.cumple === q.cumple, id + ' cumple'); exige(q.cumple || c.avisos.length > 0, id + ' sin aviso'); exige((Math.abs(4 * Math.PI * (d.carga.a / 100) ** 2 * d.carga.q / 80 - 1) > 0.05) === c.avisos.some((t) => /eje/i.test(t) && /kN/.test(t)), id + ' aviso de eje distinto de 80 kN'); });
exige(si >= 15 && casos.length - si >= 15 && cem >= 15, 'cobertura ' + [si, cem, [...puntos]]);
// 4. Curva de daño y carpeta mínima.
for (const { i, minima, serie } of series) { const m = carpetaMinima(casos[i].d); exige(m.h === minima, 'carpeta mínima ' + i + ': ' + m.h + ' / ' + minima); exige(m.serie.length === serie.length, 'serie ' + i);
  serie.forEach(([h, f, b, a], k) => { const s = m.serie[k] ?? {}; exige(s.h === h, 'serie h'); for (const [x, y, n] of [[s.carpeta, f, 'fatiga'], [s.base ?? 0, b, 'base'], [s.subrasante, a, 'huella']]) exige(Math.abs(x - y) <= 2e-2 * Math.abs(y) + 1e-9, `serie ${i} h ${h} ${n}: ${x} / ${y}`); }); }
{ const t = (f) => { const a = process.hrtime.bigint(); f(); return Number(process.hrtime.bigint() - a) / 1e6; }; calcularMecanicista(ej); const a = t(() => calcularMecanicista(ej)), b = t(() => carpetaMinima(ej)); exige(a < 150 && b < 2000, 'tiempo ' + [a, b].map(Math.round) + ' ms'); console.log('tiempos', Math.round(a), 'y', Math.round(b), 'ms'); }
// 5. Entradas que se rechazan.
const con = (k, x) => ({ ...ej, [k]: { ...ej[k], ...x } });
for (const [t, d] of [['sin W18', { ...ej, W18: null }], ['R 49', { ...ej, R: 49 }], ['R 100', { ...ej, R: 100 }], ['So negativa', { ...ej, So: -1 }], ['C cero', { ...ej, C: 0 }], ['espesor cero', con('carpeta', { h: 0 })], ['E negativo', con('base', { E: -1 })], ['ν 0.51', con('subrasante', { nu: 0.51 })], ['ν negativa', con('carpeta', { nu: -0.1 })], ['ruedas encimadas', con('carga', { D: 20 })], ['presión cero', con('carga', { q: 0 })], ['tratamiento', con('base', { tratamiento: 'x' })], ['NaN', con('carpeta', { E: NaN })], ['vacío', undefined]]) { const c = calcularMecanicista(d); exige(!c.ok && !c.resultado && c.errores.length, t + ' debió rechazarse'); }
exige(calcularMecanicista({ ...ej, subbase: null }).ok, 'sin subbase');
// 6. Memoria.
try { const { memoriaMecanicistaHtml } = require(R + 'draw/memoriaMecanicista'), c = calcularMecanicista(ej), h = memoriaMecanicistaHtml(ej, { ...c.resultado, avisos: c.avisos, notas: c.notas }, {}).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  for (const [t, x] of [['εt', /205\.99/], ['εz', /475\.54/], ['daño por fatiga', /8\.94/], ['daño por huella', /14\.35/], ['F.S.', /3\.68/], ['deflexión', /0\.65\|? ?mm/], ['veredicto', /No cumple/], ['carpeta mínima', /29\.00/], ['cita de fatiga', /p(p)?\. 29/], ['cita de huella', /34/], ['cita de carga', /p(p)?\. 48/], ['Asphalt Institute', /Asphalt Institute/], ['Burmister', /Burmister/]]) exige(x.test(h), 'memoria: ' + t);
  exige(!/NaN|undefined|Infinity/.test(h), 'memoria con valores rotos'); } catch (e) { exige(false, 'memoria: ' + e.message); }
console.log(casos.length + ' casos, ' + si + ' cumplen, ' + cem + ' con base de cemento'); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
