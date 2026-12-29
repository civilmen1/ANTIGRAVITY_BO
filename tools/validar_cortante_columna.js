#!/usr/bin/env node
// Cortante de columnas que agrega la tarea 185 (NSR-10 C.11 y C.7.10.5.2). Cálculo de referencia propio.
const raiz = __dirname + '/../apps/frava-columna/src/';
const { verificarColumna } = require(raiz + 'calc/verificar');
let fallas = 0;
const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const cerca = (a, b) => (b === null ? a == null : Number.isFinite(a) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)));
const area = (d) => Math.PI * d * d / 4;
const base = { b: 400, h: 500, fc: 25, fy: 420, fyt: 420, Pu: 900, Mux: 60, Muy: 0, Vux: 0, Vuy: 0 };
const arm = { barrasX: 3, barrasY: 4, diametro: 20, recubrimiento: 40, estribo: 10 };

function referencia(bw, d, Ag, Av, Vu, c) {
  const raizReal = Math.sqrt(c.fc), r = Math.min(raizReal, 8.3), F = Av * Math.min(c.fyt, 420);
  const Vc = 0.17 * (1 + c.Pu * 1000 / (14 * Ag)) * r * bw * d / 1000, VsMax = 0.66 * r * bw * d / 1000;
  const o = { d, Vc, phiVc: 0.75 * Vc, Av, VsMax };
  if (Vu <= 0.375 * Vc) return { ...o, Vs: 0, s: null, cumple: true };
  const Vs = Math.max(0, Vu / 0.75 - Vc);
  const sMinimo = F / Math.max(0.062 * raizReal * bw, 0.35 * bw);
  const sMaximo = Vs > VsMax / 2 ? Math.min(d / 4, 300) : Math.min(d / 2, 600);
  const sCalculo = Vs > 0 ? F * d / (Vs * 1000) : null;
  return { ...o, Vs, sMinimo, sMaximo, sCalculo, s: 10 * Math.floor(Math.min(sMinimo, sMaximo, sCalculo ?? Infinity) / 10 + 1e-9), cumple: Vs <= VsMax };
}
function compara(n, dir, t, ref) {
  if (!t) return exige(false, `${n} · ${dir}: falta el cortante`);
  for (const k of ['d', 'Vc', 'phiVc', 'Av', 'VsMax', 'Vs', 's']) exige(cerca(t[k], ref[k]), `${n} · ${dir}: ${k} = ${t[k]}, se espera ${ref[k]}`);
  if (ref.s != null) for (const k of ['sMinimo', 'sMaximo', 'sCalculo']) exige(cerca(t[k], ref[k]), `${n} · ${dir}: ${k} = ${t[k]}, se espera ${ref[k]}`);
  exige(t.cumple === ref.cumple, `${n} · ${dir}: cumple`);
}

const casos = [
  ['bajo', { Vux: 60 }], ['mínimo', { Vux: 120 }], ['de cálculo, signo negativo', { Vux: -300 }],
  ['separación reducida a la mitad', { Vux: 420 }], ['no cabe', { Vux: 900 }], ['solo Y', { Vuy: 250 }],
  ['dos direcciones', { Vux: 250, Vuy: 260 }], ["f'c = 70 MPa y fyt = 500", { fc: 70, fyt: 500, Vux: 500 }],
];
for (const [n, x] of casos) {
  const c = { ...base, ...x }, { b, h } = c, d0 = 60, r = verificarColumna({ ...c, armado: arm }), q = r.resultado;
  if (!q?.cortante) { exige(false, `${n}: falta resultado.cortante`); continue; }
  const { grapasX, grapasY } = q.detalle, s = [Math.min(16 * 20, 48 * 10, b, h)], refs = [];
  for (const [dir, V, bw, d, k] of [['x', c.Vux, b, h - d0, grapasX], ['y', c.Vuy, h, b - d0, grapasY]]) {
    if (!V) { exige(!q.cortante[dir], `${n} · ${dir}: no hay cortante en esta dirección`); continue; }
    const ref = referencia(bw, d, b * h, (2 + k) * area(10), Math.abs(V), c);
    compara(n, dir, q.cortante[dir], ref); refs.push(ref);
    if (ref.s) s.push(ref.s);
  }
  exige(cerca(q.cortante.separacionMaxima, 10 * Math.floor(Math.min(...s) / 10 + 1e-9)), `${n}: separacionMaxima = ${q.cortante.separacionMaxima}`);
  const caben = refs.every((t) => t.cumple);
  if (!caben) exige(q.cumple === false && r.avisos.some((a) => /C\.11\.4\.7\.9/.test(a)), `${n}: debe avisar y no cumplir`);
  else exige(q.cumple === (q.relacion <= 1 && q.cumpleCuantia && q.cumpleSeparacion), `${n}: cumple cambió sin motivo`);
  exige(r.notas.some((a) => /C\.21/.test(a)), `${n}: falta la nota de C.21`);
}

const circ = { seccion: 'circular', D: 500, fc: 25, fy: 420, fyt: 420, Pu: 900, Mux: 60, Muy: 0, Vux: 150, Vuy: 200,
  armado: { barras: 8, diametro: 20, recubrimiento: 40, estribo: 10 } };
for (const refuerzoTransversal of ['estribos', 'espiral']) {
  const q = verificarColumna({ ...circ, refuerzoTransversal }).resultado?.cortante;
  const ref = referencia(500, 400, area(500), 2 * area(10), 250, circ);
  compara('circular ' + refuerzoTransversal, 'x', q?.x, ref);
  exige(cerca(q?.separacionMaxima, refuerzoTransversal === 'espiral' ? ref.s : Math.min(320, ref.s)), `circular ${refuerzoTransversal}: separacionMaxima = ${q?.separacionMaxima}`);
}
exige(verificarColumna({ ...circ, Vux: 10, Vuy: 0, refuerzoTransversal: 'espiral' }).resultado?.cortante?.separacionMaxima === null, 'espiral con cortante bajo: separacionMaxima debe ser null');
exige(verificarColumna({ ...base, armado: arm }).resultado.cortante === undefined, 'sin cortante no debe aparecer resultado.cortante');
console.log(fallas + ' fallas');
process.exit(fallas ? 1 : 0);
