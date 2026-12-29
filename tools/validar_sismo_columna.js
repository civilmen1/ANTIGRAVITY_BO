#!/usr/bin/env node
// Requisitos sísmicos de columnas que agrega la tarea 186 (NSR-10 C.21.3.5 y C.21.6). Cálculo de referencia propio.
const raiz = __dirname + '/../apps/frava-columna/src/';
const { verificarColumna } = require(raiz + 'calc/verificar');
const { acerosCsv } = require(raiz + 'draw/acerosColumna');
let fallas = 0;
const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const cerca = (a, b) => (b === null ? a === null : Number.isFinite(a) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)));
const area = (d) => Math.PI * d * d / 4;
const abajo = (x) => 10 * Math.floor(x / 10 + 1e-9);
const NIVEL = { moderada: { k: [0.20, 0.06], rs: 0.08, lo: 500, dim: 250 }, especial: { k: [0.30, 0.09], rs: 0.12, lo: 450, dim: 300 } };

function sCortante(Vu, bw, d, Av, c, Ag, sinVc) {
  if (!Vu) return Infinity;
  const r = Math.min(Math.sqrt(c.fc), 8.3), F = Av * Math.min(c.fyt, 420), VsMax = 0.66 * r * bw * d / 1000;
  const Vc = sinVc ? 0 : 0.17 * (1 + c.Pu * 1000 / (14 * Ag)) * r * bw * d / 1000;
  if (Vu <= 0.375 * Vc) return Infinity;
  const Vs = Math.max(0, Vu / 0.75 - Vc);
  return Math.min(F / Math.max(0.062 * Math.sqrt(c.fc) * bw, 0.35 * bw), Vs > VsMax / 2 ? Math.min(d / 4, 300) : Math.min(d / 2, 600),
    Vs ? F * d / (Vs * 1000) : Infinity);
}

function referencia(c, det) {
  const N = NIVEL[c.disipacion], des = c.disipacion === 'especial', a = c.armado, circ = c.seccion === 'circular';
  const espiral = circ && c.refuerzoTransversal === 'espiral', rec = a.recubrimiento, de = a.estribo, db = a.diametro;
  const [b, h] = circ ? [c.D, c.D] : [c.b, c.h], menor = Math.min(b, h), fyt = Math.min(c.fyt, 700), Ab = area(de);
  const Ag = circ ? area(c.D) : b * h, d0 = rec + de + db / 2, sinVc = des && c.Pu * 1000 < Ag * c.fc / 20;
  const corte = (sin) => (circ ? [sCortante(Math.hypot(c.Vux, c.Vuy), b, 0.8 * b, 2 * Ab, c, Ag, sin)]
    : [sCortante(Math.abs(c.Vux), b, h - d0, (2 + det.grapasX) * Ab, c, Ag, sin), sCortante(Math.abs(c.Vuy), h, b - d0, (2 + det.grapasY) * Ab, c, Ag, sin)]);
  let hx = null; const cuantia = [];
  if (circ) {
    const dc = b - 2 * rec;
    cuantia.push(4 * Ab * (dc - de) / dc ** 2 / Math.max(N.rs * c.fc / fyt, 0.45 * (Ag / area(dc) - 1) * c.fc / fyt));
  } else {
    const paso = (n, L, k) => (L - 2 * d0) / (n - 1) * (k === n - 2 ? 1 : 2);
    hx = Math.max(paso(a.barrasX, b, det.grapasX), paso(a.barrasY, h, det.grapasY));
    const f = Math.max(N.k[0] * (b * h / ((b - 2 * rec) * (h - 2 * rec)) - 1), N.k[1]);
    for (const [k, bc] of [[det.grapasX, b - 2 * rec], [det.grapasY, h - 2 * rec]]) cuantia.push((2 + k) * Ab * fyt / (bc * c.fc * f));
  }
  const so = circ ? 100 : Math.min(150, Math.max(100, 100 + (350 - hx) / 3));
  const geo = des ? [menor / 4, 6 * db, so] : espiral ? [] : [8 * db, 16 * de, menor / 3, 150];
  const sc = abajo(Math.min(...geo, ...cuantia, ...corte(false), ...corte(sinVc), espiral ? 75 + de : Infinity));
  const conf = Math.min(16 * db, 48 * de, b, h);
  const central = espiral ? sc : abajo(Math.min(des ? Math.min(6 * db, 150) : 2 * sc, conf, ...corte(false)));
  const rho = (circ ? a.barras : 2 * a.barrasX + 2 * (a.barrasY - 2)) * area(db) / Ag;
  const o = { longitudConfinada: Math.max(b, h, c.lu / 6, N.lo), hx, separacionConfinada: sc, separacionCentral: central,
    separacionEmpalme: des && !espiral ? abajo(Math.min(...geo)) : null,
    cumpleGeometria: menor >= N.dim && (!des || menor / Math.max(b, h) >= 0.4), cumpleCuantia: rho >= 0.01 && rho <= 0.04,
    cumpleHx: hx === null || hx <= 350, cumpleDiametro: de >= 10, cumpleHormigon: !des || c.fc >= 21 };
  o.cumple = o.cumpleGeometria && o.cumpleCuantia && o.cumpleHx && o.cumpleDiametro && o.cumpleHormigon && sc > 0 && (!espiral || sc >= 25 + de);
  return o;
}

const arm = (x) => ({ barrasX: 3, barrasY: 4, diametro: 20, recubrimiento: 40, estribo: 10, ...x });
const base = { b: 400, h: 500, fc: 25, fy: 420, fyt: 420, Pu: 900, Mux: 60, Muy: 0, Vux: 0, Vuy: 0, lu: 2700, armado: arm() };
const circ = { ...base, seccion: 'circular', D: 500, armado: { barras: 8, diametro: 20, recubrimiento: 40, estribo: 10 } };
const casos = [
  ['base', base], ['luz libre larga', { ...base, lu: 4500 }], ['con cortante', { ...base, Vux: 300, Vuy: 200 }],
  ['Pu baja y cortante', { ...base, Pu: 200, Vux: 200 }], ['f\'c alta', { ...base, fc: 40 }], ['fyt alta', { ...base, fyt: 800 }],
  ['barras Ø16 y muchas grapas', { ...base, b: 500, h: 600, armado: arm({ barrasX: 5, barrasY: 6 }) }],
  ['angosta', { ...base, b: 240, h: 700, armado: arm({ barrasX: 2, barrasY: 5, diametro: 16 }) }],
  ['alargada', { ...base, b: 300, h: 800, armado: arm({ barrasX: 2, barrasY: 6 }) }],
  ['barras muy separadas', { ...base, b: 500, h: 500, armado: arm({ barrasX: 2, barrasY: 2, diametro: 32 }) }],
  ['estribo Ø8 y f\'c 20', { ...base, fc: 20, armado: arm({ estribo: 8 }) }], ['cuantía alta', { ...base, armado: arm({ barrasX: 4, barrasY: 5, diametro: 32 }) }],
  ['circular con estribos', { ...circ, refuerzoTransversal: 'estribos' }], ['circular con espiral', { ...circ, refuerzoTransversal: 'espiral' }],
  ['circular con espiral y cortante', { ...circ, refuerzoTransversal: 'espiral', Vux: 250 }],
];
for (const [n, c0] of casos) for (const disipacion of ['moderada', 'especial']) {
  const c = { ...c0, disipacion }, caso = verificarColumna(c), q = caso.resultado, t = n + ' · ' + disipacion;
  if (!q?.sismo) { exige(false, t + ': falta resultado.sismo'); continue; }
  const ref = referencia(c, q.detalle);
  for (const k in ref) exige(typeof ref[k] === 'boolean' ? q.sismo[k] === ref[k] : cerca(q.sismo[k], ref[k]), `${t}: ${k} = ${q.sismo[k]}, se espera ${ref[k]}`);
  if (!ref.cumple) exige(q.cumple === false && caso.avisos.some((a) => /C\.21/.test(a)), t + ': debe avisar con C.21 y no cumplir');
  exige(q.detalle.empalme.traccion === true, t + ': el empalme debe ser a tracción');
  if (c.refuerzoTransversal === 'espiral') continue;
  // Dos zonas en la planilla: piezas de estribo.
  const H = 3000, s = Math.max(10, ref.separacionCentral), sc = ref.separacionConfinada;
  if (sc <= 0) continue;
  const m = Math.ceil(ref.longitudConfinada / sc - 1e-9), R = H - 2 * m * sc;
  const piezas = s <= sc ? Math.floor(H / s + 1e-9) + 1 : R > 0 ? 2 * (m + 1) + Math.ceil(R / s - 1e-9) - 1 : Math.floor(H / sc + 1e-9) + 1;
  const fila = acerosCsv({ tipo: 'verificar', datos: c, altura: H / 1000, separacionEstribos: s }).split('\n').find((x) => x.startsWith('Estribo'));
  exige(Number(fila?.split(',')[2]) === piezas, `${t}: planilla con ${fila}, se esperan ${piezas} estribos`);
}
const sin = (d) => JSON.stringify(verificarColumna(d));
exige(sin({ ...base, disipacion: 'minima' }) === sin({ ...base, disipacion: undefined }) && verificarColumna({ ...base, disipacion: 'minima' }).resultado.sismo === undefined, 'con DMI no debe cambiar el resultado');
console.log(fallas + ' fallas');
process.exit(fallas ? 1 : 0);
