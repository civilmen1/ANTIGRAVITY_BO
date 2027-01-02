#!/usr/bin/env node
// Torsión en viga, tarea 223 (NSR-10 C.11.5, codex/fuentes/torsion.md). Cálculo de referencia propio y revisión directa de cada artículo.
const A = __dirname + '/../apps/frava-viga/src/';
let T, D, M, P, G;
try { T = require(A + 'calc/torsion'); D = require(A + 'ui/datos'); M = require(A + 'draw/memoriaTorsion'); P = require(A + 'draw/planosViga'); G = require(A + 'draw/armadoTorsion'); } catch (e) { console.log('FALLA falta la obra de torsión: ' + e.message.split('\n')[0]); process.exit(1); }
let fallas = 0, casos = 0, considerados = 0, rechazados = 0;
const exige = (ok, t) => { if (!ok && ++fallas <= 40) console.log('FALLA ' + t); };
const igual = (id, k, a, b) => exige(a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b))), `${id}: ${k} = ${a}, se esperaba ${b}`);
const ab = (x) => Math.PI * x * x / 4, arriba = (x) => Math.ceil(x - 1e-9), beta = (fc) => (fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7));
const base = { b: 300, h: 500, fc: 21, fy: 420, fyt: 420, recubrimiento: 40, estribo: 10, ramas: 2, diametro: 20, diametroTorsion: 12, caraTraccion: 'superior', Mu: 100, Vu: 90, Tu: 15, origen: 'equilibrio', ladosAla: 0, hf: 150 };

function referencia(p) {
  const { b, h, fc, fy, recubrimiento: rec, estribo: de, ramas: n } = p, R = Math.min(Math.sqrt(fc), 8.3), fyd = Math.min(p.fyt, 420), fyl = Math.min(fy, 420), cc = rec + de, d = h - cc - p.diametro / 2, q = { d };
  let Acp = b * h, pcp = 2 * b + 2 * h; q.usaAla = false;
  if (p.ladosAla) { const e = Math.min(h - p.hf, 4 * p.hf), A2 = Acp + p.ladosAla * e * p.hf, p2 = pcp + 2 * p.ladosAla * e; if (A2 * A2 / p2 >= Acp * Acp / pcp) { Acp = A2; pcp = p2; q.usaAla = true; } }
  const forma = Acp * Acp / pcp / 1e6; q.Acp = Acp; q.pcp = pcp; q.Tumbral = 0.06225 * R * forma; q.Tmaximo = 0.2475 * R * forma; q.considera = p.Tu >= q.Tumbral;
  q.Td = !q.considera ? 0 : p.origen === 'equilibrio' ? p.Tu : Math.min(p.Tu, q.Tmaximo);
  q.xo = b - 2 * rec - de; q.yo = h - 2 * rec - de; q.Aoh = q.xo * q.yo; q.ph = 2 * (q.xo + q.yo); q.Ao = 0.85 * q.Aoh;
  const Vc = 0.17 * R * b * d / 1000, VsMax = 0.66 * R * b * d / 1000, exigeV = p.Vu > 0.375 * Vc, Vs = exigeV ? Math.max(0, p.Vu / 0.75 - Vc) : 0;
  q.esfuerzo = Math.hypot(1000 * p.Vu / b / d, q.Td * 1e6 * q.ph / 1.7 / q.Aoh ** 2); q.esfuerzoMax = 0.75 * (0.17 + 0.66) * R; q.cumpleSeccion = q.esfuerzo <= q.esfuerzoMax; q.cumpleCortante = Vs <= VsMax;
  q.Atr = q.Td * 1e6 / (1.5 * q.Ao * fyd); q.Avs = Vs * 1000 / fyd / d; const Ab = ab(de), sV = Vs > VsMax / 2 ? Math.min(d / 4, 300) : Math.min(d / 2, 600);
  const min = Math.max(0.062 * Math.sqrt(fc), 0.35) * b / fyd, lim = []; if (q.considera) lim.push(Ab / (q.Avs / n + q.Atr), 2 * Ab / min, q.ph / 8, 300); else if (exigeV) lim.push(n * Ab / min, Vs ? n * Ab / q.Avs : Infinity); if (exigeV) lim.push(sV);
  q.s = lim.length ? 10 * Math.floor(Math.min(...lim) / 10 + 1e-9) : null; q.phiTn = q.considera ? 1.5 * q.Ao * (Ab - q.Avs * q.s / n) * fyd / q.s / 1e6 : null; q.minEstribo = min;
  q.Al = q.Atr * q.ph * fyd / fyl; q.AlMin = q.considera ? Math.max(0, 0.42 * Math.sqrt(fc) * Acp / fyl - Math.max(q.Atr, 0.175 * b / fyd) * q.ph * fyd / fyl) : 0; q.AlReq = Math.max(q.Al, q.AlMin);
  const fs = 2 * fy / 3, fis = Math.min(106400 / fs - 2.5 * cc, 84000 / fs), sep = h > 900 ? Math.min(300, fis) : 300, abT = ab(p.diametroTorsion); let k = 0;
  if (q.considera) while (k < 200 && (q.yo / (k + 1) > sep + 1e-9 || q.AlReq * q.yo / (k + 1) / q.ph > abT + 1e-9)) k++; q.niveles = k; q.cumpleLateral = !k || q.yo / (k + 1) - p.diametroTorsion >= 25 - 1e-9;
  q.AlCara = q.AlReq * (q.xo + q.yo / (k + 1)) / q.ph; q.AlLado = q.considera ? q.AlReq * q.yo / (k + 1) / q.ph : 0;
  const m = p.Mu * 1e6 / 0.9 / (0.85 * fc * b * d * d); q.armado = m <= 0.5; if (!q.armado) { q.cumple = false; return q; }
  const AsReq = (1 - Math.sqrt(1 - 2 * m)) * 0.85 * fc * b * d / fy, AsMin = Math.max(0.25 * Math.sqrt(fc), 1.4) * b * d / fy; q.AsFlexion = p.Mu ? Math.max(AsReq, Math.min(AsMin, AsReq * 4 / 3)) : 0;
  const util = (x) => b - 2 * cc - x, borde = q.considera ? arriba(q.xo / 300) + 1 : 2; q.nTraccion = Math.max(2, borde, arriba((q.AsFlexion + q.AlCara) / ab(p.diametro)), p.Mu ? arriba(util(p.diametro) / fis) + 1 : 2); q.nCompresion = Math.max(2, borde, arriba(q.AlCara / abT));
  const cabe = (x, c) => c <= 1 + Math.floor(util(x) / (x + Math.max(25, x)) + 1e-9); q.cumpleCabida = cabe(p.diametro, q.nTraccion) && cabe(p.diametroTorsion, q.nCompresion);
  const et = (As) => { const c = As * fy / (0.85 * fc * b) / beta(fc); return 0.003 * (d - c) / c; }; q.AsTraccion = q.nTraccion * ab(p.diametro); const As = q.AsTraccion - q.AlCara, e = et(As), phi = e >= 0.005 ? 0.9 : e <= fy / 2e5 ? 0.65 : 0.65 + 0.25 * (e - fy / 2e5) / (0.005 - fy / 2e5);
  q.phiMn = phi * As * fy * (d - As * fy / (1.7 * fc * b)) / 1e6; q.cumpleFlexion = !p.Mu || q.phiMn >= p.Mu - 1e-9; q.cumpleDuctilidad = !p.Mu || et(q.AsTraccion) >= 0.004; q.cumpleDiametro = !q.considera || Math.min(p.diametro, p.diametroTorsion) >= Math.max(10, 0.042 * q.s) - 1e-9;
  q.AlDispuesto = q.AsTraccion - q.AsFlexion + q.nCompresion * abT + 2 * k * abT; const a = beta(fc) * 3 * d / 7; q.AsMax = 0.85 * fc * b * a / fy; q.AsMinimo = p.Mu ? Math.min(AsMin, AsReq * 4 / 3) : 0;
  q.cumple = q.cumpleSeccion && q.cumpleCortante && q.cumpleLateral && q.cumpleCabida && q.cumpleFlexion && q.cumpleDuctilidad && q.cumpleDiametro; return q;
}
const claves = ['d', 'usaAla', 'Acp', 'pcp', 'Tumbral', 'Tmaximo', 'considera', 'Td', 'xo', 'yo', 'Aoh', 'ph', 'Ao', 'esfuerzo', 'esfuerzoMax', 'cumpleSeccion', 'cumpleCortante', 'Atr', 'Avs', 's', 'phiTn', 'Al', 'AlMin', 'AlReq', 'niveles', 'cumpleLateral', 'AlCara', 'AlLado'];
const conArmado = ['AsFlexion', 'nTraccion', 'nCompresion', 'cumpleCabida', 'AsTraccion', 'phiMn', 'cumpleFlexion', 'cumpleDuctilidad', 'cumpleDiametro'];
function probar(x) {
  const p = { ...base, ...x }, id = JSON.stringify(x), q = referencia(p), c = T.calcularTorsion(p); casos++;
  if (q.s != null && q.s < 10) { exige(!c.ok && c.errores.length, id + ': la separación menor de 1 cm debe ser un error'); return null; }
  if (!c.ok) { exige(false, `${id}: ${c.errores}`); return null; } const r = c.resultado; for (const k of claves) igual(id, k, r[k], q[k]); exige(r.armado === q.armado, id + ': armado'); if (q.armado) { for (const k of conArmado) { if (k === 'phiMn' && !p.Mu) continue; igual(id, k, r[k], q[k]); } }
  igual(id, 'cumple', r.cumple, q.cumple); exige(r.cumple || c.avisos.length, id + ': no cumple y no avisa'); if (q.considera) considerados++; if (!q.cumple) rechazados++;
  // Artículo por artículo, con lo que la app dispone.
  if (r.considera && r.armado && r.cumple) {
    const Ab = ab(p.estribo), fyd = Math.min(p.fyt, 420); exige(r.phiTn >= r.Td - 1e-9 && r.cumpleTorsion, id + ': C.11-20'); exige(r.s <= Math.min(r.ph / 8, 300) + 1e-9, id + ': C.11.5.6.1'); exige(2 * Ab / r.s >= q.minEstribo - 1e-9, id + ': C.11-23');
    exige(Ab / r.s >= r.Atr + r.Avs / p.ramas - 1e-9, id + ': CR11.5.3.8'); exige(r.nTraccion * ab(p.diametro) + (r.nCompresion + 2 * r.niveles) * ab(p.diametroTorsion) >= r.AsFlexion + r.AlReq - 1e-6, id + ': C.11-22 y C.11-24');
    exige(2 * r.AlCara + 2 * r.niveles * r.AlLado > r.AlReq - 1e-6, id + ': el reparto no suma AlReq'); igual(id, 'par interno', 2 * r.Ao * r.Atr * fyd * 0.75 / 1e6, r.Td); igual(id, 'prolongacion', r.prolongacion, p.b + r.d);
  }
  return { entrada: p, ...c };
}
const limpio = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'");
const controles = (h) => ((h.match(/<table class="controles">[\s\S]*?<\/table>/) || [''])[0].match(/<tr[\s\S]*?<\/tr>/g) || []).map((f) => (f.match(/<td[\s\S]*?<\/td>/g) || []).map((c) => c.replace(/<[^>]+>/g, '').trim()));
function documentos(x) {
  const id = 'documento ' + JSON.stringify(x), c = D.calcular('torsion', { ...D.inicialV2.torsion, ...x }); if (!c.ok) return exige(false, `${id}: ${c.errores}`);
  const d = c.entrada, r = c.resultado, q = referencia(d), h = M.memoriaTorsionHtml(d, r, {}), t = limpio(h), f = controles(h); exige(!/NaN|undefined|Infinity/.test(t), id + ': valores vacíos');
  const sincm = (z, y) => { const m = y.match(/(?<![A-Za-z’'])c\/ ?\d+(\.\d+)?(?! ?cm|\d|\.)/g); exige(!m, `${id}: ${z} trae separación sin cm: ${m}`); }; sincm('la memoria', t);
  for (const cita of r.considera ? ['C.11-18', 'C.11-21', 'C.11-22', 'C.11-23', 'C.11-24', 'C.11.5.6.1', 'C.11.5.6.2', '135°'] : ['C.11.5.1']) exige(t.includes(cita), `${id}: la memoria no cita ${cita}`);
  const ver = (rotulo, valor, limite, ok) => { const y = f.filter((z) => z[0] && z[0].startsWith(rotulo)); exige(y.length === 1, `${id}: «${rotulo}» aparece ${y.length} veces`); if (y.length !== 1) return; const n = (z) => +((z.match(/-?\d+(\.\d+)?(?=[^\d]*%)/) || ['NaN'])[0]), e = (v) => (v < 0.1 ? 0.0006 : 0.0052);
    exige(Math.abs(n(y[0][1]) - valor) <= e(valor) && Math.abs(n(y[0][2]) - limite) <= e(limite), `${id}: «${rotulo}» ${y[0][1]} ${y[0][2]}, se esperaba ${valor.toFixed(3)} y ${limite.toFixed(3)}`); exige((y[0][3] === 'Cumple') === ok, `${id}: «${rotulo}» dice ${y[0][3]}`); };
  if (r.considera && r.armado) { ver('Cuantía mínima · estribos cerrados', 200 * ab(d.estribo) / d.b / r.s, 100 * q.minEstribo / d.b, true); ver('Cuantía mínima · longitudinal de torsión', 100 * q.AlDispuesto / q.Acp, 100 * q.AlMin / q.Acp, q.AlDispuesto >= q.AlMin - 1e-6); }
  if (r.armado && d.Mu) { const a = d.b * q.d; ver('Cuantía mínima · tracción', 100 * q.AsTraccion / a, 100 * q.AsMinimo / a, true); ver('Cuantía máxima · tracción', 100 * q.AsTraccion / a, 100 * q.AsMax / a, q.cumpleDuctilidad); }
  if (r.armado) { const L = G.armadoTorsion(d, r); for (const [z, y] of [['la lámina', limpio(P.planoVigaHtml(L, {}))], ['el DXF', P.planoVigaDxf(L, {})]]) { sincm(z, y); exige(!/NaN|undefined/.test(y), `${id}: ${z} con valores vacíos`); if (r.s) exige(/c\/ ?\d+(\.\d+)? cm/.test(y), `${id}: ${z} no rotula los estribos en cm`); } }
  exige(t.includes(r.cumple ? 'Veredicto global · Cumple' : 'Veredicto global · No cumple'), id + ': veredicto de la memoria');
}
try {
  for (const k of Object.keys(base)) exige(D.inicialV2.torsion[k] === base[k], `valor inicial de ${k}`);
  // Caso a mano: 300 × 500, eje del estribo 210 × 410.
  const r0 = probar({}).resultado; igual('a mano', 'Aoh', r0.Aoh, 86100); igual('a mano', 'ph', r0.ph, 1240); exige(Math.abs(r0.Tumbral - 4.01) < 0.01, 'a mano: Tumbral ' + r0.Tumbral);
  for (const [b, h] of [[250, 400], [300, 500], [400, 600], [500, 400], [700, 700], [350, 1000]]) for (const fc of [21, 35, 70]) for (const Tu of [0, 3, 12, 30, 80]) for (const Vu of [0, 60, 250]) for (const Mu of [0, 90]) for (const origen of ['equilibrio', 'compatibilidad']) probar({ b, h, fc, Tu, Vu, Mu, origen });
  for (const x of [{ ladosAla: 1 }, { ladosAla: 2 }, { ladosAla: 2, hf: 60 }, { ladosAla: 1, hf: 300 }, { ladosAla: 2, hf: 120, origen: 'compatibilidad', Tu: 40 }, { ramas: 4, b: 500, Vu: 250, Tu: 30 }, { fy: 500, fyt: 500 }, { fy: 280, fyt: 280 }, { Mu: 900 }, { Mu: 260 }, { diametroTorsion: 10, Tu: 30 }, { estribo: 12, Tu: 35 }, { caraTraccion: 'inferior' }, { h: 1200, Tu: 60 }]) probar(x);
  for (const x of [{ Tu: -1 }, { Vu: -1 }, { Mu: -1 }, { ramas: 1 }, { ramas: 2.5 }, { origen: 'otro' }, { caraTraccion: 'otra' }, { ladosAla: 3 }, { ladosAla: 1, hf: 600 }, { ladosAla: 1, hf: 0 }]) exige(!T.calcularTorsion({ ...base, ...x }).ok, 'debe rechazar ' + JSON.stringify(x));
  for (const x of [{}, { Tu: 2 }, { Tu: 0, Vu: 20 }, { Mu: 0 }, { Tu: 40 }, { Mu: 900 }, { ladosAla: 2, origen: 'compatibilidad', Tu: 40, b: 400 }, { ramas: 4, b: 500, Vu: 250, Tu: 30 }, { h: 1000, b: 400, Tu: 60, caraTraccion: 'inferior' }]) documentos(x);
} catch (e) { exige(false, 'error al validar: ' + e.stack.split('\n').slice(0, 3).join(' ')); }
console.log(`${casos} casos, ${considerados} con torsión, ${rechazados} que no cumplen`); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
