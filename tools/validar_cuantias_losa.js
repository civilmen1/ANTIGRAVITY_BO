#!/usr/bin/env node
// Losa: cuantías en Verificaciones y separación de barras en cm (codex/ESTANDAR-ENTREGABLES.md §2, puntos 13 y 14).
// Las cuantías se calculan aquí desde las fórmulas de la NSR-10, sin usar el código de la app.
const A = __dirname + '/../apps/frava-losa/src/', { calcular, inicial } = require(A + 'ui/datos');
const P = require(A + 'draw/memoriaPanel'), U = require(A + 'draw/memoriaUnaDireccion'), N = require(A + 'draw/memoriaNervada'), SV = require(A + 'draw/memoriaSinVigas'), V = require(A + 'draw/memoriaVigueta');
const planos = require(A + 'draw/planosLosa'), aceros = require(A + 'draw/acerosLosa'), { armadoSinVigas } = require(A + 'draw/planoSinVigas');
let fallas = 0, filas = 0, fuera = 0; const exige = (ok, t) => { if (!ok && ++fallas <= 30) console.log('FALLA ' + t); };
const texto = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|').replace(/&nbsp;/g, ' ');
const beta1 = (fc) => (fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7)), ab = (db) => Math.PI * db * db / 4;
const ro = (fy) => (fy < 420 ? 0.002 : Math.max(0.0014, 0.0018 * 420 / fy));
// Acero con εt = 0.004 (C.10.3.5): c = 3d/7; con ala, el bloque que pasa de hf solo ocupa el alma.
const maximo = (fc, fy, b, d, bw = b, hf = Infinity) => { const a = beta1(fc) * 3 * d / 7; return 0.85 * fc * (a <= hf ? b * a : bw * a + (b - bw) * hf) / fy; };
const numero = (t) => { const x = String(t).match(/-?\d+(\.\d+)?(?=[^\d]*%)/); return x ? +x[0] : NaN; };
function control(id, controles, nombre, cual, cita, valor, limite) { // valor y límite en %
  const c = controles.filter((x) => x[0].startsWith(`Cuantía ${cual} · ${nombre} · `)); exige(c.length === 1, `${id}: «Cuantía ${cual} · ${nombre}» aparece ${c.length} veces`); if (c.length !== 1) return;
  const [rotulo, criterio, ok, calculado] = c[0], cumple = cual === 'mínima' ? valor >= limite - 1e-7 : valor <= limite + 1e-7; filas++; if (!cumple) fuera++;
  exige(rotulo.includes(cita), `${id}: «${rotulo}» no cita ${cita}`); exige(!!ok === cumple, `${id}: «${rotulo}» dice ${ok} y es ${cumple} (${valor} / ${limite})`);
  exige(Math.abs(numero(calculado) - valor) <= 0.0151, `${id}: «${rotulo}» = ${calculado}, se esperaba ${valor.toFixed(2)} %`); exige(Math.abs(numero(criterio) - limite) <= 0.0051, `${id}: límite de «${rotulo}» = ${criterio}, se esperaba ${limite.toFixed(2)} %`);
  exige(/≥/.test(criterio) === (cual === 'mínima'), `${id}: el signo de «${rotulo}» es ${criterio}`);
}
// Ninguna separación de barras en mm, y todo rótulo c/ lleva cm.
function enCm(id, t, zona, unidad = true) {
  const malos = (t.match(/c\/ ?\d+(\.\d+)?( ?mm)?/g) || []).filter((x) => /mm/.test(x) || +x.match(/[\d.]+/)[0] > 60); exige(!malos.length, `${id}: ${zona} trae ${[...new Set(malos)].slice(0, 3)}`);
  exige(!/Separaci[oó]n(?! (máxima )?entre (nervios|ejes)| máxima de viguetas| de riostras| libre de viguetas)[^|=]{0,60}\|\d[\d.]*\|mm/.test(t), `${id}: ${zona} trae una separación de barras en mm: ${(t.match(/Separaci[oó]n(?! (máxima )?entre (nervios|ejes)| máxima de viguetas| de riostras| libre de viguetas)[^|=]{0,60}\|\d[\d.]*\|mm/) || [''])[0]}`);
  if (unidad) exige(!(t.match(/c\/ ?\d+(\.\d+)?(?! ?cm|\d|\.)/g) || []).length, `${id}: ${zona} trae separación sin unidad: ${(t.match(/c\/ ?\d+(\.\d+)?(?! ?cm|\d|\.).{0,8}/g) || []).slice(0, 2)}`);
}
function revisar(tipo, x, resumen, html, medir) {
  const c = calcular(tipo, { ...inicial[tipo], ...x }), id = tipo + ' ' + JSON.stringify(x); if (!c.ok) return exige(false, `${id}: ${c.errores}`);
  const d = c.entrada, r = c.resultado, { controles, filas: f } = resumen(d, r, true); medir(id, controles, d, r, f);
  const m = texto(html(d, r, {})); enCm(id, m, 'la memoria'); exige(!/NaN|undefined/.test(m), id + ': valores vacíos'); return c;
}
try {
  const franjas = { aNeg: 'negativo en la luz corta', aPos: 'positivo en la luz corta', aNegDiscontinuo: 'negativo de borde discontinuo en la luz corta', bNeg: 'negativo en la luz larga', bPos: 'positivo en la luz larga', bNegDiscontinuo: 'negativo de borde discontinuo en la luz larga' };
  const esq = { superiorA: 'Esquina superior corta', superiorB: 'Esquina superior larga', inferiorA: 'Esquina inferior corta', inferiorB: 'Esquina inferior larga' };
  for (const x of [{}, { caso: 1 }, { caso: 4, h: 180 }, { caso: 7, la: 5, lb: 5, cargaViva: 14 }, { h: 100, cargaViva: 9 }, { fy: 280, fc: 35 }, { fy: 500 }, { h: 90, la: 4.5, cargaViva: 12, fc: 17 }]) {
    const c = revisar('panel', x, P.resumenPanel, P.memoriaPanelHtml, (id, k, d, r) => {
      for (const [q, n] of [...Object.entries(franjas).map(([a, b]) => [r.armado[a], b]), ...(r.esquinas ? Object.entries(esq).map(([a, b]) => [r.esquinas[a], b]) : [])]) if (q && q.AsProvisto) {
        control(id, k, n, 'mínima', 'C.7.12.2.1', q.AsProvisto / (10 * d.h), 100 * ro(d.fy)); control(id, k, n, 'máxima', 'C.10.3.5', q.AsProvisto / (10 * q.d), 100 * maximo(d.fc, d.fy, 1000, q.d) / (1000 * q.d)); } });
    if (!c) continue; let M; try { M = aceros.armadoLosa(c, 1); } catch { continue; } const dxf = planos.planoLosaDxf(M, {}), h = texto(planos.planoLosaHtml(M, {})); enCm('panel', dxf.replace(/\r?\n/g, '|'), 'el DXF'); enCm('panel', h, 'la lámina'); exige(/c\/\d+(\.\d+)? cm/.test(h), 'panel: la lámina no rotula separaciones en cm');
  }
  const zonas = { positivo: 'positivo', negativoInterior: 'negativo interior', negativoExterior: 'negativo exterior' };
  for (const x of [{}, { tramo: 'extremo' }, { tramo: 'interior', h: 130 }, { tramo: 'voladizo', ln: 1.5 }, { h: 120, cargaViva: 9, ln: 4.5 }, { fy: 280 }, { diametro: 8, fy: 500 }])
    revisar('unaDireccion', x, U.resumenUnaDireccion, U.memoriaUnaDireccionHtml, (id, k, d, r, f) => {
      for (const [z, n] of Object.entries(zonas)) { const q = r.franjas[z]; if (!q || !q.AsProvisto) continue; control(id, k, n, 'mínima', 'C.7.12.2.1', q.AsProvisto / (10 * d.h), 100 * ro(d.fy)); control(id, k, n, 'máxima', 'C.10.3.5', q.AsProvisto / (10 * r.d), 100 * maximo(d.fc, d.fy, 1000, r.d) / (1000 * r.d)); }
      control(id, k, 'repartición', 'mínima', 'C.7.12.2.1', 100 * ab(d.diametro) / r.temperatura.s / d.h, 100 * ro(d.fy)); exige(f.find((y) => y[0] === 'Separación máxima')?.[2] === 'cm', id + ': «Separación máxima» debe ir en cm'); });
  for (const x of [{}, { tramo: 'extremo', cargaViva: 4 }, { tramo: 'interior' }, { tramo: 'voladizo', ln: 1.6 }, { h: 300, hf: 60, bw: 120, ln: 6, cargaViva: 5 }, { ln: 2, cargaViva: 1, cargaMuerta: 0.5 }, { bw: 120, recubrimiento: 20, cargaViva: 10, ln: 5, diametro: 16, h: 280 }])
    revisar('nervada', x, N.resumenNervada, N.memoriaNervadaHtml, (id, k, d, r, f) => {
      const base = Math.max(0.25 * Math.sqrt(d.fc), 1.4) / d.fy * d.bw * r.d;
      for (const [z, n] of Object.entries(zonas)) { const q = r.nervio[z], sup = z !== 'positivo', As = q && (sup ? q.As : q.AsProvisto); if (!As) continue;
        const total = sup && d.tramo === 'voladizo' ? base * Math.min(2 * d.bw, r.bf) / d.bw : base, min = Math.min(total, 4 * q.AsReq / 3), area = d.bw * r.d;
        control(id, k, n, 'mínima', min < total ? 'C.10.5.3' : 'C.10.5', 100 * As / area, 100 * min / area); control(id, k, n, 'máxima', 'C.10.3.5', 100 * As / area, 100 * (sup ? maximo(d.fc, d.fy, d.bw, r.d) : maximo(d.fc, d.fy, r.bf, r.d, d.bw, d.hf)) / area); }
      exige(f.some((y) => y[0] === 'Cuantía mínima de la loseta' && Math.abs(+y[1] - 100 * ro(d.fy)) < 0.0051 && y[2] === '%'), id + ': falta «Cuantía mínima de la loseta»'); });
  revisar('vigueta', {}, V.resumenVigueta, V.memoriaViguetaHtml, (id, k, d, r, f) => exige(f.some((y) => y[0] === 'Cuantía mínima de la loseta' && +y[1] === 0.18 && y[2] === '%'), id + ': falta «Cuantía mínima de la loseta»'));
  const zs = require(A + 'calc/sinVigas').zonas;
  for (const x of [{}, { abaco: 'si' }, { abaco: 'si', lAbaco1: 1.2, lAbaco2: 1.2 }, { estribos: 'si', h: 210, cargaViva: 4 }, { estribos: 'si', sEstribo: 75, separacionRamas: 125 }, { h: 180, cargaViva: 9 }, { fy: 280, fc: 35 }]) {
    const c = revisar('sinVigas', x, SV.resumenSinVigas, SV.memoriaSinVigasHtml, (id, k, d, r) => {
      for (const e of r.direcciones) for (const [fr, q] of Object.entries(e.franjas)) for (const [z, n] of Object.entries(zs)) { const a = q[z]; if (!a || !a.AsProvisto) continue;
        const gruesa = a.b != null, b = a.b ?? q.ancho, Ag = q.ancho * d.h + (gruesa ? b * d.hAbaco : 0), nombre = `D${e.direccion} ${fr}, ${n}`;
        control(id, k, nombre, 'mínima', 'C.7.12.2.1', 100 * a.AsProvisto / Ag, 100 * ro(d.fy)); control(id, k, nombre, 'máxima', 'C.10.3.5', 100 * a.AsProvisto / (b * a.d), 100 * maximo(d.fc, d.fy, b, a.d) / (b * a.d)); } });
    if (!c) continue; let M; try { M = armadoSinVigas(c); } catch { continue; } const h = texto(planos.planoLosaHtml(M, {})), csv = aceros.acerosLosaCsv(M), dxf = planos.planoLosaDxf(M, {}); enCm('sinVigas', h, 'la lámina', false); enCm('sinVigas', dxf, 'el DXF', false); enCm('sinVigas', csv, 'la planilla'); exige(/eparaciones c\/ en cm/.test(h) && /eparaciones c\/ en cm/.test(dxf), 'sinVigas: la lámina debe decir «Separaciones c/ en cm»');
  }
  exige(filas > 250, 'pocas cuantías revisadas: ' + filas); exige(fuera > 0, 'ningún caso de prueba queda fuera de la cuantía máxima');
  // Los datos del diseño siguen en mm: lo que cambia es el campo.
  const { campos } = require(A + 'ui/datos'); for (const k of ['separacionRamas', 'sEstribo']) exige(campos[k][1] === 'cm', `el campo ${k} debe ingresarse en cm`); exige(inicial.sinVigas.sEstribo === 80 && inicial.sinVigas.separacionRamas === 120, 'los diseños guardados conservan mm');
  const q = calcular('sinVigas', { ...inicial.sinVigas, estribos: 'si' }); exige(texto(SV.memoriaSinVigasHtml(q.entrada, q.resultado, {})).includes('Separación entre filas|8|cm'), 'la memoria debe mostrar el dato «Separación entre filas» como 8 cm');
} catch (e) { exige(false, e.stack.split('\n').slice(0, 2).join(' ')); }
console.log(filas + ' cuantías revisadas, ' + fuera + ' fuera de límites'); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
