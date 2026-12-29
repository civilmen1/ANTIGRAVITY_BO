#!/usr/bin/env node
// Losa sin vigas de la tarea 189 (NSR-10 C.9.5.3.2, C.11.11, C.13.3 y C.13.6) y fisuración de la losa en una dirección (C.10.6.4). Cálculo de referencia propio.
const raiz = __dirname + '/../apps/frava-losa/src/calc/';
let calcularSinVigas;
try { ({ calcularSinVigas } = require(raiz + 'sinVigas')); } catch (e) { console.log('FALLA falta calcularSinVigas: ' + e.message.split('\n')[0]); if (!process.argv.includes('--ver')) process.exit(1); }
const { calcularUnaDireccion } = require(raiz + 'unaDireccion');
let fallas = 0;
const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const area = (db) => Math.PI * db * db / 4, abajo = (s) => 10 * Math.floor(s / 10 + 1e-9), arriba = (x) => Math.ceil(x - 1e-9);

// Momento resistente de un ancho b con acero As, y acero para un momento por bisección (método distinto del de la app).
function mn(b, d, fc, fy, As) {
  const beta = fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7), a = As * fy / (0.85 * fc * b), et = 0.003 * (d * beta / a - 1);
  const ey = fy / 200000, phi = et >= 0.005 ? 0.9 : et <= ey ? 0.65 : 0.65 + 0.25 * (et - ey) / (0.005 - ey);
  return { M: phi * As * fy * (d - a / 2) / 1e6, et };
}
function acero(M, b, d, fc, fy) {
  const f = (A) => 0.9 * A * fy * (d - A * fy / (1.7 * fc * b)) / 1e6, tope = 0.85 * fc * b * d / fy;
  if (f(tope) < M) return null;
  let lo = 0, hi = tope;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) < M) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// Propiedades de la sección crítica por integración numérica de sus caras. cara: [x0, y0, x1, y1] en mm. El momento actúa según x.
function propiedades(caras, d) {
  const N = 4000; let A = 0, S = 0;
  const pedazos = [];
  for (const [x0, y0, x1, y1] of caras) { const L = Math.hypot(x1 - x0, y1 - y0) / N; for (let i = 0; i < N; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / N; pedazos.push([x, L]); A += L * d; S += L * d * x; } }
  const xg = S / A; let J = 0, c = 0;
  for (const [x, L] of pedazos) J += L * d * (x - xg) ** 2;
  for (const [x0, y0, x1] of caras) { if (x0 !== x1) J += Math.abs(x1 - x0) * d ** 3 / 12; c = Math.max(c, Math.abs(x0 - xg), Math.abs(x1 - xg)); }
  const xs = caras.flatMap(([x0, , x1]) => [x0, x1]);
  return { A, J, xg, cDentro: Math.max(...xs) - xg, cFuera: xg - Math.min(...xs) };
}
function referencia(p) {
  const { h, fc, fy, recubrimiento: rec, diametro: db } = p, L = [p.l1, p.l2], C = [p.c1, p.c2], ext = [p.vano1 === 'extremo', p.vano2 === 'extremo'], area1 = area(db);
  const q = {}, raizFc = Math.min(Math.sqrt(fc), 8.3), muerta = p.pesoHormigon * h / 1000 + p.cargaMuerta;
  q.qDu = p.factorMuerta * muerta; q.qLu = p.factorViva * p.cargaViva; q.qu = q.qDu + q.qLu;
  const ln = L.map((l, i) => l - C[i] / 1000), lnMayor = Math.max(...ln);
  const tabla = ext.some(Boolean) ? [33, 30, 28] : [36, 33, 31], t = tabla.map((k) => lnMayor * 1000 / k);
  q.hMinimo = Math.max(125, fy <= 420 ? t[0] + (t[1] - t[0]) * (fy - 280) / 140 : t[1] + (t[2] - t[1]) * (fy - 420) / 100);
  q.cumpleEspesor = h >= q.hMinimo - 1e-9;
  q.cumpleMetodo = p.vanos1 >= 3 && p.vanos2 >= 3 && Math.max(...L) / Math.min(...L) <= 2 && p.cargaViva <= 2 * muerta;
  const dExt = h - rec - db / 2, primera = ln[0] >= ln[1] ? 0 : 1; q.dPunzonamiento = h - rec - db;
  const AsMin1 = (fy < 420 ? 0.002 : Math.max(0.0014, 0.0018 * 420 / fy)) * h * 1000, sMax = Math.min(2 * h, 450), bCol = 500 * Math.min(...L);
  q.cumpleFlexion = true; q.cumpleCortante = true;
  const d = [0, 1].map((i) => (i === primera ? dExt : dExt - db));
  q.direcciones = [0, 1].map((i) => {
    const j = 1 - i, lnE = Math.max(ln[i], 0.65 * L[i]), Mo = q.qu * L[j] * lnE ** 2 / 8, k = ext[i] ? [0.70, 0.52, 0.26] : [0.65, 0.35, null];
    const anchos = { columna: bCol, central: 1000 * L[j] - bCol }, franjas = {};
    for (const [f, reparto] of [['columna', [0.75, 0.60, 1]], ['central', [0.25, 0.40, 0]]]) {
      const ancho = anchos[f]; franjas[f] = { ancho };
      ['negInterior', 'positivo', 'negExterior'].forEach((z, n) => {
        if (k[n] === null) { franjas[f][z] = null; return; }
        const M = k[n] * Mo * reparto[n], AsReq = acero(M, ancho, d[i], fc, fy), r = { M, d: d[i], AsReq };
        if (AsReq === null) { r.s = null; r.cumple = false; } else {
          r.As = Math.max(AsReq, AsMin1 * ancho / 1000); r.s = abajo(Math.min(area1 * ancho / r.As, sMax));
          if (r.s < db + Math.max(25, db)) { r.s = null; r.cumple = false; } else { r.barras = arriba(ancho / r.s); r.AsProvisto = area1 * ancho / r.s; const m = mn(ancho, d[i], fc, fy, r.AsProvisto); r.phiMn = m.M; r.cumple = m.M >= M - 1e-9 && m.et >= 0.004; }
        }
        if (!r.cumple) q.cumpleFlexion = false;
        franjas[f][z] = r;
      });
    }
    // Equilibrio del vano extremo: el apoyo interior recibe la diferencia de momentos.
    const extra = ext[i] ? (0.70 - 0.26) * Mo / ln[i] : 0, Vu = q.qu * L[j] * (ln[i] / 2 - d[i] / 1000) + extra, phiVc = 0.75 * 0.17 * raizFc * 1000 * L[j] * d[i] / 1000;
    if (Vu > phiVc) q.cumpleCortante = false;
    return { ln: ln[i], d: d[i], Mo, extra, franjas, cortante: { Vu, phiVc, cumple: Vu <= phiVc } };
  });
  const dp = q.dPunzonamiento, dm = dp / 1000, D = q.direcciones, vn = (bo, as) => { const b = Math.max(...C) / Math.min(...C); return 0.75 * raizFc * Math.min(0.17 * (1 + 2 / b), 0.083 * (as * dp / bo + 2), 0.33); };
  const desb = (i, ancho) => 0.07 * 0.5 * q.qLu * ancho * ln[i] ** 2;       // C.13-7 con vanos iguales
  const gama = (b1, b2) => 1 / (1 + 2 / 3 * Math.sqrt(b1 / b2)), flex = (i, M, gf, ancho, zona) => {
    const Mf = gf * M, AsReq = acero(Mf, ancho, d[i], fc, fy), f = D[i].franjas.columna, disp = f[zona]?.s ? area1 * ancho / f[zona].s : 0;
    if (AsReq === null) return { ancho, Mf, AsReq, barrasExtra: null, ok: false };
    const barrasExtra = Math.max(0, arriba((AsReq - disp) / area1)); return { ancho, Mf, AsReq, AsDisponible: disp, barrasExtra, ok: disp > 0 && mn(ancho, d[i], fc, fy, disp + barrasExtra * area1).et >= 0.004 };
  };
  const [c1, c2] = C; q.columnas = [];
  const caja = (x, y) => [[0, 0, x, 0], [x, 0, x, y], [x, y, 0, y], [0, y, 0, 0]];
  { // interior
    const x = c1 + dp, y = c2 + dp, bo = 2 * (x + y), v = vn(bo, 40), Vu = q.qu * (L[0] * L[1] - x * y / 1e6) + D[0].extra + D[1].extra;
    const T = [0, 1].map((i) => { const [b1, b2] = i ? [y, x] : [x, y], P = propiedades(caja(b1, b2), dp), M = desb(i, L[1 - i]), gf = gama(b1, b2), vu = Vu * 1000 / P.A + (1 - gf) * M * 1e6 * b1 / 2 / P.J; return { direccion: i + 1, M, gammaF: gf, J: P.J, vu, ...flex(i, M, gf, C[1 - i] + 3 * h, 'negInterior') }; });
    q.columnas.push({ tipo: 'interior', direccion: null, bo, Vu, phiVc: v * bo * dm, phiVn: v, T });
  }
  for (const i of [0, 1]) if (ext[i]) { // borde normal a la dirección i
    const j = 1 - i, b1 = C[i] + dp / 2, b2 = C[j] + dp, bo = 2 * b1 + b2, v = vn(bo, 30), trib = L[i] / 2 + C[i] / 2000;
    const Vu = q.qu * (trib * L[j] - b1 * b2 / 1e6), phiVc = v * bo * dm, u = [[0, 0, b1, 0], [b1, 0, b1, b2], [b1, b2, 0, b2]], P = propiedades(u, dp), M = 0.3 * D[i].Mo;
    let gf = gama(b1, b2), modo = 'excentricidad', vm = (1 - gf) * M * 1e6 / P.J, vu = Math.max(Vu * 1000 / P.A + vm * P.cDentro, Math.abs(Vu * 1000 / P.A - vm * P.cFuera));
    if (vu > v && Vu <= 0.75 * phiVc) { gf = 1; modo = 'flexion'; vu = Vu * 1000 / P.A; }
    const Q = propiedades(u.map(([a, b, c, e]) => [b, a, e, c]), dp), Mp = desb(j, trib), gp = gama(b2, b1);
    q.columnas.push({ tipo: 'borde', direccion: i + 1, bo, Vu, phiVc, phiVn: v, T: [{ direccion: i + 1, M, gammaF: gf, modo, J: P.J, vu, ...flex(i, M, gf, C[j] + 3 * h, 'negExterior') },
      { direccion: j + 1, M: Mp, gammaF: gp, J: Q.J, vu: Vu * 1000 / Q.A + (1 - gp) * Mp * 1e6 * b2 / 2 / Q.J, ...flex(j, Mp, gp, C[i] + 1.5 * h, 'negInterior') }] });
  }
  if (ext[0] && ext[1]) { // esquina: solo se admite con γf = 1 (C.13.5.3.3(a))
    const x = c1 + dp / 2, y = c2 + dp / 2, bo = x + y, v = vn(bo, 20), t1 = L[0] / 2 + c1 / 2000, t2 = L[1] / 2 + c2 / 2000, Vu = q.qu * (t1 * t2 - x * y / 1e6), phiVc = v * bo * dm;
    q.columnas.push({ tipo: 'esquina', direccion: null, bo, Vu, phiVc, phiVn: v, limite: 0.5 * phiVc, T: [0, 1].map((i) => { const M = 0.3 * D[i].Mo * [t2, t1][i] / L[1 - i]; return { direccion: i + 1, M, gammaF: 1, vu: Vu * 1000 / (bo * dp), ...flex(i, M, 1, C[1 - i] + 1.5 * h, 'negExterior') }; }) });
  }
  q.cumplePunzonamiento = true; q.cumpleTransferencia = true;
  for (const c of q.columnas) { c.vuMax = Math.max(...c.T.map((t) => t.vu)); c.cumple = c.vuMax <= c.phiVn && (c.tipo !== 'esquina' || c.Vu <= c.limite); if (!c.cumple) q.cumplePunzonamiento = false; if (c.T.some((t) => !t.ok)) q.cumpleTransferencia = false; }
  q.cumple = Object.keys(q).filter((k) => /^cumple/.test(k)).every((k) => q[k]);
  return q;
}
const base = { l1: 6, l2: 5.5, c1: 450, c2: 450, h: 220, vano1: 'extremo', vano2: 'interior', vanos1: 3, vanos2: 3, fc: 25, fy: 420, recubrimiento: 20, diametro: 12, cargaMuerta: 1.5, cargaViva: 2, pesoHormigon: 24, factorMuerta: 1.2, factorViva: 1.6 };
const casos = [['inicial', {}], ['interior', { vano1: 'interior' }], ['esquina', { vano2: 'extremo' }], ['borde en 2', { vano1: 'interior', vano2: 'extremo' }], ['columna larga', { c1: 900, c2: 300 }], ['columna chica', { c1: 250, c2: 250 }], ['muy cargada', { cargaViva: 9 }],
  ['delgada', { h: 150 }], ['muy delgada', { h: 110 }], ['dos vanos', { vanos2: 2 }], ['alargada', { l1: 9, l2: 4.4, h: 320 }], ['fy 350', { fy: 350 }], ['fy 500', { fy: 500 }], ["f'c 70", { fc: 70 }], ["f'c 35", { fc: 35, l1: 7.5, l2: 7.5, vano2: 'extremo', h: 260 }],
  ['Ø16', { diametro: 16, h: 280, l1: 8, l2: 7, c1: 600, c2: 500, cargaViva: 4 }], ['luz 2 mayor', { l1: 5, l2: 6.5, vano2: 'extremo', h: 240 }], ['esquina robusta', { l1: 5, l2: 5, c1: 600, c2: 600, vano2: 'extremo', h: 240 }], ['borde por flexión', { c1: 400, c2: 400, h: 230 }], ['sobrecarga extrema', { cargaViva: 40 }]];
const cerca = (a, b) => (b === null || b === undefined ? a == null : typeof b === 'number' ? typeof a === 'number' && Math.abs(a - b) <= 2e-4 * Math.max(1, Math.abs(b)) : a === b);
if (calcularSinVigas) {
  for (const [t, x] of casos) {
    const p = { ...base, ...x }, w = referencia(p), sal = calcularSinVigas(p), q = sal.resultado;
    if (!sal.ok) { exige(false, `${t}: ${sal.errores.join(' ')}`); continue; }
    const mira = (a, b, ruta) => { for (const k in b) if (b[k] && typeof b[k] === 'object') mira(a?.[k], b[k], `${ruta}.${k}`); else exige(cerca(a?.[k], b[k]), `${t}: ${ruta}.${k} = ${a?.[k]}, se espera ${b[k]}`); };
    const { direcciones, columnas, ...planos } = w; mira(q, planos, 'resultado');
    direcciones.forEach((D, i) => { const { extra, ...r } = D; mira(q.direcciones?.[i], r, `direcciones[${i}]`); });
    exige(q.columnas?.length === columnas.length, t + ': número de columnas revisadas');
    columnas.forEach(({ T, limite, ...c }, i) => { const a = q.columnas?.[i]; mira(a, c, `columnas[${i}]`); T.forEach(({ ok, ...r }, n) => mira(a?.transferencias?.[n], { ...r, cumple: ok }, `columnas[${i}].transferencias[${n}]`)); });
    exige(q.cumple || sal.avisos.length > 0, t + ': no cumple y no avisa');
  }
  for (const [t, x] of [['luz', { l1: 0 }], ['columna mayor que la luz', { c1: 6500 }], ['fy fuera de la tabla', { fy: 550 }], ['vano', { vano1: 'otro' }], ['vanos', { vanos1: 2.5 }], ['carga', { cargaViva: -1 }], ['espesor', { h: 30 }]]) exige(calcularSinVigas({ ...base, ...x }).ok === false, t + ': debe rechazarse');
}
// Losa en una dirección: separación máxima por fisuración (C.10.6.4) y límite de √f'c (C.11.1.2).
const una = { tramo: 'simple', vanos: 3, apoyoExterior: 'viga', ln: 3.6, h: 180, diametro: 10, fc: 21, fy: 420, recubrimiento: 20, cargaMuerta: 1.5, cargaViva: 2 };
for (const [t, x] of [['una dirección', {}], ['recubrimiento 50', { recubrimiento: 50 }], ['fy 280', { fy: 280 }], ['fy 500', { fy: 500, h: 220 }], ['delgada', { h: 90, ln: 1.5 }], ["f'c 70", { fc: 70 }], ['Ø16', { diametro: 16 }], ['interior', { tramo: 'interior', diametro: 16, h: 160 }]]) {
  const p = { ...una, ...x }, r = calcularUnaDireccion(p).resultado, fs = 2 * p.fy / 3, tope = Math.min(3 * p.h, 450, 380 * 280 / fs - 2.5 * p.recubrimiento, 300 * 280 / fs);
  exige(cerca(r.sMax, tope), `${t}: sMax = ${r.sMax}, se espera ${tope}`);
  for (const k in r.franjas) if (r.franjas[k]) exige(r.franjas[k].s <= tope + 1e-9, `${t}: ${k} con s = ${r.franjas[k].s}, tope ${tope}`);
  exige(cerca(r.phiVc, 0.75 * 0.17 * Math.min(Math.sqrt(p.fc), 8.3) * (p.h - p.recubrimiento - p.diametro / 2)), `${t}: φVc = ${r.phiVc}`);
}
console.log(fallas + ' fallas');
if (process.argv.includes('--ver')) for (const [t, x] of casos) { const w = referencia({ ...base, ...x }); console.log(t, Object.entries(w).filter(([k]) => /cumple|hMin/.test(k)).map(([k, v]) => k.replace('cumple', '') + '=' + (typeof v === 'number' ? v.toFixed(1) : v ? 'sí' : 'NO')).join(' '), '|', w.columnas.map((c) => `${c.tipo}${c.direccion ?? ''} V${c.Vu.toFixed(0)}/${c.phiVc.toFixed(0)} v${c.vuMax.toFixed(2)}/${c.phiVn.toFixed(2)} ${c.T.map((k) => (k.modo ?? '') + '+' + k.barrasExtra).join(',')}`).join(' · ')); }
if (process.argv.includes('--ver')) console.dir(referencia(base), { depth: 6 });
process.exit(fallas ? 1 : 0);
