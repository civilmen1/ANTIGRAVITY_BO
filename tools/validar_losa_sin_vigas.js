#!/usr/bin/env node
// Losa sin vigas de las tareas 189 y 211 (ábaco: codex/fuentes/losa-abaco.md) (NSR-10 C.9.5.3.2, C.11.11, C.13.3 y C.13.6) y fisuración de la losa en una dirección (C.10.6.4). Cálculo de referencia propio.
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
  const ab = p.hAbaco ? { h: p.hAbaco, l: [p.lAbaco1, p.lAbaco2] } : null, ha = ab ? ab.h : 0;
  const q = {}, raizFc = Math.min(Math.sqrt(fc), 8.3), muerta = p.pesoHormigon * h / 1000 + p.cargaMuerta;
  q.qDu = p.factorMuerta * muerta; q.qLu = p.factorViva * p.cargaViva; q.qu = q.qDu + q.qLu;
  const ln = L.map((l, i) => l - C[i] / 1000), lnMayor = Math.max(...ln);
  const califica = !!ab && ab.h >= h / 4 - 1e-9 && ab.l.every((x, i) => x >= L[i] / 3 - 1e-9), vuelo = ab ? ab.l.map((x, i) => (1000 * x - C[i]) / 2) : [0, 0];
  // Peso del ábaco: real en el punzonamiento, repartido en el panel para Mo y viga ancha.
  const qw = p.factorMuerta * p.pesoHormigon * ha / 1000, qm = q.qu + (ab ? qw * ab.l[0] * ab.l[1] / (L[0] * L[1]) : 0);
  q.abaco = ab ? { califica, qEquivalente: qm - q.qu } : null;
  const tabla = califica ? (ext.some(Boolean) ? [36, 33, 31] : [40, 36, 34]) : ext.some(Boolean) ? [33, 30, 28] : [36, 33, 31], t = tabla.map((k) => lnMayor * 1000 / k);
  q.hMinimo = Math.max(califica ? 100 : 125, fy <= 420 ? t[0] + (t[1] - t[0]) * (fy - 280) / 140 : t[1] + (t[2] - t[1]) * (fy - 420) / 100);
  q.cumpleEspesor = h >= q.hMinimo - 1e-9;
  q.cumpleMetodo = p.vanos1 >= 3 && p.vanos2 >= 3 && Math.max(...L) / Math.min(...L) <= 2 && p.cargaViva <= 2 * muerta;
  const dExt = h - rec - db / 2, primera = ln[0] >= ln[1] ? 0 : 1; q.dPunzonamiento = h + ha - rec - db;
  const ro = fy < 420 ? 0.002 : Math.max(0.0014, 0.0018 * 420 / fy), AsMin1 = ro * h * 1000, sMax = Math.min(2 * h, 450), bCol = 500 * Math.min(...L);
  q.cumpleFlexion = true; q.cumpleCortante = true;
  const d = [0, 1].map((i) => (i === primera ? dExt : dExt - db));
  q.direcciones = [0, 1].map((i) => {
    const j = 1 - i, lnE = Math.max(ln[i], 0.65 * L[i]), dNeg = d[i] + (califica ? Math.min(ha, vuelo[i] / 4) : 0), Mo = qm * L[j] * lnE ** 2 / 8, k = ext[i] ? [0.70, 0.52, 0.26] : [0.65, 0.35, null];
    const anchos = { columna: bCol, central: 1000 * L[j] - bCol }, franjas = {};
    for (const [f, reparto] of [['columna', [0.75, 0.60, 1]], ['central', [0.25, 0.40, 0]]]) {
      const ancho = anchos[f]; franjas[f] = { ancho };
      ['negInterior', 'positivo', 'negExterior'].forEach((z, n) => {
        if (k[n] === null) { franjas[f][z] = null; return; }
        const grueso = califica && f === 'columna' && n !== 1, b = grueso ? Math.min(ancho, 1000 * ab.l[j]) : ancho, du = grueso ? dNeg : d[i];
        const M = k[n] * Mo * reparto[n], AsReq = acero(M, b, du, fc, fy), r = { M, d: du, AsReq };
        if (AsReq === null) { r.s = null; r.cumple = false; } else {
          r.As = Math.max(AsReq, AsMin1 * ancho / 1000 + (grueso ? ro * ha * b : 0)); r.s = abajo(Math.min(area1 * ancho / r.As, sMax));
          if (r.s < db + Math.max(25, db)) { r.s = null; r.cumple = false; } else { r.barras = arriba(ancho / r.s); r.AsProvisto = area1 * ancho / r.s; const m = mn(b, du, fc, fy, r.AsProvisto); r.phiMn = m.M; r.cumple = m.M >= M - 1e-9 && m.et >= 0.004;
            if (grueso) { // donde termina el ábaco la losa vuelve a su espesor
              const t = vuelo[i] / 1000 / ln[i], otro = n === 0 ? (ext[i] ? k[2] : k[0]) : k[0], Mb = Math.max(0, reparto[n] * Mo * (k[n] + (otro - k[n]) * t - 4 * t * (1 - t)));
              const ld = Math.max(300, fy * db / ((db <= 20 ? 2.1 : 1.7) * raizFc)), corta = Math.min(1, Math.max(0, (200 * ln[i] - vuelo[i]) / ld)), As = r.AsProvisto * (1 + corta) / 2, mb = mn(ancho, d[i], fc, fy, As);
              r.bordeAbaco = { M: Mb, As, phiMn: mb.M, cumple: mb.M >= Mb - 1e-9 && mb.et >= 0.004 }; r.cumple = r.cumple && r.bordeAbaco.cumple;
            } }
        }
        if (!r.cumple) q.cumpleFlexion = false;
        franjas[f][z] = r;
      });
    }
    // Equilibrio del vano extremo: el apoyo interior recibe la diferencia de momentos.
    const extra = ext[i] ? (0.70 - 0.26) * Mo / ln[i] : 0, corte = (x, A) => ({ Vu: qm * L[j] * (ln[i] / 2 - x / 1000) + extra, phiVc: 0.75 * 0.17 * raizFc * A / 1000 });
    const pegada = corte(ab ? Math.min(d[i] + ha, vuelo[i]) : d[i], 1000 * L[j] * d[i] + (ab ? 1000 * ab.l[j] * ha : 0)), fueraAb = ab ? corte(vuelo[i] + d[i], 1000 * L[j] * d[i]) : null;
    const rige = fueraAb && fueraAb.Vu / fueraAb.phiVc > pegada.Vu / pegada.phiVc ? 'bordeAbaco' : 'columna', { Vu, phiVc } = rige === 'columna' ? pegada : fueraAb;
    if (Vu > phiVc) q.cumpleCortante = false;
    return { ln: ln[i], d: d[i], ...(ab ? { dNeg, vuelo: vuelo[i] } : {}), Mo, extra, franjas, longitudes: { larga: (califica ? 0.33 : 0.30) * ln[i], corta: 0.20 * ln[i] }, cortante: { Vu, phiVc, ...(ab ? { seccion: rige } : {}), cumple: Vu <= phiVc } };
  });
  const D = q.direcciones, caja = (x, y) => [[0, 0, x, 0], [x, 0, x, y], [x, y, 0, y], [0, y, 0, 0]];
  const desb = (i, ancho) => 0.07 * 0.5 * q.qLu * ancho * ln[i] ** 2;       // C.13-7 con vanos iguales
  const gama = (b1, b2) => 1 / (1 + 2 / 3 * Math.sqrt(b1 / b2)), flex = (i, Mf, ancho, zona) => {
    const dn = D[i].dNeg ?? d[i], AsReq = acero(Mf, ancho, dn, fc, fy), f = D[i].franjas.columna, disp = f[zona]?.s ? area1 * ancho / f[zona].s : 0;
    if (AsReq === null) return { ancho, Mf, AsReq, barrasExtra: null, ok: false };
    const barrasExtra = Math.max(0, arriba((AsReq - disp) / area1)); return { ancho, Mf, AsReq, AsDisponible: disp, barrasExtra, ok: disp > 0 && mn(ancho, dn, fc, fy, disp + barrasExtra * area1).et >= 0.004 };
  };
  // Sección crítica a dp/2 de una huella a × b. libres: direcciones cuyo borde queda al ras.
  const seccion = (huella, dp, libres, Vnodo) => {
    const lado = huella.map((c, i) => c + (libres.includes(i) ? dp / 2 : dp)), [x, y] = lado, n = [1, 0].map((i) => (libres.includes(i) ? 1 : 2)), bo = n[0] * x + n[1] * y;
    const beta = Math.max(...huella) / Math.min(...huella), as = [40, 30, 20][libres.length], v = 0.75 * raizFc * Math.min(0.17 * (1 + 2 / beta), 0.083 * (as * dp / bo + 2), 0.33), Vu = Vnodo(x * y / 1e6), phiVc = v * bo * dp / 1000;
    const M = (i) => libres.includes(i) ? 0.3 * D[i].Mo * (libres.includes(1 - i) ? L[1 - i] / 2 + C[1 - i] / 2000 : L[1 - i]) / L[1 - i] : desb(i, libres.includes(1 - i) ? L[1 - i] / 2 + C[1 - i] / 2000 : L[1 - i]);
    const T = (libres[0] === 1 ? [1, 0] : [0, 1]).map((i) => {
      if (libres.length === 2) return { direccion: i + 1, M: M(i), gammaF: 1, vu: Vu * 1000 / (bo * dp) };
      const [b1, b2] = i ? [y, x] : [x, y], normal = libres.includes(i), cara = normal ? [[0, 0, b1, 0], [b1, 0, b1, b2], [b1, b2, 0, b2]] : libres.length ? [[0, 0, 0, b2], [0, b2, b1, b2], [b1, b2, b1, 0]] : caja(b1, b2);
      const P = propiedades(cara, dp), vm = (1 - gama(b1, b2)) * M(i) * 1e6 / P.J, v0 = Vu * 1000 / P.A;
      let gf = gama(b1, b2), vu = Math.max(Math.abs(v0 + vm * P.cDentro), Math.abs(v0 - vm * P.cFuera)), modo = 'excentricidad';
      if (normal && vu > v && Vu <= 0.75 * phiVc) { gf = 1; modo = 'flexion'; vu = Math.abs(v0); }
      return { direccion: i + 1, M: M(i), gammaF: gf, J: P.J, vu, ...(normal ? { modo } : {}) };
    });
    const vuMax = Math.max(...T.map((t) => t.vu)), esq = libres.length === 2;
    return { bo, Vu, phiVc, phiVn: v, vuMax, cumple: vuMax <= v && (!esq || Vu <= 0.5 * phiVc), T };
  };
  const grupos = [[]]; for (const i of [0, 1]) if (ext[i]) grupos.push([i]); if (ext[0] && ext[1]) grupos.push([0, 1]);
  q.columnas = grupos.map((libres) => {
    const parte = (x, i) => (libres.includes(i) ? x / 2 + C[i] / 2000 : x), trib = parte(L[0], 0) * parte(L[1], 1), extra = libres.length ? 0 : D[0].extra + D[1].extra;
    const huella = ab ? ab.l.map((x, i) => 1000 * parte(x, i)) : null, Aab = ab ? huella[0] * huella[1] / 1e6 : 0;
    const r1 = seccion(C, q.dPunzonamiento, libres, (A) => q.qu * (trib - A) + qw * (Aab - A) + extra), r2 = ab ? seccion(huella, q.dPunzonamiento - ha, libres, (A) => q.qu * (trib - A) + qw * Aab + extra) : null;
    r1.T = r1.T.map((t, n) => { // el acero se concentra con el mayor γf de las dos secciones
      const i = t.direccion - 1, j = 1 - i, e = califica ? h + ha : h, libre = libres.includes(j); let ancho = C[j] + (libre ? 1.5 : 3) * e; if (califica) ancho = Math.min(ancho, huella[j]);
      return { ...t, ...flex(i, Math.max(t.gammaF, r2 ? r2.T[n].gammaF : 0) * t.M, ancho, libres.includes(i) ? 'negExterior' : 'negInterior') };
    });
    if (r2) r2.T.forEach((t) => delete t.ok);
    return { tipo: ['interior', 'borde', 'esquina'][libres.length], direccion: libres.length === 1 ? libres[0] + 1 : null, ...r1, ...(r2 ? { bordeAbaco: r2 } : {}) };
  });
  q.cumplePunzonamiento = true; q.cumpleTransferencia = true;
  q.uso = 0; for (const c of q.columnas) { const S = [c, c.bordeAbaco].filter(Boolean); q.uso = Math.max(q.uso, ...S.map((x) => x.vuMax / x.phiVn)); if (S.some((x) => !x.cumple)) q.cumplePunzonamiento = false; if (c.T.some((t) => !t.ok)) q.cumpleTransferencia = false; }
  q.cumple = Object.keys(q).filter((k) => /^cumple/.test(k)).every((k) => q[k]);
  return q;
}
const base = { l1: 6, l2: 5.5, c1: 450, c2: 450, h: 220, vano1: 'extremo', vano2: 'interior', vanos1: 3, vanos2: 3, fc: 25, fy: 420, recubrimiento: 20, diametro: 12, cargaMuerta: 1.5, cargaViva: 2, pesoHormigon: 24, factorMuerta: 1.2, factorViva: 1.6 };
const casos = [['inicial', {}], ['interior', { vano1: 'interior' }], ['esquina', { vano2: 'extremo' }], ['borde en 2', { vano1: 'interior', vano2: 'extremo' }], ['columna larga', { c1: 900, c2: 300 }], ['columna chica', { c1: 250, c2: 250 }], ['muy cargada', { cargaViva: 9 }],
  ['delgada', { h: 150 }], ['muy delgada', { h: 110 }], ['dos vanos', { vanos2: 2 }], ['alargada', { l1: 9, l2: 4.4, h: 320 }], ['fy 350', { fy: 350 }], ['fy 500', { fy: 500 }], ["f'c 70", { fc: 70 }], ["f'c 35", { fc: 35, l1: 7.5, l2: 7.5, vano2: 'extremo', h: 260 }],
  ['Ø16', { diametro: 16, h: 280, l1: 8, l2: 7, c1: 600, c2: 500, cargaViva: 4 }], ['luz 2 mayor', { l1: 5, l2: 6.5, vano2: 'extremo', h: 240 }], ['esquina robusta', { l1: 5, l2: 5, c1: 600, c2: 600, vano2: 'extremo', h: 240 }], ['borde por flexión', { c1: 400, c2: 400, h: 230 }], ['sobrecarga extrema', { cargaViva: 40 }],
  ...[['inicial', {}], ['interior', { vano1: 'interior' }], ['esquina', { vano2: 'extremo' }], ['corto', { lAbaco1: 1.5, lAbaco2: 1.5 }], ['poca proyección', { hAbaco: 40 }], ['muy saliente', { hAbaco: 250 }], ['rectangular', { c1: 600, c2: 300, lAbaco1: 2.8, lAbaco2: 1.9 }],
    ['delgada', { h: 180, l1: 7, l2: 7, lAbaco1: 2.4, lAbaco2: 2.4, hAbaco: 100, cargaViva: 5 }], ['columna chica', { c1: 250, c2: 250 }], ['muy cargada', { cargaViva: 9 }], ['losa que no llega fuera', { h: 150, cargaViva: 9, hAbaco: 150 }], ['Ø25', { diametro: 25, h: 260, l1: 8.5, l2: 8, lAbaco1: 2.9, lAbaco2: 3.9, cargaViva: 6, hAbaco: 120, c1: 600, c2: 600, vano2: 'extremo' }],
    ['falla fuera', { h: 150, cargaViva: 9, hAbaco: 200, lAbaco1: 1.4, lAbaco2: 1.3, c1: 500, c2: 500 }], ['falla fuera y califica', { h: 160, cargaViva: 8, hAbaco: 200, l1: 7.5, l2: 7, lAbaco1: 2.5, lAbaco2: 2.4, c1: 600, c2: 600, vano2: 'extremo' }],
    ['borde en 2', { vano1: 'interior', vano2: 'extremo', l1: 5, l2: 6.5, lAbaco1: 1.7, lAbaco2: 2.2 }], ['fy 500', { fy: 500 }], ['esquina robusta', { l1: 5, l2: 5, c1: 600, c2: 600, vano2: 'extremo', lAbaco1: 2.4, lAbaco2: 2.4 }]].map(([t, x]) => ['ábaco ' + t, { hAbaco: 80, lAbaco1: 2.2, lAbaco2: 2, ...x }])];
const cerca = (a, b) => (b === null || b === undefined ? a == null : typeof b === 'number' ? typeof a === 'number' && Math.abs(a - b) <= 2e-4 * Math.max(1, Math.abs(b)) : a === b);
if (calcularSinVigas) {
  for (const [t, x] of casos) {
    const p = { ...base, ...x }, w = referencia(p), sal = calcularSinVigas(p), q = sal.resultado;
    if (!sal.ok) { exige(false, `${t}: ${sal.errores.join(' ')}`); continue; }
    const mira = (a, b, ruta) => { for (const k in b) if (b[k] && typeof b[k] === 'object') mira(a?.[k], b[k], `${ruta}.${k}`); else exige(cerca(a?.[k], b[k]), `${t}: ${ruta}.${k} = ${a?.[k]}, se espera ${b[k]}`); };
    const { direcciones, columnas, ...planos } = w; mira(q, planos, 'resultado');
    direcciones.forEach((D, i) => { const { extra, ...r } = D; mira(q.direcciones?.[i], r, `direcciones[${i}]`); });
    exige(q.columnas?.length === columnas.length, t + ': número de columnas revisadas');
    columnas.forEach(({ T, bordeAbaco, ...c }, i) => { const a = q.columnas?.[i]; mira(a, c, `columnas[${i}]`); if (bordeAbaco) { const { T: U, ...s } = bordeAbaco; mira(a?.bordeAbaco, s, `columnas[${i}].bordeAbaco`); U.forEach((r, n) => mira(a?.bordeAbaco?.transferencias?.[n], r, `columnas[${i}].bordeAbaco.transferencias[${n}]`)); } T.forEach(({ ok, ...r }, n) => mira(a?.transferencias?.[n], { ...r, cumple: ok }, `columnas[${i}].transferencias[${n}]`)); });
    exige(q.cumple || sal.avisos.length > 0, t + ': no cumple y no avisa');
  }
  for (const [t, x] of [['luz', { l1: 0 }], ['columna mayor que la luz', { c1: 6500 }], ['fy fuera de la tabla', { fy: 550 }], ['vano', { vano1: 'otro' }], ['vanos', { vanos1: 2.5 }], ['carga', { cargaViva: -1 }], ['espesor', { h: 30 }], ['ábaco negativo', { hAbaco: -5, lAbaco1: 2.2, lAbaco2: 2 }], ['ábaco sin lado', { hAbaco: 80 }], ['ábaco menor que la columna', { hAbaco: 80, lAbaco1: 0.4, lAbaco2: 2 }], ['ábaco que sobresale menos que su proyección', { hAbaco: 200, lAbaco1: 0.8, lAbaco2: 2 }], ['ábaco dentro de su sección crítica', { hAbaco: 60, lAbaco1: 0.65, lAbaco2: 2 }], ['ábaco de más de media luz', { hAbaco: 80, lAbaco1: 3.1, lAbaco2: 2 }]]) exige(calcularSinVigas({ ...base, ...x }).ok === false, t + ': debe rechazarse');
}
// Entrada de la app, memoria, lámina y CSV con ábaco.
try {
  const app = __dirname + '/../apps/frava-losa/src/', { calcular, inicial } = require(app + 'ui/datos'), { memoriaSinVigasHtml } = require(app + 'draw/memoriaSinVigas');
  const { armadoSinVigas } = require(app + 'draw/planoSinVigas'), { planoLosaDxf, planoLosaHtml } = require(app + 'draw/planosLosa');
  const texto = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|');
  const limpio = calcular('sinVigas', { ...inicial.sinVigas });
  exige(inicial.sinVigas.abaco === 'no' && limpio.ok && limpio.resultado.abaco === null && !('hAbaco' in limpio.entrada), 'la app abre sin ábaco y no pasa sus medidas al cálculo');
  exige(!/Ábaco ·|borde del ábaco|C\.13\.3\.7/.test(texto(memoriaSinVigasHtml(limpio.entrada, limpio.resultado))), 'la memoria sin ábaco no cambia');
  exige(!/Ábaco \d/.test(planoLosaDxf(armadoSinVigas(limpio), {})), 'la lámina sin ábaco no cambia');
  exige(!calcular('sinVigas', { ...inicial.sinVigas, abaco: 'si', hAbaco: '' }).ok, 'un ábaco con la proyección vacía da error');
  for (const [t, x] of [['ábaco', {}], ['ábaco esquina', { vano2: 'extremo' }], ['ábaco corto', { lAbaco1: 1.5, lAbaco2: 1.5 }]]) {
    const c = calcular('sinVigas', { ...inicial.sinVigas, abaco: 'si', ...x }), m = texto(memoriaSinVigasHtml(c.entrada, c.resultado)), q = c.resultado, n2 = (v) => String(+v.toFixed(2)).replace('.', '\\.');
    for (const cita of ['C.13.2.5', 'C.13.2.6', 'C.11.11.1.2', ...(q.abaco.califica ? ['C.13.3.7', '0.33'] : [])]) exige(m.includes(cita), `${t}: la memoria no trae ${cita}`);
    exige(/Ábaco · clase\|[^|]*(Ábaco|Descolgado)/.test(m), t + ': falta la fila «Ábaco · clase»');
    for (const k of q.columnas) { const nombre = 'Columna ' + k.tipo + (k.direccion ? ' ' + k.direccion : '') + ', borde del ábaco'; exige(new RegExp(nombre + '[^|]*\\|(\\|)*' + n2(k.bordeAbaco.vuMax) + '0?( MPa)?\\|').test(m), `${t}: falta «${nombre}» con ${n2(k.bordeAbaco.vuMax)} MPa`); }
    const M = armadoSinVigas(c), dxf = planoLosaDxf(M, {}), e = c.entrada, rotulo = `Ábaco ${e.hAbaco} mm · ${e.lAbaco1} × ${e.lAbaco2} m`;
    exige(dxf.includes(rotulo), `${t}: el DXF no trae «${rotulo}»`); exige(planoLosaHtml(M, {}).includes(rotulo), `${t}: la lámina no trae «${rotulo}»`);
    if (q.abaco.califica) exige(M.barras.some((b) => /Col 33%/.test(b.posicion)) && !M.barras.some((b) => /Col 30%/.test(b.posicion)), t + ': la planilla debe llamar «Col 33%» a las superiores largas');
  }
} catch (e) { exige(false, 'documentos con ábaco: ' + e.message.split('\n')[0]); }
// Losa en una dirección: separación máxima por fisuración (C.10.6.4) y límite de √f'c (C.11.1.2).
const una = { tramo: 'simple', vanos: 3, apoyoExterior: 'viga', ln: 3.6, h: 180, diametro: 10, fc: 21, fy: 420, recubrimiento: 20, cargaMuerta: 1.5, cargaViva: 2 };
for (const [t, x] of [['una dirección', {}], ['recubrimiento 50', { recubrimiento: 50 }], ['fy 280', { fy: 280 }], ['fy 500', { fy: 500, h: 220 }], ['delgada', { h: 90, ln: 1.5 }], ["f'c 70", { fc: 70 }], ['Ø16', { diametro: 16 }], ['interior', { tramo: 'interior', diametro: 16, h: 160 }]]) {
  const p = { ...una, ...x }, r = calcularUnaDireccion(p).resultado, fs = 2 * p.fy / 3, tope = Math.min(3 * p.h, 450, 380 * 280 / fs - 2.5 * p.recubrimiento, 300 * 280 / fs);
  exige(cerca(r.sMax, tope), `${t}: sMax = ${r.sMax}, se espera ${tope}`);
  for (const k in r.franjas) if (r.franjas[k]) exige(r.franjas[k].s <= tope + 1e-9, `${t}: ${k} con s = ${r.franjas[k].s}, tope ${tope}`);
  exige(cerca(r.phiVc, 0.75 * 0.17 * Math.min(Math.sqrt(p.fc), 8.3) * (p.h - p.recubrimiento - p.diametro / 2)), `${t}: φVc = ${r.phiVc}`);
}
console.log(fallas + ' fallas');
if (process.argv.includes('--ver')) for (const [t, x] of casos) { const w = referencia({ ...base, ...x }); console.log(t, Object.entries(w).filter(([k]) => /cumple|hMin/.test(k)).map(([k, v]) => k.replace('cumple', '') + '=' + (typeof v === 'number' ? v.toFixed(1) : v ? 'sí' : 'NO')).join(' '), '|', w.columnas.map((c) => `${c.tipo}${c.direccion ?? ''} V${c.Vu.toFixed(0)}/${c.phiVc.toFixed(0)} v${c.vuMax.toFixed(2)}/${c.phiVn.toFixed(2)} ${c.T.map((k) => (k.modo ?? '') + '+' + k.barrasExtra).join(',')}${c.bordeAbaco ? ` fuera v${c.bordeAbaco.vuMax.toFixed(2)}/${c.bordeAbaco.phiVn.toFixed(2)}` : ''}`).join(' · '), w.abaco ? w.direcciones.map((e) => `${e.cortante.seccion} ${(e.cortante.Vu / e.cortante.phiVc).toFixed(2)} ` + ['negInterior', 'negExterior'].map((z) => { const b = e.franjas.columna[z]?.bordeAbaco; return b ? `${b.M.toFixed(1)}/${b.phiMn.toFixed(1)}` : '-'; }).join(' ')).join(' | ') : ''); }
if (process.argv.includes('--ver')) console.dir(referencia(base), { depth: 6 });
process.exit(fallas ? 1 : 0);
