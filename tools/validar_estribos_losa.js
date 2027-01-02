#!/usr/bin/env node
// Estribos de punzonamiento en la losa sin vigas (tarea 212, codex/fuentes/losa-estribos.md; NSR-10 C.11.11.3 y C.11.11.7.2). Cálculo de referencia propio.
// La losa sin estribos la comprueba tools/validar_losa_sin_vigas.js; aquí solo se comprueba lo que añaden los estribos.
const app = __dirname + '/../apps/frava-losa/src/', { calcularSinVigas } = require(app + 'calc/sinVigas');
let fallas = 0; const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const cerca = (a, b) => (typeof b === 'number' ? typeof a === 'number' && Math.abs(a - b) <= 2e-4 * Math.max(1, Math.abs(b)) : a === b);
const base = { l1: 6, l2: 5.5, c1: 450, c2: 450, h: 220, vano1: 'extremo', vano2: 'interior', vanos1: 3, vanos2: 3, fc: 25, fy: 420, recubrimiento: 20, diametro: 12, cargaMuerta: 1.5, cargaViva: 2, pesoHormigon: 24, factorMuerta: 1.2, factorViva: 1.6 };
const E = { diametroEstribo: 10, fyEstribo: 420, ramasEstribo: 4, separacionRamas: 120, sEstribo: 70 }, claves = Object.keys(E);
const arriba = (x) => Math.ceil(x - 1e-9);
// Propiedades de una línea poligonal por integración numérica. El momento actúa según la coordenada i.
function linea(P, i, d) {
  const N = 3000, T = []; let L = 0, S = 0;
  for (let k = 1; k < P.length; k++) { const [a, b] = [P[k - 1], P[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) / N; for (let n = 0; n < N; n++) { const x = a[i] + (b[i] - a[i]) * (n + 0.5) / N; T.push([x, l]); L += l; S += l * x; } }
  const g = S / L, x = P.map((p) => p[i]); return { bo: L, J: d * T.reduce((s, [u, l]) => s + l * (u - g) ** 2, 0), c: Math.max(Math.max(...x) - g, g - Math.min(...x)), largo: Math.max(...x) - Math.min(...x) };
}
const areaDe = (P) => Math.abs(P.reduce((s, a, k) => { const b = P[(k + 1) % P.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
function esperado(p, q, c) { // q: losa sin estribos con el recubrimiento de las barras; c: una de sus columnas
  const d = q.dPunzonamiento, raiz = Math.min(Math.sqrt(p.fc), 8.3), A = Math.PI * p.diametroEstribo ** 2 / 4, C = [p.c1, p.c2], libre = c.direccion ? c.direccion - 1 : -1, L = [p.l1, p.l2];
  const brazos = libre < 0 ? 4 : 3, phiVc = Math.min(c.phiVn, 0.75 * 0.17 * raiz), phiVs = 0.75 * brazos * p.ramasEstribo * A * p.fyEstribo / (c.bo * p.sEstribo), phiVn = Math.min(phiVc + phiVs, 0.75 * 0.5 * raiz);
  const g = (p.ramasEstribo - 1) * p.separacionRamas / 2, maximo = Math.floor(300 * Math.min(...q.direcciones.map((e) => e.ln)) / p.sEstribo + 1e-9), minimo = arriba(d / p.sEstribo), vExt = 0.75 * 0.17 * raiz;
  const fuera = (n) => {
    const a = C.map((x) => x / 2 + n * p.sEstribo + d / 2); let P;
    if (libre < 0) P = [[a[0], -g], [a[0], g], [g, a[1]], [-g, a[1]], [-a[0], g], [-a[0], -g], [-g, -a[1]], [g, -a[1]], [a[0], -g]];
    else { const j = 1 - libre, o = -C[libre] / 2; P = [[o, a[j]], [g, a[j]], [a[libre], g], [a[libre], -g], [g, -a[j]], [o, -a[j]]].map(([u, w]) => (libre ? [w, u] : [u, w])); }
    const S = areaDe(P) / 1e6, trib = L.map((l, i) => (i === libre ? l / 2 + C[i] / 2000 : l)), Vu = q.qu * (trib[0] * trib[1] - S) + (libre < 0 ? q.direcciones[0].extra + q.direcciones[1].extra : 0);
    const ps = [linea(P, 0, d), linea(P, 1, d)], bo = ps[0].bo;
    const T = c.transferencias.map((t) => { const i = t.direccion - 1, gf = 1 / (1 + 2 / 3 * Math.sqrt(ps[i].largo / ps[1 - i].largo)), gammaV = t.modo === 'flexion' ? 0 : 1 - gf; return { direccion: i + 1, M: t.M, gammaV, J: ps[i].J, vu: Vu * 1000 / (bo * d) + gammaV * t.M * 1e6 * ps[i].c / ps[i].J }; });
    const vuMax = Math.max(...T.map((t) => t.vu)); return { bo, area: S, Vu, phiVn: vExt, vuMax, cumple: vuMax <= vExt, T };
  };
  let n = minimo, x = fuera(n); while (!x.cumple && n < maximo) x = fuera(++n);
  const lineas = { brazos, phiVc, phiVs, phiVn, filas: n, alcance: n * p.sEstribo, cumple: c.vuMax <= phiVn && x.cumple && n <= maximo };
  return { ...lineas, exterior: x };
}
const casos = [['holgada', {}], ['interior y borde', { h: 210, cargaViva: 4 }], ['interior', { vano1: 'interior', h: 205, cargaViva: 4 }], ['borde en 2', { vano1: 'interior', vano2: 'extremo', h: 210, cargaViva: 4, l1: 5.5, l2: 6 }],
  ['esquina', { vano2: 'extremo', h: 210, cargaViva: 4 }], ['rectangular', { c1: 700, c2: 400, cargaViva: 8 }], ['alargada', { c1: 1200, c2: 400, cargaViva: 12, vano1: 'interior' }], ['tope 0.5', { c1: 400, c2: 400, h: 210, cargaViva: 20 }], ['pocas ramas', { ramasEstribo: 2, separacionRamas: 300, diametroEstribo: 8, h: 205, cargaViva: 7 }],
  ['no alcanza', { h: 205, cargaViva: 18, l1: 7, l2: 7, sEstribo: 70 }], ["f'c 70", { fc: 70, h: 205, cargaViva: 20 }], ['s corta', { sEstribo: 50, h: 205, cargaViva: 6 }], ['Ø8 c/75', { diametroEstribo: 8, sEstribo: 75, h: 205, cargaViva: 6, l1: 6.5, l2: 6, diametro: 16, fyEstribo: 350 }], ['solo el borde', { h: 210, cargaViva: 2 }], ['gruesa', { h: 300, l1: 8.5, l2: 8, c1: 600, c2: 600, cargaViva: 8, diametro: 16, sEstribo: 120, separacionRamas: 150, recubrimiento: 25 }]];
const ver = process.argv.includes('--ver');
for (const [t, x] of casos) {
  const p = { ...base, ...E, ...x }, limpio = { ...p, recubrimiento: p.recubrimiento + p.diametroEstribo }; claves.forEach((k) => delete limpio[k]);
  const q = calcularSinVigas(limpio).resultado, s = calcularSinVigas(p), r = s.resultado;
  { const d = q.dPunzonamiento; if (d < Math.max(150, 16 * p.diametroEstribo) || p.sEstribo > d / 2 || p.separacionRamas > 2 * d || (p.ramasEstribo - 1) * p.separacionRamas > Math.min(p.c1, p.c2)) throw new Error(t + ': el caso no respeta los límites de la ficha'); }
  const W = q.columnas.map((c) => (c.cumple || c.tipo === 'esquina' ? null : esperado(p, q, c)));
  if (ver) console.log(t, q.columnas.map((c, i) => `${c.tipo} v${c.vuMax.toFixed(2)}/${c.phiVn.toFixed(2)}` + (W[i] ? ` → ${W[i].phiVn.toFixed(2)} n${W[i].filas} ext ${W[i].exterior.vuMax.toFixed(2)}/${W[i].exterior.phiVn.toFixed(2)} ${W[i].cumple}` : '')).join(' · '));
  if (!s.ok) { exige(false, `${t}: ${s.errores.join(' ')}`); continue; }
  const igual = (a, b, ruta) => { for (const k in b) { if (ruta === 'resultado' && ['uso', 'cumplePunzonamiento', 'cumple', 'estribos', 'columnas'].includes(k) || /^columnas\[\d\]$/.test(ruta) && ['uso', 'cumple'].includes(k)) continue; if (b[k] && typeof b[k] === 'object') igual(a?.[k], b[k], `${ruta}.${k}`); else exige(a?.[k] === b[k], `${t}: ${ruta}.${k} cambió de ${b[k]} a ${a?.[k]}; los estribos no deben alterar la losa`); } };
  igual(r, q, 'resultado'); q.columnas.forEach((c, i) => igual(r.columnas[i], c, `columnas[${i}]`));
  exige(r.estribos && cerca(r.estribos.recubrimientoBarras, limpio.recubrimiento), t + ': falta estribos.recubrimientoBarras');
  let uso = 0, cumple = true;
  W.forEach((w, i) => {
    const c = r.columnas[i], n = `${t}: columnas[${i}]`;
    if (!w) { exige(c.estribos === null, n + '.estribos debe ser null: pasa sin estribos o es de esquina'); uso = Math.max(uso, q.columnas[i].uso); cumple = cumple && q.columnas[i].cumple; exige(c.cumple === q.columnas[i].cumple && cerca(c.uso, q.columnas[i].uso), n + ': uso o cumple'); return; }
    const { exterior: { T, ...x2 }, ...y } = w, e = c.estribos; for (const k in y) exige(cerca(e?.[k], y[k]), `${n}.estribos.${k} = ${e?.[k]}, se espera ${y[k]}`);
    for (const k in x2) exige(cerca(e?.exterior?.[k], x2[k]), `${n}.estribos.exterior.${k} = ${e?.exterior?.[k]}, se espera ${x2[k]}`);
    T.forEach((f, m) => { for (const k in f) exige(cerca(e?.exterior?.transferencias?.[m]?.[k], f[k]), `${n}.estribos.exterior.transferencias[${m}].${k} = ${e?.exterior?.transferencias?.[m]?.[k]}, se espera ${f[k]}`); });
    const u = Math.max(c.vuMax / w.phiVn, w.exterior.vuMax / w.exterior.phiVn); exige(cerca(c.uso, u) && c.cumple === w.cumple, `${n}: uso ${c.uso} y cumple ${c.cumple}, se espera ${u} y ${w.cumple}`); uso = Math.max(uso, u); cumple = cumple && w.cumple;
  });
  exige(cerca(r.uso, uso) && r.cumplePunzonamiento === cumple, `${t}: uso ${r.uso} y cumplePunzonamiento ${r.cumplePunzonamiento}, se espera ${uso} y ${cumple}`);
  exige(r.cumple === Object.keys(r).filter((k) => /^cumple./.test(k)).every((k) => r[k]), t + ': cumple global'); exige(r.cumple || s.avisos.length > 0, t + ': no cumple y no avisa');
}
const pesada = { h: 205, cargaViva: 6, l1: 6.5, l2: 6 };
for (const [t, x] of [['losa con d menor de 150 mm', { h: 180 }], ['d menor de 16 diámetros', { diametroEstribo: 12, h: 210 }], ['estribo de más de 16 mm', { diametroEstribo: 18, h: 400 }], ['separación de filas mayor que d/2', { sEstribo: 95 }], ['ramas a más de 2d', { ramasEstribo: 2, separacionRamas: 330 }], ['ramas impares', { ramasEstribo: 3 }], ['estribos más anchos que la columna', { ramasEstribo: 6 }],
  ['fy de estribo mayor de 420', { fyEstribo: 500 }], ['ramas con decimales', { ramasEstribo: 2.5 }], ['dato que falta', { sEstribo: undefined }], ['estribos y ábaco a la vez', { hAbaco: 80, lAbaco1: 2.2, lAbaco2: 2 }]]) exige(calcularSinVigas({ ...base, ...pesada, ...E, ...x }).ok === false, t + ': debe rechazarse');
// Entrada de la app, memoria, lámina y planilla.
try {
  const { calcular, inicial } = require(app + 'ui/datos'), { memoriaSinVigasHtml } = require(app + 'draw/memoriaSinVigas'), { armadoSinVigas } = require(app + 'draw/planoSinVigas'), { planoLosaDxf, planoLosaHtml } = require(app + 'draw/planosLosa'), { acerosLosaCsv } = require(app + 'draw/acerosLosa');
  const texto = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|'), n2 = (v) => String(+v.toFixed(2)).replace('.', '\\.'), ini = inicial.sinVigas;
  const limpio = calcular('sinVigas', { ...ini });
  exige(ini.estribos === 'no' && limpio.ok && limpio.resultado.estribos === null && !claves.some((k) => k in limpio.entrada), 'la app abre sin estribos y no pasa sus datos al cálculo');
  exige(!/estribo/i.test(texto(memoriaSinVigasHtml(limpio.entrada, limpio.resultado)).replace(/estribos ni pernos/g, '')) && !/Estribo/.test(planoLosaDxf(armadoSinVigas(limpio), {}) + acerosLosaCsv(armadoSinVigas(limpio))), 'sin estribos no cambian la memoria, la lámina ni la planilla');
  exige(!calcular('sinVigas', { ...ini, estribos: 'si', sEstribo: '' }).ok, 'los estribos con un dato vacío dan error');
  exige(calcular('sinVigas', { ...ini, estribos: 'si' }).ok, 'los datos iniciales de los estribos deben servir con la losa inicial');
  for (const [t, x] of [['interior y borde', { h: 210, cargaViva: 4 }], ['rectangular', { c1: 700, c2: 400, cargaViva: 8 }], ['holgada', {}]]) {
    const c = calcular('sinVigas', { ...ini, estribos: 'si', ...x }), r = c.resultado, p = c.entrada, m = texto(memoriaSinVigasHtml(p, r)), M = armadoSinVigas(c), dxf = planoLosaDxf(M, {}), html = planoLosaHtml(M, {}), filas = acerosLosaCsv(M).split('\n').map((f) => f.split(','));
    for (const k of r.columnas) {
      const nombre = 'Columna ' + k.tipo + (k.direccion ? ' ' + k.direccion : '');
      if (!k.estribos) { exige(!m.includes(nombre + ', fuera de los estribos'), `${t}: «${nombre}» no lleva estribos`); continue; }
      for (const cita of ['C.11.11.3.1', 'C.11.11.3.2', 'C.11.11.3.3', 'C.11.11.7.2', 'C.12.13', `Estribos Ø${p.diametroEstribo}`]) exige(m.includes(cita), `${t}: la memoria no trae ${cita}`);
      for (const [cual, v] of [['con estribos', k.vuMax], ['fuera de los estribos', k.estribos.exterior.vuMax]]) exige(new RegExp(nombre + ', ' + cual + '[^|]*\\|(\\|)*' + n2(v) + '0?( MPa)?\\|').test(m), `${t}: falta «${nombre}, ${cual}» con ${n2(v)} MPa`);
      const rotulo = `Ø${p.diametroEstribo} c/${p.sEstribo / 10} cm · ${p.ramasEstribo} ramas · ${k.estribos.filas} filas`; for (const [z, w] of [['el DXF', dxf], ['la lámina', html]]) exige(w.includes(rotulo), `${t}: ${z} no trae «${rotulo}»`);
    }
    // Un juego completo por cada una de las cuatro columnas dibujadas.
    const C = [p.c1, p.c2], kg = (db) => Math.PI * db ** 2 / 4 * 7850e-6; let hierro = 0, porta = 0;
    for (const a of [0, 1]) for (const b of [0, 1]) {
      const libres = [a, b].flatMap((u, i) => (!u && p['vano' + (i + 1)] === 'extremo' ? [i] : [])), e = r.columnas.find((k) => k.tipo === ['interior', 'borde', 'esquina'][libres.length] && (libres.length !== 1 || k.direccion === libres[0] + 1)).estribos; if (!e) continue;
      hierro += e.brazos * e.filas * p.ramasEstribo / 2 * (2 * (p.separacionRamas + p.diametroEstribo + p.h - 2 * p.recubrimiento) + 12 * p.diametroEstribo) / 1000 * kg(p.diametroEstribo);
      for (const i of [0, 1]) porta += (libres.includes(i) ? 1 : 2) * 2 * p.ramasEstribo * (C[i] / 2 + (e.filas + 1) * p.sEstribo) / 1000 * kg(p.diametro);
    }
    const suma = (re) => filas.filter((f) => re.test(f[0])).reduce((v, f) => v + Number(f[4]), 0);
    for (const [re, w] of [[/^Estribo/, hierro], [/^Portaestribo/, porta]]) exige(Math.abs(suma(re) - w) <= 0.06 * Math.max(1, filas.filter((f) => re.test(f[0])).length) + 0.005 * w, `${t}: la planilla suma ${suma(re)} kg en ${re}, se espera ${w.toFixed(1)}`);
    exige(!/NaN|undefined/.test(m + dxf + filas.join()), t + ': hay valores vacíos en los documentos');
  }
} catch (e) { exige(false, 'documentos con estribos: ' + e.message.split('\n')[0]); }
console.log(fallas + ' fallas');
