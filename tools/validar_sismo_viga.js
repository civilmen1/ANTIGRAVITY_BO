#!/usr/bin/env node
// Viga de pórtico sísmico de la tarea 188 (NSR-10 C.21.3.4, C.21.5 y C.21.7). Cálculo de referencia propio.
let calcularSismica;
try { ({ calcularSismica } = require(__dirname + '/../apps/frava-viga/src/calc/vigaSismica')); } catch (e) { console.log('FALLA falta calcularSismica: ' + e.message.split('\n')[0]); process.exit(1); }
let fallas = 0;
const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const area = (db) => Math.PI * db * db / 4, abajo = (s) => 10 * Math.floor(s / 10 + 1e-9), arriba = (x) => Math.ceil(x - 1e-9);

// Momento por bisección del eje neutro: método distinto del de la app.
function momento({ b, fc, fy }, As, d, Asc, dc, ft) {
  const beta = fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7);
  const fs = (c) => Math.max(-ft, Math.min(fy, 600 * (c - dc) / c));
  let lo = 1e-3, hi = d;
  for (let i = 0; i < 200; i++) { const c = (lo + hi) / 2; if (0.85 * fc * beta * b * c + Asc * fs(c) > As * ft) hi = c; else lo = c; }
  const c = (lo + hi) / 2, a = beta * c;
  return (0.85 * fc * a * b * (d - a / 2) + Asc * fs(c) * (d - dc)) / 1e6;
}
function corte({ b, fc, fyt }, d, Vc, Av, Vu) {
  const r = Math.min(Math.sqrt(fc), 8.3), VsMax = 0.66 * r * b * d / 1000, F = Av * Math.min(fyt, 420);
  if (Vu <= 0.375 * Vc) return { s: Infinity, ok: true };
  const Vs = Math.max(0, Vu / 0.75 - Vc), max = Vs > VsMax / 2 ? Math.min(d / 4, 300) : Math.min(d / 2, 600);
  return { s: Math.min(F / Math.max(0.062 * Math.sqrt(fc) * b, 0.35 * b), max, Vs > 0 ? F * d / Vs / 1000 : Infinity), ok: Vs <= VsMax };
}
function referencia(p) {
  const des = p.disipacion === 'especial', { b, h, c1, c2, fc, fy, recubrimiento: rec, estribo: de, diametroSup: ds, diametroInf: di } = p, ln = p.ln * 1000, cc = rec + de;
  const dS = h - cc - ds / 2, dI = h - cc - di / 2, dMin = Math.min(dS, dI), As = (n) => n * area(ds), Ai = (n) => n * area(di);
  const neg = (nS, nI, ft) => momento(p, As(nS), dS, Ai(nI), cc + di / 2, ft), pos = (nS, nI, ft) => momento(p, Ai(nI), dI, As(nS), cc + ds / 2, ft);
  const q = { MnNegApoyo: neg(p.nSupApoyo, p.nInfApoyo, fy), MnPosApoyo: pos(p.nSupApoyo, p.nInfApoyo, fy), MnNegCentro: neg(p.nSupCentro, p.nInfCentro, fy), MnPosCentro: pos(p.nSupCentro, p.nInfCentro, fy),
    MprNeg: neg(p.nSupApoyo, p.nInfApoyo, 1.25 * fy), MprPos: pos(p.nSupApoyo, p.nInfApoyo, 1.25 * fy) };
  q.Msismo = des ? q.MprNeg + q.MprPos : q.MnNegApoyo + q.MnPosApoyo; q.Vsismo = q.Msismo / p.ln; q.Vgravedad = p.wu * p.ln / 2; q.Ve = q.Vsismo + q.Vgravedad; q.Vdiseno = Math.max(q.Ve, p.VuAnalisis);
  q.longitudConfinada = 2 * h; q.sinVc = des && q.Vsismo >= q.Vdiseno / 2;
  const Vc = 0.17 * Math.min(Math.sqrt(fc), 8.3) * b * dMin / 1000, Av = p.ramas * area(de);
  q.Vcentro = q.Vdiseno - p.wu * Math.min(2 * h, ln / 2) / 1000;
  const x = corte(p, dMin, q.sinVc ? 0 : Vc, Av, q.Vdiseno), y = corte(p, dMin, Vc, Av, q.Vcentro);
  const sc = q.separacionConfinada = abajo(Math.min(dMin / 4, 8 * Math.min(ds, di), 24 * de, 300, x.s)); q.separacionCentral = Math.max(sc, abajo(Math.min(dMin / 2, y.s)));
  const n = arriba((2 * h - 50) / sc) + 1, R = ln - 2 * (50 + (n - 1) * sc);
  if (sc > 0) { q.estribosPorExtremo = R > 0 ? n : null; q.totalEstribos = R > 0 ? 2 * n + arriba(R / q.separacionCentral) - 1 : arriba((ln - 100) / sc) + 1; }
  const libre = (m, db) => (b - 2 * cc - db) / (m - 1) - db, ramas = (m, db) => (libre(m, db) > 150 ? m : Math.ceil((m - 1) / 2) + 1);
  q.ramasMinimas = Math.max(ramas(p.nSupApoyo, ds), ramas(p.nInfApoyo, di));
  const r = Math.min(Math.sqrt(fc), 8.3), ldh = (db) => (des ? Math.max(8 * db, 150, fy * db / (5.4 * Math.sqrt(fc))) : Math.max(0.24 * fy * db / r, 8 * db, 150));
  q.ldhSup = ldh(ds); q.ldhInf = ldh(di);
  const emp = (m, db, t) => { const K = libre(m, db) >= db - 1e-9 ? (db <= 20 ? 2.1 : 1.7) : (db <= 20 ? 1.4 : 1.1); return Math.max(300, 1.3 * t * fy * db / (K * r)); };
  q.empalme = des ? { separacion: abajo(Math.min(dMin / 4, 100)), inferior: emp(p.nInfCentro, di, 1), superior: emp(p.nSupCentro, ds, h - cc - ds > 300 ? 1.3 : 1), disponible: ln - 4 * h } : null;
  if (q.empalme) q.empalme.cabe = Math.max(q.empalme.inferior, q.empalme.superior) <= q.empalme.disponible;
  const min = (d) => Math.max(0.25 * Math.sqrt(fc), 1.4) * b * d / fy, cu = (A, d) => A >= min(d) - 1e-6 && A <= 0.025 * b * d + 1e-6, cabe = (m, db) => libre(m, db) >= Math.max(25, db) - 1e-6;
  q.cumpleGeometria = des ? ln >= 4 * Math.max(dS, dI) && b >= Math.min(0.3 * h, 250) && b <= c2 + 2 * Math.min(c2, 0.75 * c1) : b >= 200 && p.excentricidad <= 0.25 * c2;
  q.cumpleHormigon = !des || fc >= 21; q.cumpleCuantia = cu(As(p.nSupApoyo), dS) && cu(As(p.nSupCentro), dS) && cu(Ai(p.nInfApoyo), dI) && cu(Ai(p.nInfCentro), dI);
  q.cumpleBarras = des || Math.min(ds, di) >= 12; q.cumpleCabida = cabe(p.nSupApoyo, ds) && cabe(p.nInfCentro, di);
  const [k, m] = des ? [2, 4] : [3, 5], cara = Math.max(q.MnNegApoyo, q.MnPosApoyo) / m;
  q.cumpleMomentos = q.MnPosApoyo >= q.MnNegApoyo / k && q.MnNegCentro >= cara && q.MnPosCentro >= cara;
  q.cumpleEstribo = de >= 10; q.cumpleRamas = p.ramas >= q.ramasMinimas; q.cumpleCortante = x.ok && y.ok && sc > 0; q.cumpleNudo = !des || c1 >= 20 * Math.max(ds, di);
  q.cumple = Object.keys(q).filter((c) => /^cumple/.test(c)).every((c) => q[c]);
  return q;
}
const base = { disipacion: 'moderada', b: 300, h: 500, ln: 5.4, c1: 400, c2: 400, excentricidad: 0, fc: 21, fy: 420, fyt: 420, recubrimiento: 40, estribo: 10, ramas: 2, diametroSup: 20, nSupApoyo: 3, nSupCentro: 2, diametroInf: 20, nInfApoyo: 2, nInfCentro: 2, wu: 25, VuAnalisis: 100 };
const D = { disipacion: 'especial' }, casos = [['inicial', {}], ['inicial DES', { ...D }], ['centro flojo', { nSupApoyo: 5, diametroSup: 25, diametroInf: 12, ramas: 3 }], ['DES con 3 abajo', { ...D, nInfApoyo: 3, nInfCentro: 3, ramas: 3 }],
  ['análisis manda', { ...D, VuAnalisis: 300 }], ['análisis manda DMO', { VuAnalisis: 420 }], ['ancho DMO', { b: 190, nSupApoyo: 2 }], ['ancho DES', { ...D, b: 230, h: 800 }], ['excéntrica', { excentricidad: 101 }],
  ['luz corta', { ...D, ln: 1.7 }], ['sin centro', { ln: 2.0 }], ['muy ancha', { ...D, b: 1150, c2: 400, nSupApoyo: 9, nSupCentro: 9, nInfApoyo: 9, nInfCentro: 9, ramas: 9 }], ['nudo', { ...D, diametroSup: 25, nSupApoyo: 3, nInfApoyo: 3, nInfCentro: 3 }],
  ["f'c bajo", { ...D, fc: 20 }], ["f'c alto", { ...D, fc: 42, fy: 500 }], ['barra de 10', { diametroSup: 10, nSupApoyo: 5, nSupCentro: 5 }], ['estribo de 8', { estribo: 8 }], ['no caben', { nSupApoyo: 7, ramas: 4 }],
  ['cuantía alta', { b: 250, h: 350, diametroSup: 25, nSupApoyo: 5, nSupCentro: 2, diametroInf: 25, ramas: 4 }], ['aplastada', { ...D, b: 250, h: 400, wu: 160, VuAnalisis: 700 }], ['grande', { ...D, b: 450, h: 800, ln: 7.5, c1: 600, c2: 600, diametroSup: 25, nSupApoyo: 5, nSupCentro: 3, diametroInf: 20, nInfApoyo: 4, nInfCentro: 4, ramas: 4, wu: 60, VuAnalisis: 350 }]];
for (const [t, x] of casos) {
  const p = { ...base, ...x }, w = referencia(p), s = calcularSismica(p), q = s.resultado;
  if (!s.ok) { exige(false, t + ': ' + s.errores.join(' ')); continue; }
  const plano = { ...q, ldhSup: q.ldhNudo?.superior, ldhInf: q.ldhNudo?.inferior };
  for (const k in w) {
    if (k === 'empalme') { if (!w[k]) exige(q[k] === null, t + ': empalme debe ser null'); else for (const j in w[k]) exige(typeof w[k][j] === 'boolean' ? q[k]?.[j] === w[k][j] : Math.abs(q[k]?.[j] - w[k][j]) < 1e-3, `${t}: empalme.${j} = ${q[k]?.[j]}, se espera ${w[k][j]}`); continue; }
    exige(typeof w[k] === 'number' ? Math.abs(plano[k] - w[k]) <= 1e-5 * Math.max(1, Math.abs(w[k])) : plano[k] === w[k], `${t}: ${k} = ${plano[k]}, se espera ${w[k]}`);
  }
  exige(q.cumple || s.avisos.length > 0, t + ': no cumple y no avisa');
}
for (const [t, x] of [['una barra', { nSupCentro: 1 }], ['más en el centro', { nSupCentro: 5 }], ['disipación', { disipacion: 'otra' }], ['luz', { ln: 0 }], ['ramas', { ramas: 1 }], ['abajo', { nInfApoyo: 3 }]]) exige(calcularSismica({ ...base, ...x }).ok === false, t + ': debe rechazarse');
console.log(fallas + ' fallas');
if (process.argv.includes('--ver')) console.log(referencia(base), referencia({ ...base, ...D }));
process.exit(fallas ? 1 : 0);

