#!/usr/bin/env node
// Columna: cuantías en Verificaciones y separación de barras en cm (codex/ESTANDAR-ENTREGABLES.md §2, puntos 13 y 14).
// Las cuantías se calculan aquí desde las fórmulas de la NSR-10, sin usar el código de la app.
const A = __dirname + '/../apps/frava-columna/src/', D = require(A + 'ui/datos'), P = require(A + 'draw/planosColumna'), { veredictoColumna, acerosCsv } = require(A + 'draw/acerosColumna');
const memo = { diagrama: 'memoriaDiagrama/memoriaDiagramaHtml', verificar: 'memoriaVerificar/memoriaVerificarHtml', transversal: 'memoriaTransversal/memoriaTransversalHtml' };
let fallas = 0, filas = 0, fuera = 0, esperadas; const exige = (ok, t) => { if (!ok && ++fallas <= 30) console.log('FALLA ' + t); };
const limpio = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'");
const tabla = (h) => ((h.match(/<table class="controles">[\s\S]*?<\/table>/) || [''])[0].match(/<tr[\s\S]*?<\/tr>/g) || []).map((f) => (f.match(/<td[\s\S]*?<\/td>/g) || []).map((c) => c.replace(/<[^>]+>/g, '').trim())).filter((f) => f.length);
const ab = (db) => Math.PI * db * db / 4, numero = (t) => { const x = String(t).match(/-?\d+(\.\d+)?(?=[^\d]*%)/); return x ? +x[0] : NaN; };
function control(id, c, nombre, cual, cita, valor, limite) {
  esperadas++; const q = c.filter((x) => x[0].startsWith(`Cuantía ${cual} · ${nombre} · `)); exige(q.length === 1, `${id}: «Cuantía ${cual} · ${nombre}» aparece ${q.length} veces`); if (q.length !== 1) return;
  const [rotulo, calculado, criterio, estado] = q[0], ok = cual === 'mínima' ? valor >= limite - 1e-7 : valor <= limite + 1e-7; filas++; if (!ok) fuera++;
  exige(rotulo.includes(cita), `${id}: «${rotulo}» no cita ${cita}`); exige((estado === 'Cumple') === ok, `${id}: «${rotulo}» dice «${estado}» con ${valor.toFixed(3)} % y límite ${limite.toFixed(3)} %`);
  for (const [t, v] of [[calculado, valor], [criterio, limite]]) exige(Math.abs(numero(t) - v) <= (Math.abs(v) < 0.1 ? 0.0006 : 0.0051), `${id}: «${rotulo}» muestra «${t}», se esperaba ${v.toFixed(3)} %`);
}
function enCm(id, t, zona) {
  const malo = t.match(/(?<![A-Za-z’']|[+−(] ?)(c\/|[Ee]spiral Ø\d+ paso) ?\d+(\.\d+)?( mm\b|(?! ?cm|\.\d|\d))/); exige(!malo, `${id}: ${zona} da «${malo && malo[0]}» y no cm`);
  const m = t.match(/\|[^|]*([Ss]eparaci[oó]n|[Pp]aso (libre|m[aá]ximo|por|factible|disponible|de la)|Distancia entre ramas|Ramas ·)[^|]*\|(s )?[≤≥]? ?\d[\d. /]*\|?mm(?!²)/); exige(!m, `${id}: ${zona} trae una separación en mm: ${m && m[0]}`);
}
function desarrollo(id, h) { for (const f of (h.split('<table class="desarrollo">')[1] || '').split('</table>')[0].split('<tr').slice(1)) { const y = limpio('<' + f); exige(!(/separaci[oó]n|^paso|distancia entre ramas|^máxim[ao] (admisible|en empalme)/i.test(y.split('|')[1]) && /\|mm\|/.test(y)), `${id}: el desarrollo da una separación en mm: ${y.slice(0, 160)}`); } }
function longitudinal(id, q, d, r) { const a = d.armado, c = d.seccion === 'circular', Ag = c ? ab(d.D) : d.b * d.h, n = c ? a.barras : 2 * a.barrasX + 2 * (a.barrasY - 2), v = 100 * n * ab(a.diametro) / Ag;
  control(id, q, 'longitudinal', 'mínima', 'C.10.9.1', v, 1); control(id, q, 'longitudinal', 'máxima', 'C.10.9.1', v, 100 * d.cuantiaMax);
  if (r.sismo) { const cita = d.disipacion === 'especial' ? 'C.21.6.3.1' : 'C.21.3.5.2'; control(id, q, 'longitudinal, sismo', 'mínima', cita, v, 1); control(id, q, 'longitudinal, sismo', 'máxima', cita, v, 4); } }
function espiralMin(D, rec, fc, fyt) { const Dc = D - 2 * rec; return 0.45 * (D * D / (Dc * Dc) - 1) * fc / Math.min(fyt, 700); }
const medir = {
  diagrama: longitudinal,
  transversal(id, q, d) { if (d.refuerzoTransversal !== 'espiral') return; const Dc = d.D - 2 * d.recubrimiento, t = d.diametroTransversal; control(id, q, 'espiral', 'mínima', 'C.10.9.3', 400 * ab(t) * (Dc - t) / (Dc * Dc * d.separacion), 100 * espiralMin(d.D, d.recubrimiento, d.fc, d.fyt)); },
  verificar(id, q, d, r, s) { longitudinal(id, q, d, r); const a = d.armado, c = d.seccion === 'circular', espiral = c && d.refuerzoTransversal === 'espiral', de = a.estribo, z = r.sismo, sLo = z && (espiral ? s : Math.min(s, z.separacionConfinada));
    const [b, h] = c ? [d.D, d.D] : [d.b, d.h], Dc = b - 2 * a.recubrimiento, minimo = 100 * Math.max(0.062 * Math.sqrt(d.fc), 0.35) / Math.min(d.fyt, 420);
    for (const [t, en, paso] of [[r.cortante, '', s], [z && z.corteLo, ' en Lo', sLo]]) for (const [eje, w] of [['x', c ? b : b], ['y', h]]) { const e = t && t[eje]; if (!e || e.s == null || !(paso > 0)) continue;
      const g = c ? 0 : eje === 'x' ? r.detalle.grapasX : r.detalle.grapasY; control(id, q, 'estribos por cortante ' + (c ? 'resultante' : eje.toUpperCase()) + en, 'mínima', 'C.11.4.6.3', 100 * (2 + g) * ab(de) / (w * paso), minimo); }
    if (z && sLo > 0) { const des = d.disipacion === 'especial', ft = Math.min(d.fyt, 700);
      if (c) control(id, q, 'confinamiento', 'mínima', des ? 'C.21.6.4.4' : 'C.21.3.5.5', 400 * ab(de) * (Dc - de) / (Dc * Dc * sLo), 100 * Math.max((des ? 0.12 : 0.08) * d.fc / ft, espiralMin(d.D, a.recubrimiento, d.fc, d.fyt)));
      else { const hc = h - 2 * a.recubrimiento, f = Math.max((des ? 0.3 : 0.2) * (b * h / (Dc * hc) - 1), des ? 0.09 : 0.06) * d.fc / ft; for (const [e, g, l] of [['X', r.detalle.grapasX, Dc], ['Y', r.detalle.grapasY, hc]]) control(id, q, 'confinamiento ' + e, 'mínima', des ? 'C.21.6.4.4' : 'C.21.3.5.7', 100 * (2 + g) * ab(de) / (l * sLo), 100 * f); } }
    if (espiral && !z && r.cortante) control(id, q, 'espiral', 'mínima', 'C.10.9.3', 400 * ab(de) * (Dc - de) / (Dc * Dc * s), 100 * espiralMin(d.D, a.recubrimiento, d.fc, d.fyt)); },
};
const circ = { seccion: 'circular', D: 500, barras: 8 }, casos = {
  diagrama: [[{}], [{ diametro: 12 }], [{ diametro: 32, barrasX: 4, barrasY: 4 }], [{ ...circ }], [{ ...circ, refuerzoTransversal: 'espiral' }], [{ cuantiaMax: 0.02 }]],
  verificar: [[{}], [{ Vux: 120 }, 200], [{ Vux: 250, Vuy: 220 }, 100], [{ Vux: 120 }, 400], [{ diametro: 12 }], [{ disipacion: 'moderada' }, 100], [{ disipacion: 'especial', Vux: 200, Pu: 150 }, 100], [{ disipacion: 'especial' }, 250], [{ disipacion: 'moderada', diametro: 32, barrasX: 4, barrasY: 4, cuantiaMax: 0.08 }, 100],
    [{ ...circ, Vux: 150 }, 150], [{ ...circ, refuerzoTransversal: 'espiral', Vux: 200 }, 50], [{ ...circ, refuerzoTransversal: 'espiral', Vux: 200 }, 80], [{ ...circ, refuerzoTransversal: 'espiral', disipacion: 'especial', Vux: 60 }, 50], [{ ...circ, disipacion: 'moderada' }, 80]],
  transversal: [[{}], [{ separacion: 350 }], [{ seccion: 'circular', refuerzoTransversal: 'espiral', separacion: 50 }], [{ seccion: 'circular', refuerzoTransversal: 'espiral', separacion: 100 }]] };
for (const [tipo, lista] of Object.entries(casos)) for (const [x, s] of lista) { const id = `${tipo} ${JSON.stringify(x)}${s ? ' s=' + s : ''}`;
  try { const c = D.calcular(tipo, { ...D.inicial[tipo], ...x }); if (!c.ok) { exige(false, `${id}: ${c.errores}`); continue; } const [archivo, fn] = memo[tipo].split('/'), medidas = { altura: 3, separacionEstribos: s ?? 150 }, r = c.resultado;
    const h = require(A + 'draw/' + archivo)[fn](c.entrada, r, { medidas }), t = limpio(h), q = tabla(h), d = { ...D.inicial[tipo], ...x, ...c.entrada }; enCm(id, t, 'la memoria'); desarrollo(id, h); exige(!/NaN|undefined/.test(t), id + ': valores vacíos');
    esperadas = 0; medir[tipo](id, q, d, r, medidas.separacionEstribos); const n = q.filter((f) => f[0].startsWith('Cuantía ')).length; exige(n === esperadas, `${id}: hay ${n} filas de cuantía y se esperaban ${esperadas}`);
    const mala = q.some((f) => f[0].startsWith('Cuantía ') && f[3] !== 'Cumple'); exige(!mala || !/Cumple todas/.test(t), id + ': una cuantía no cumple y el resumen dice que sí');
    if (tipo === 'transversal') { exige(!mala || r.cumple === false, id + ': el veredicto no recoge la cuantía'); continue; } exige(!mala || !veredictoColumna(c.entrada, r, medidas.separacionEstribos).cumple, id + ': el veredicto de pantalla no recoge la cuantía');
    const caso = { tipo, datos: c.entrada, resultado: r, ...medidas }; enCm(id, limpio(P.planoColumnaHtml(caso, {})), 'la lámina'); const dxf = '|' + P.planoColumnaDxf(caso, {}).replace(/\r?\n/g, '|'); enCm(id, dxf, 'el DXF'); exige(/(c\/|paso) ?\d+(\.\d+)? cm/.test(dxf), id + ': el DXF no rotula el refuerzo transversal en cm');
  } catch (e) { exige(false, `${id}: ${e.stack.split('\n').slice(0, 2).join(' ')}`); } }
const { campos, inicial } = D; for (const k of ['separacion', 'paso']) exige(campos[k][1] === 'cm', `el campo «${campos[k][0]}» no va en cm`); exige(inicial.transversal.separacion === 300, 'la separación inicial del diseño debe seguir en mm (300)');
exige(filas > 60, 'pocas cuantías revisadas: ' + filas);
console.log(filas + ' cuantías revisadas, ' + fuera + ' fuera de límites'); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
