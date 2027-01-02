#!/usr/bin/env node
// Zapata: cuantías en Verificaciones y separación de barras en cm (codex/ESTANDAR-ENTREGABLES.md §2, puntos 13 y 14).
// Las cuantías se calculan aquí desde las fórmulas de la NSR-10, sin usar el código de la app.
const A = __dirname + '/../apps/frava-zapata/src/', D = require(A + 'ui/datos'), P = require(A + 'draw/planosZapata'), { baseLosa } = require(A + 'ui/datosLosa');
const memo = { verificar: 'memoriaZapata/memoriaZapataHtml', dimensionar: 'memoriaZapata/memoriaZapataHtml', combinada: 'memoriaCombinada/memoriaCombinadaHtml', cabezal: 'memoriaCabezal/memoriaCabezalHtml',
  medianera: 'memoriaMedianera/memoriaMedianeraHtml', corrida: 'memoriaCorrida/memoriaCorridaHtml', losaCimentacion: 'memoriaLosa/memoriaLosaHtml' };
const base = { ...D.inicial, medianera: D.baseMedianera, corrida: D.baseCorrida, losaCimentacion: baseLosa };
let fallas = 0, filas = 0, fuera = 0; const exige = (ok, t) => { if (!ok && ++fallas <= 30) console.log('FALLA ' + t); };
const limpio = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'");
const tabla = (h) => ((h.match(/<table class="controles">[\s\S]*?<\/table>/) || [''])[0].match(/<tr[\s\S]*?<\/tr>/g) || []).map((f) => (f.match(/<td[\s\S]*?<\/td>/g) || []).map((c) => c.replace(/<[^>]+>/g, '').trim())).filter((f) => f.length);
const beta1 = (fc) => (fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7)), ab = (db) => Math.PI * db * db / 4, rhoT = (fy) => (fy < 420 ? 0.2 : Math.max(0.14, 0.18 * 420 / fy));
const rhoMax = (fc, fy, dt_d = 1) => 100 * 0.85 * beta1(fc) * fc / fy * 3 / 7 * dt_d, flexMin = (fc, fy) => 100 * Math.max(0.25 * Math.sqrt(fc), 1.4) / fy;
const numero = (t) => { const x = String(t).match(/-?\d+(\.\d+)?(?=[^\d]*%)/); return x ? +x[0] : NaN; };
let esperadas;
function control(id, c, nombre, cual, cita, valor, limite) {
  esperadas++; const q = c.filter((x) => x[0].startsWith(`Cuantía ${cual} · ${nombre} · `)); exige(q.length === 1, `${id}: «Cuantía ${cual} · ${nombre}» aparece ${q.length} veces`); if (q.length !== 1) return;
  const [rotulo, calculado, criterio, estado] = q[0], ok = cual === 'mínima' ? valor >= limite - 1e-7 : valor <= limite + 1e-7; filas++; if (!ok) fuera++;
  exige(rotulo.includes(cita), `${id}: «${rotulo}» no cita ${cita}`); exige((estado === 'Cumple') === ok, `${id}: «${rotulo}» dice «${estado}» con ${valor.toFixed(3)} % y límite ${limite.toFixed(3)} %`);
  for (const [t, v] of [[calculado, valor], [criterio, limite]]) exige(Math.abs(numero(t) - v) <= (Math.abs(v) < 0.1 ? 0.0006 : 0.0051), `${id}: «${rotulo}» muestra «${t}», se esperaba ${v.toFixed(3)} %`);
}
function enCm(id, t, zona) {
  const malo = t.match(/(?<![A-Za-z])c\/ ?\d+(\.\d+)?( mm\b|(?! cm|\.\d|\d))/); exige(!malo, `${id}: ${zona} da «${malo && malo[0]}» y no cm`);
  const m = t.match(/\|[^|]*(separaci[oó]n|fisuración|Estribos cerrados · C|Paso (inferior|superior|mínimo))[^|]*\|(s )?[≤≥]? ?\d[\d. /]*\|?mm(?!²)/i); exige(!m, `${id}: ${zona} trae una separación en mm: ${m && m[0]}`);
}
const pares = { // cara de flexión: mínima sobre b·h y máxima sobre b·d
  flexion(id, q, nombre, f, b, d, h, { fc, fy, diametro: db }, minimo = 1) { if (!f.barras && !f.separacion) return; const As = f.barras ? f.barras * ab(db) : 1000 * ab(db) / f.separacion;
    momento(id, q, nombre, f.Mu, As, b * 1000, d, { fc, fy }); control(id, q, nombre, 'mínima', 'C.7.12.2.1', 100 * As / (b * h * 1e6), minimo * rhoT(fy)); control(id, q, nombre, 'máxima', 'C.10.3.5', 100 * As / (b * 1000 * d), rhoMax(fc, fy)); },
};
function momento(id, q, nombre, Mu, As, b, d, { fc, fy }) { if (!(Mu > 0)) return; // con acero de diseño nunca debe faltar la comparación con Mu
  const f = q.filter((x) => x[0].startsWith(`Flexión, ${nombre.replace('flexión ', '')} · C.15.4`.replace(', en ', ' en '))), M = 0.9 * As * fy * (d - As * fy / (1.7 * fc * b)) / 1e6; exige(f.length === 1, `${id}: «Flexión · ${nombre}» aparece ${f.length} veces`); if (f.length !== 1) return;
  const n = (t) => +(String(t).match(/\d+(\.\d+)?(?= kN·m)/) || [])[0]; exige(Math.abs(n(f[0][1]) - Mu) < 0.0051 && Math.abs(n(f[0][2]) - M) < 0.0051, `${id}: «${f[0][0]}» muestra ${f[0][1]} y ${f[0][2]}, se esperaba ${Mu.toFixed(2)} y ${M.toFixed(2)}`); exige((f[0][3] === "Cumple") === (Mu <= M + 1e-6), `${id}: veredicto de «${f[0][0]}»`); }
const reparto = (id, q, nombre, f, b, h, { fy, diametro: db }) => control(id, q, nombre, 'mínima', 'C.7.12.2.1', 100 * f.barras * ab(db) / (b * h * 1e6), rhoT(fy));
function pasadores(id, q, nombre, d, r, cx, cy) { const u = r.unionMomento, p = u || r.pasadores, db = d.diametroPasador ?? 16; if (u && !u.barras) return;
  const v = 100 * p.barras * ab(db) / (cx * cy * 1e6); control(id, q, nombre, 'mínima', 'C.15.8.2.1', v, 0.5); }
const dx = (d, h, emp = 0) => h * 1000 - emp - (d.recubrimiento ?? 75) - d.diametro / 2, dy = (d, h, emp = 0) => dx(d, h, emp) - d.diametro;
const aislada = (id, q, d, r, pre = '') => { const B = r.B ?? d.B, L = r.L ?? d.L, h = r.h ?? d.h, emp = d.nx ? d.empotramiento : 0, BB = d.nx ? (r.B ?? d.B ?? (d.nx - 1) * (d.nx > 1 ? d.sx : 0) + 2 * d.borde) : B, LL = d.nx ? (r.L ?? (d.ny - 1) * (d.ny > 1 ? d.sy : 0) + 2 * d.borde) : L;
  pares.flexion(id, q, pre + 'flexión en X', r.flexionX, LL, dx(d, h, emp), h, d); pares.flexion(id, q, pre + 'flexión en Y', r.flexionY, BB, dy(d, h, emp), h, d); pasadores(id, q, pre + 'pasadores', d, r, d.cx, d.cy); };
const medir = {
  verificar: aislada, dimensionar: aislada, cabezal: aislada,
  combinada(id, q, d, r) { pares.flexion(id, q, 'longitudinal inferior', r.longitudinalInferior, d.B, dx(d, d.h), d.h, d); pares.flexion(id, q, 'longitudinal superior', r.longitudinalSuperior, d.B, dx(d, d.h), d.h, d);
    for (const n of [1, 2]) { const f = r['transversal' + n]; pares.flexion(id, q, 'transversal ' + n, f, f.ancho, dy(d, d.h), d.h, d); pasadores(id, q, 'pasadores C' + n, d, { pasadores: r['pasadores' + n] }, d[`c${n}x`], d[`c${n}y`]); } },
  medianera(id, q, d, r) { const b = d.bv * 1000;
    for (const k of ['superior', 'inferior']) { const f = r.viga[k]; if (!f.barras) continue; const e = d.hv * 1000 - (k === 'superior' ? d.recubrimientoViga : d.recubrimiento + d.diametro) - d.estribo - d.diametroViga / 2, a = b * e, As = f.barras * ab(d.diametroViga), m = flexMin(d.fc, d.fy), dis = 400 * f.AsReq / 3 / a;
      control(id, q, 'viga ' + k, 'mínima', dis < m ? 'C.10.5.3' : 'C.10.5', 100 * As / a, Math.min(m, dis)); control(id, q, 'viga ' + k, 'máxima', 'C.10.3.5', 100 * As / a, rhoMax(d.fc, d.fy)); }
    const c = r.viga.cortante, exigido = c.Vu > 0.5 * c.phiVc, n = q.filter((f) => f[0].startsWith('Cuantía mínima · estribos de viga · '));
    if (exigido) control(id, q, 'estribos de viga', 'mínima', 'C.11.4.6.3', 200 * ab(d.estribo) / (b * c.s), 100 * Math.max(0.062 * Math.sqrt(d.fc), 0.35) / 420); else exige(!n.length, id + ': el cortante no exige estribos y trae cuantía de estribos');
    pares.flexion(id, q, 'exterior transversal', r.zapata1.flexion, d.B1, dx(d, d.h1), d.h1, d); reparto(id, q, 'exterior longitudinal', r.zapata1.secundario, d.L1, d.h1, d); pasadores(id, q, 'exterior, pasadores', d, r.zapata1, d.c1x, d.c1y);
    aislada(id, q, { ...d, B: d.B2, L: d.L2, h: d.h2, cx: d.c2x, cy: d.c2y }, r.interior, 'interior, '); },
  corrida(id, q, d, r) { if (r.secundario) { pares.flexion(id, q, 'transversal', r.flexion, d.L, dx(d, d.h), d.h, d); reparto(id, q, 'longitudinal', r.secundario, d.B, d.h, d); }
    if (r.pasadores) control(id, q, 'pasadores', 'mínima', 'C.14.3.2', 100 * r.pasadores.barras * ab(d.diametroPasador) / (d.t * d.L * 1e6), d.diametroPasador <= 16 && d.fy >= 420 ? 0.12 : 0.15); },
  losaCimentacion(id, q, d, r) { for (const cara of ['inferior', 'superior']) for (const e of ['X', 'Y']) for (const [tipo, f] of Object.entries(r.armado[cara][e])) { if (!f.separacion) continue; const sup = cara === 'superior', db = sup ? d.diametroSuperior : d.diametro, rec = sup ? d.recubrimientoSuperior : d.recubrimiento, x = { ...d, diametro: db, recubrimiento: rec };
      pares.flexion(id, q, `${cara} ${e}, ${tipo}`, f, 1, e === 'X' ? dx(x, d.h) : dy(x, d.h), d.h, x, 0.5); } pasadores(id, q, 'pasadores', d, r, r.entrada?.cx ?? d.cx, r.entrada?.cy ?? d.cy); },
};
const casos = { verificar: [{}, { B: 2.4, MxD: 40, MxL: 25 }, { B: 3, L: 3, h: .6, PD: 400, PL: 150, MxD: 50, MxL: 20, MyD: 40, MyL: 20 }, { B: 4, L: 4, h: .3, PD: 1100, PL: 500 }, { fy: 280, h: .7 }, { fc: 35, fy: 500 }],
  dimensionar: [{}, { relacion: 1.5 }], combinada: [{}, { L: 7, a1: 1.2 }, { h: .4 }, { fy: 500, h: .8 }, { h: .35, PD1: 1000, PD2: 1400 }], cabezal: [{}, { nx: 3, PD: 1800, PL: 1000, h: 1.1, MxD: 150, MxL: 80 }, { ny: 1, PD: 600, PL: 350 }, { PD: 700, PL: 350, MxD: 150, MxL: 100, diametroPasador: 25 }],
  medianera: [{}, { hv: .6, s: 8, disipacion: 'DMI' }, { PD1: 150, PL1: 50 }], corrida: [{}, { muro: 'albanileria' }, { tipo: 'simple', h: .5 }, { diametroPasador: 20 }], losaCimentacion: [{}, { h: .4 }, { sx: [4.5], sy: [4], vx: .7, vy: .7, PD: [[250, 300], [250, 300]], PL: [[80, 120], [80, 120]] }] };
for (const [tipo, lista] of Object.entries(casos)) for (const x of lista) { const id = tipo + ' ' + JSON.stringify(x);
  try { const c = D.calcular(tipo, { ...base[tipo], ...x }); if (!c.ok) { exige(false, `${id}: ${c.errores}`); continue; } const [archivo, fn] = memo[tipo].split('/');
    const h = require(A + 'draw/' + archivo)[fn](c.entrada, c.resultado), t = limpio(h), q = tabla(h), d = { ...D.completar({ ...base[tipo], ...x }, tipo), ...c.entrada }; enCm(id, t, 'la memoria'); exige(!/NaN|undefined/.test(t), id + ': valores vacíos');
    esperadas = 0; medir[tipo](id, q, d, c.resultado); const n = q.filter((f) => f[0].startsWith('Cuantía ')).length; exige(n === esperadas, `${id}: hay ${n} filas de cuantía y se esperaban ${esperadas}`);
    exige(!q.some((f) => /mm²/.test(f[1] + f[2])), `${id}: queda un control de acero en mm²: ${(q.find((f) => /mm²/.test(f[1] + f[2])) || [])[0]}`);
    exige(!q.some((f) => f[0].startsWith('Cuantía ') && f[3] !== 'Cumple') || !/Cumple todas/.test(t), id + ': una cuantía no cumple y el resumen dice que sí');
    let html; try { html = P.planoZapataHtml(c, {}); } catch { continue; } enCm(id, limpio(html), 'la lámina'); const dxf = '|' + P.planoZapataDxf(c, {}).replace(/\r?\n/g, '|'); enCm(id, dxf, 'el DXF'); if (!(tipo === 'corrida' && x.tipo === 'simple')) exige(/c\/ ?\d+(\.\d+)? cm/.test(dxf), id + ': el DXF no rotula las barras en cm');
  } catch (e) { exige(false, `${id}: ${e.stack.split('\n').slice(0, 2).join(' ')}`); } }
exige(filas > 150, 'pocas cuantías revisadas: ' + filas);
console.log(filas + ' cuantías revisadas, ' + fuera + ' fuera de límites'); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
