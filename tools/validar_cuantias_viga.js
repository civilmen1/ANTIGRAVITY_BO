#!/usr/bin/env node
// Viga: cuantías en Verificaciones y separación de barras en cm (codex/ESTANDAR-ENTREGABLES.md §2, puntos 13 y 14).
// Las cuantías se calculan aquí desde las fórmulas de la NSR-10, sin usar el código de la app.
const A = __dirname + '/../apps/frava-viga/src/', D = require(A + 'ui/datos'), ini = { ...D.inicial, ...D.inicialV2 };
const memo = { flexion: 'memoriaFlexion/memoriaFlexionHtml', flexionT: 'memoriaFlexionT/memoriaFlexionTHtml', cortante: 'memoriaCortante/memoriaCortanteHtml', sismica: 'memoriaSismica/memoriaSismicaHtml' };
const planos = require(A + 'draw/planosViga'), { armadoViga, cortanteAlma } = require(A + 'draw/acerosViga'), { armadoSismico } = require(A + 'draw/armadoSismico');
let fallas = 0, filas = 0, fuera = 0; const exige = (ok, t) => { if (!ok && ++fallas <= 30) console.log('FALLA ' + t); };
const limpio = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'");
const controles = (h) => ((h.match(/<table class="controles">[\s\S]*?<\/table>/) || [''])[0].match(/<tr[\s\S]*?<\/tr>/g) || []).map((f) => (f.match(/<td[\s\S]*?<\/td>/g) || []).map((c) => c.replace(/<[^>]+>/g, '').trim())).filter((f) => f.length);
const beta1 = (fc) => (fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7)), ab = (db) => Math.PI * db * db / 4, flexMin = (fc, fy) => 100 * Math.max(0.25 * Math.sqrt(fc), 1.4) / fy;
const numero = (t) => { const x = String(t).match(/-?\d+(\.\d+)?(?=[^\d]*%)/); return x ? +x[0] : NaN; };
function control(id, c, nombre, cual, cita, valor, limite) {
  const q = c.filter((x) => x[0].startsWith(`Cuantía ${cual} · ${nombre} · `)); exige(q.length === 1, `${id}: «Cuantía ${cual} · ${nombre}» aparece ${q.length} veces`); if (q.length !== 1) return;
  const [rotulo, calculado, criterio, estado] = q[0], ok = cual === 'mínima' ? valor >= limite - 1e-7 : valor <= limite + 1e-7; filas++; if (!ok) fuera++;
  exige(rotulo.includes(cita), `${id}: «${rotulo}» no cita ${cita}`); exige((estado === 'Cumple') === ok, `${id}: «${rotulo}» dice ${estado} (${valor} / ${limite})`);
  const t = (v) => (v < 0.1 ? 0.0006 : 0.0051); exige(Math.abs(numero(calculado) - valor) <= t(valor) + 1e-4, `${id}: «${rotulo}» = ${calculado}, se esperaba ${valor.toFixed(3)} %`); exige(Math.abs(numero(criterio) - limite) <= t(limite) + 1e-4, `${id}: límite de «${rotulo}» = ${criterio}, se esperaba ${limite.toFixed(3)} %`);
}
function enCm(id, t, zona) {
  const malos = t.match(/c\/ ?\d+(\.\d+)?(?! ?cm|\d|\.)/g) || []; exige(!malos.length, `${id}: ${zona} trae separación sin cm: ${[...new Set(malos)].slice(0, 3)}`);
  const m = t.match(/\|(Separaci[oó]n|Paso (confinado|central|extremo|en empalme|viable|máximo|por cortante)|Primer estribo|Fisuración)[^|]*\|(s )?[≤≥]? ?\d[\d. /]*\|?mm(?!²)/); exige(!m, `${id}: ${zona} trae una separación en mm: ${m && m[0]}`);
  exige(!/1\.º a 50 mm|a 50 mm de cada cara/.test(t), `${id}: ${zona}: el primer estribo va en cm`);
}
function revisar(tipo, x, medir, calcular) {
  const id = tipo + ' ' + JSON.stringify(x), c = calcular ? calcular() : D.calcular(tipo, { ...ini[tipo], ...x }); if (!c.ok) return exige(false, `${id}: ${c.errores}`);
  const [archivo, fn] = memo[tipo].split('/'), h = require(A + 'draw/' + archivo)[fn](c.entrada, c.resultado, {}), t = limpio(h); enCm(id, t, 'la memoria'); exige(!/NaN|undefined/.test(t), id + ': valores vacíos'); const q = controles(h);
  exige(!q.some((f) => /Acero mínimo|As m[íá][nx]\./.test(f[0])), id + ': quedan controles de acero en mm²'); medir(id, q, c.entrada, c.resultado); return c;
}
function laminas(id, M) { for (const [z, t] of [['la lámina', limpio(planos.planoVigaHtml(M, {}))], ['el DXF', '|' + planos.planoVigaDxf(M, {}).replace(/\r?\n/g, '|')]]) { enCm(id, t, z); exige(/c\/ ?\d+(\.\d+)? cm/.test(t), `${id}: ${z} no rotula los estribos en cm`); } }
try {
  const flexion = (id, q, d, r) => {
    if (!r.barras) return exige(!q.some((f) => /^Cuantía/.test(f[0])), id + ': sin armado no hay cuantía');
    const b = d.b ?? d.bw, area = b * r.d, [n1, n2] = [].concat(r.barras, 0), dt = d.h - d.recubrimiento - d.estribo - d.diametro / 2, As = (n1 + n2) * ab(d.diametro), T = d.forma && d.forma !== 'rectangular', bf = T ? r.bf : b, hf = T ? d.hf : Infinity;
    const base = flexMin(d.fc, d.fy), dis = r.AsReq == null ? Infinity : 400 * r.AsReq / 3 / area; control(id, q, 'tracción', 'mínima', dis < base ? 'C.10.5.3' : 'C.10.5', 100 * As / area, Math.min(base, dis));
    const a = beta1(d.fc) * 3 * dt / 7, max = 0.85 * d.fc * (a <= hf ? bf * a : b * a + (bf - b) * hf) / d.fy; control(id, q, 'tracción', 'máxima', 'C.10.3.5', 100 * As / area, 100 * max / area);
    const duc = q.find((f) => f[0].startsWith('Ductilidad')), cm = q.find((f) => f[0].startsWith('Cuantía máxima')); exige(duc && cm && duc[3] === cm[3], `${id}: la cuantía máxima y la ductilidad no coinciden`);
  };
  for (const x of [{}, { Mu: 20 }, { Mu: 60 }, { barras: 2 }, { barras: 5, diametro: 32 }, { h: 1000, Mu: 500 }, { fc: 35, fy: 500, Mu: 220 }, { fy: 280, Mu: 90 }, { fc: 42, Mu: 300 }, { Mu: 900 }]) revisar('flexion', x, flexion);
  for (const x of [{}, { Mu: 60 }, { Mu: 900, h: 700 }, { Mu: 900, n1: 4, n2: 4 }, { n1: 4, n2: 2, separacionCapas: 35 }, { bf: 400, forma: 'aislada', hf: 150, Mu: 700, n1: 4, n2: 4 }, { forma: 'rectangular', b: 300, Mu: 450 }, { forma: 'rectangular', b: 300, n1: 4, n2: 4 }, { h: 1000, Mu: 1200 }])
    revisar('flexionT', x, flexion, () => D.calcularSeccion('flexionT', { ...ini.flexionT, ...x }));
  const estribos = (id, q, nombre, d, s, exigido, ramas = d.ramas) => { const f = q.filter((y) => y[0].startsWith(`Cuantía mínima · ${nombre} · `)); if (!exigido || !s) return exige(!f.length, `${id}: «${nombre}» no exige estribos y trae cuantía`);
    control(id, q, nombre, 'mínima', 'C.11.4.6.3', 100 * ramas * ab(d.estribo) / (d.b * s), 100 * Math.max(0.062 * Math.sqrt(d.fc), 0.35) / Math.min(d.fyt, 420)); };
  for (const x of [{}, { Vu: 20 }, { Vu: 60 }, { Vu: 350 }, { b: 500, Vu: 150 }, { fyt: 500, b: 600, Vu: 190 }, { ramas: 4, Vu: 300 }, { fc: 35, Vu: 90 }]) revisar('cortante', x, (id, q, d, r) => estribos(id, q, 'estribos', d, r.s, r.s != null));
  for (const x of [{}, { disipacion: 'especial', c1: 450 }, { nSupCentro: 2, diametroSup: 12, diametroInf: 12 }, { diametroSup: 32, nSupApoyo: 5, h: 400 }, { VuAnalisis: 20, wu: 5, ln: 8 }, { disipacion: 'especial', c1: 500, h: 600, VuAnalisis: 300 }, { fc: 28, fy: 420, nInfCentro: 3 }, { b: 200, h: 350, diametroSup: 25, nSupApoyo: 5 }]) {
    const c = revisar('sismica', x, (id, q, d, r) => {
      const cita = d.disipacion === 'especial' ? 'C.21.5.2.1' : 'C.21.3.4.3';
      for (const [cara, db, n] of [['superior', d.diametroSup, { apoyo: d.nSupApoyo, centro: d.nSupCentro }], ['inferior', d.diametroInf, { apoyo: d.nInfApoyo, centro: d.nInfCentro }]]) for (const z of ['apoyo', 'centro']) { const a = d.b * (d.h - d.recubrimiento - d.estribo - db / 2), v = 100 * n[z] * ab(db) / a; control(id, q, `${cara}, ${z}`, 'mínima', cita, v, flexMin(d.fc, d.fy)); control(id, q, `${cara}, ${z}`, 'máxima', cita, v, 2.5); }
      estribos(id, q, 'estribos en extremo', d, r.separacionConfinada, r.extremo.s != null); estribos(id, q, 'estribos en centro', d, r.separacionCentral, r.centro.s != null); });
    if (c && c.resultado.totalEstribos) laminas('sismica ' + JSON.stringify(x), armadoSismico(c.entrada, c.resultado));
  }
  for (const Mu of [150, 60]) laminas('plano ' + Mu, armadoViga(6, D.calcular('flexion', { ...ini.flexion, Mu }), D.calcular('cortante', ini.cortante)));
  const T = D.calcularSeccion('flexionT', { ...ini.flexionT, n1: 4, n2: 2 }), Q = D.calcular('cortante', cortanteAlma(T, { Vu: 250, fyt: 420, ramas: 2 })); laminas('plano T', armadoViga(8, T, Q));
  exige(filas > 110, 'pocas cuantías revisadas: ' + filas); exige(fuera > 3, 'casi ningún caso queda fuera de límites: ' + fuera);
  exige(D.campos.separacionCapas[1] === 'cm', 'el campo separacionCapas debe ingresarse en cm'); exige(ini.flexionT.separacionCapas === 25, 'los diseños guardados conservan mm'); exige(/Separación libre entre capas\|2\.5\|cm/.test(limpio(require(A + 'draw/memoriaFlexionT').memoriaFlexionTHtml(T.entrada, T.resultado, {}))), 'la memoria debe mostrar «Separación libre entre capas» como 2.5 cm');
} catch (e) { exige(false, e.stack.split('\n').slice(0, 3).join(' ')); }
console.log(filas + ' cuantías revisadas, ' + fuera + ' fuera de límites'); console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
