#!/usr/bin/env node
// Muro armado: cuantías en Verificaciones y separación de barras en cm (codex/ESTANDAR-ENTREGABLES.md §2, puntos 13 y 14).
// Las cuantías se calculan aquí desde las fórmulas de la NSR-10, sin usar el código de la app.
const A = __dirname + '/../apps/frava-muro/src/', D = require(A + 'ui/datos'), P = require(A + 'draw/planosMuro'), { calcularArmado } = require(A + 'calc/armado');
const { memoriaArmadoHtml } = require(A + 'draw/memoriaArmado'), { planillaMuro, acerosMuroCsv } = require(A + 'draw/acerosMuro');
let fallas = 0, filas = 0, fuera = 0, esperadas; const exige = (ok, t) => { if (!ok && ++fallas <= 30) console.log('FALLA ' + t); };
const limpio = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'");
const tabla = (h) => ((h.match(/<table class="controles">[\s\S]*?<\/table>/) || [''])[0].match(/<tr[\s\S]*?<\/tr>/g) || []).map((f) => (f.match(/<td[\s\S]*?<\/td>/g) || []).map((c) => c.replace(/<[^>]+>/g, '').trim())).filter((f) => f.length);
const beta1 = (fc) => (fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7)), ab = (db) => Math.PI * db * db / 4, rhoT = (fy) => (fy < 420 ? 0.2 : Math.max(0.14, 0.18 * 420 / fy));
const rhoMax = (fc, fy) => 100 * 0.85 * beta1(fc) * fc / fy * 3 / 7, flexMin = (fc, fy) => 100 * Math.max(0.25 * Math.sqrt(fc), 1.4) / fy, leve = (db, fy) => db <= 16 && fy >= 420;
const numero = (t) => { const x = String(t).match(/-?\d+(\.\d+)?(?=[^\d]*%)/); return x ? +x[0] : NaN; };
function control(id, c, nombre, cual, cita, valor, limite) {
  esperadas++; const q = c.filter((x) => x[0].startsWith(`Cuantía ${cual} · ${nombre} · `)); exige(q.length === 1, `${id}: «Cuantía ${cual} · ${nombre}» aparece ${q.length} veces`); if (q.length !== 1) return;
  const [rotulo, calculado, criterio, estado] = q[0], ok = cual === 'mínima' ? valor >= limite - 1e-7 : valor <= limite + 1e-7; filas++; if (!ok) fuera++;
  exige(rotulo.includes(cita), `${id}: «${rotulo}» no cita ${cita}`); exige((estado === 'Cumple') === ok, `${id}: «${rotulo}» dice «${estado}» con ${valor.toFixed(3)} % y límite ${limite.toFixed(3)} %`);
  for (const [t, v] of [[calculado, valor], [criterio, limite]]) exige(Math.abs(numero(t) - v) <= (Math.abs(v) < 0.1 ? 0.0006 : 0.0051), `${id}: «${rotulo}» muestra «${t}», se esperaba ${v.toFixed(3)} %`);
}
function enCm(id, t, zona) {
  const malo = t.match(/(?<![A-Za-z]|[+−(] ?)c\/ ?\d+(\.\d+)?( mm\b|(?! ?cm|\.\d|\d))/); exige(!malo, `${id}: ${zona} da «${malo && malo[0]}» y no cm`);
  const m = t.match(/\|[^|]*(separaci[oó]n|fisuración)[^|]*\|(s )?[≤≥]? ?\d[\d. /]*\|?mm(?!²)/i); exige(!m, `${id}: ${zona} trae una separación en mm: ${m && m[0]}`);
}
function medir(id, q, d, r) {
  const { fc, fy, espesorBase: tb, espesorCorona: tc, espesorZapata: z } = d, As = (e, db) => 1000 * ab(db) / e.separacion;
  const db = { p: d.diametroPantalla, z: d.diametroZapata, h: d.diametroHorizontal, t: d.diametroTemperatura }, P1 = r.pantalla, caras = tb > 0.25 + 1e-12 ? 2 : 1;
  if (P1.separacion) { const e = tb * 1000 - d.recubrimientoPantalla - db.p / 2, v = 100 * As(P1, db.p) / (1000 * e), m = flexMin(fc, fy), dis = 400 * P1.AsRequerido / 3 / (1000 * e);
    control(id, q, 'pantalla, flexión', 'mínima', dis < m ? 'C.10.5.3' : 'C.10.5.1', v, Math.min(m, dis)); control(id, q, 'pantalla, flexión', 'máxima', 'C.10.3.5', v, rhoMax(fc, fy));
    control(id, q, 'pantalla, vertical por cara', 'mínima', 'C.14.3.2', 100 * As(P1, db.p) / (tb * 1e6), (leve(db.p, fy) ? 0.12 : 0.15) / caras); }
  if (r.frente && r.frente.separacion) control(id, q, 'cara frontal, vertical', 'mínima', 'C.14.3.2', 100 * As(r.frente, db.h) / (tb * 1e6), (leve(db.h, fy) ? 0.12 : 0.15) / caras);
  if (r.horizontal.separacion) control(id, q, 'pantalla, horizontal', 'mínima', 'C.14.3.3', 100 * caras * As(r.horizontal, db.h) / ((tb + tc) / 2 * 1e6), leve(db.h, fy) ? 0.2 : 0.25);
  const e = z * 1000 - d.recubrimientoZapata - db.z / 2;
  for (const [n, f] of [['puntera', r.puntera], ['talón', r.talonZapata]]) if (f.separacion) { control(id, q, n, 'mínima', 'C.7.12.2.1', 100 * As(f, db.z) / (z * 1e6), rhoT(fy)); control(id, q, n, 'máxima', 'C.10.3.5', 100 * As(f, db.z) / (1000 * e), rhoMax(fc, fy)); }
  if (r.temperatura.separacion) control(id, q, 'zapata, temperatura', 'mínima', 'C.7.12.2.1', 100 * r.temperatura.capas * As(r.temperatura, db.t) / (z * 1e6), rhoT(fy));
  if (r.dentellon) { const w = d.dentellonAncho, x = d.diametroDentellon ?? 12, g = w * 1000 - d.recubrimientoZapata - x / 2, f = r.dentellon;
    if (f.separacion) { control(id, q, 'dentellón', 'mínima', 'C.7.12.2.1', 100 * As(f, x) / (w * 1e6), rhoT(fy)); control(id, q, 'dentellón', 'máxima', 'C.10.3.5', 100 * As(f, x) / (1000 * g), rhoMax(fc, fy)); }
    control(id, q, 'dentellón, longitudinal', 'mínima', 'C.7.12.2.1', 100 * f.longitudinal.barras * ab(db.t) / (w * d.dentellonProfundidad * 1e6), rhoT(fy)); }
}
const casos = [{}, { kh: 0.15 }, { fy: 280, espesorZapata: 0.6 }, { fc: 35, fy: 500 }, { espesorCorona: 0.2, espesorBase: 0.25, H: 3, B: 2.2, puntera: 0.5 }, { diametroPantalla: 20, diametroHorizontal: 20 }, { fisuracionZapata: true },
  { dentellonX: 1, dentellonProfundidad: 0.6, dentellonAncho: 0.4 }, { dentellonX: 1, dentellonProfundidad: 0.6, dentellonAncho: 0.4, nivelAgua: 1, fisuracionZapata: true }, { nivelAgua: 1 }, { i: 10 }, { espesorZapata: 0.25 }, { espesorBase: 0.3, espesorCorona: 0.2 }, { q: 30 }];
let vistos = 0;
for (const x of casos) { const id = 'armado ' + JSON.stringify(x);
  try { const c = D.calcular('armado', { ...D.inicial.armado, ...x }, calcularArmado); if (!c.ok) { exige(false, `${id}: ${c.errores}`); continue; } vistos++;
    const d = { ...D.completar('armado', { ...D.inicial.armado, ...x }), ...c.entrada }, r = c.resultado, h = memoriaArmadoHtml(c.entrada, r, {}), t = limpio(h), q = tabla(h);
    enCm(id, t, 'la memoria'); for (const f of (h.split('<table class="desarrollo">')[1] || '').split('<tr').slice(1)) { const y = limpio('<' + f); exige(!(/separaci[oó]n/i.test(y.split('|')[1]) && /\|mm\|/.test(y)), `${id}: el desarrollo da una separación en mm: ${y.slice(0, 160)}`); }
    esperadas = 0; medir(id, q, d, r); const n = q.filter((f) => f[0].startsWith('Cuantía ')).length; exige(n === esperadas, `${id}: hay ${n} filas de cuantía y se esperaban ${esperadas}`);
    exige(!q.some((f) => /mm²/.test(f[1] + f[2])), `${id}: queda un control de acero en mm²: ${(q.find((f) => /mm²/.test(f[1] + f[2])) || [])[0]}`);
    for (const e of ['Pantalla', 'Puntera', 'Talón']) exige(q.some((f) => f[0].startsWith(e + ' · Flexión')), `${id}: falta «${e} · Flexión» contra Mu`);
    exige(!q.some((f) => f[0].startsWith('Cuantía ') && f[3] !== 'Cumple') || !/Cumple todas/.test(t), id + ': una cuantía no cumple y el resumen dice que sí');
    const html = P.planoMuroHtml('armado', c, {}), dxf = '|' + P.planoMuroDxf('armado', c, {}).replace(/\r?\n/g, '|'); enCm(id, limpio(html), 'la lámina'); enCm(id, dxf, 'el DXF'); exige(/c\/ ?\d+(\.\d+)? cm/.test(dxf), id + ': el DXF no rotula las barras en cm');
    const p = planillaMuro(c.entrada, r); if (p) { const [cab, fila] = acerosMuroCsv(p).split('\n'); exige(cab.includes('Separacion_cm') && !cab.includes('Separacion_mm'), id + ': la planilla no da Separacion_cm'); exige(+fila.split(',')[2] === r.pantalla.separacion / 10, `${id}: la planilla da ${fila.split(',')[2]} y son ${r.pantalla.separacion / 10} cm`); }
  } catch (e) { exige(false, `${id}: ${e.stack.split('\n').slice(0, 2).join(' ')}`); } }
if (process.argv.includes('-v')) console.log(vistos + ' casos');
exige(filas > 120, 'pocas cuantías revisadas: ' + filas);
console.log(filas + ' cuantías revisadas, ' + fuera + ' fuera de límites'); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
