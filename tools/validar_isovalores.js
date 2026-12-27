// Validador independiente del módulo de isovalores (tarea 170). Lo mantiene Claude; Codex no lo modifica.
//   node tools/validar_isovalores.js
const path = require('path');
const raiz = path.join(__dirname, '..', 'apps');
const { isolineas, nivelesRedondos, mapaIsovalores } = require(path.join(raiz, 'frava-canal/src/draw/isovalores'));
let fallas = 0;
const falla = t => { fallas++; console.log('FALLA ' + t); };
const malla = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const campo = (xs, ys, f) => ys.map(y => xs.map(x => f(x, y)));
const largo = t => t.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - t[i][0], p[1] - t[i][1]), 0);
const xs = malla(-2, 2, 81), ys = malla(-1.5, 1.5, 61);

// Plano: rectas exactas. Círculo: radio y perímetro. Silla: x·y constante y dos ramas.
for (const { nivel, trazos } of isolineas({ xs, ys, valores: campo(xs, ys, (x, y) => 2 * x - y), niveles: [-1, 0.5, 2] })) {
  if (!trazos.length) falla('plano sin isolínea ' + nivel);
  for (const [x, y] of trazos.flat()) if (Math.abs(2 * x - y - nivel) > 1e-9) { falla('plano ' + nivel); break; }
  if (trazos.length !== 1) falla(`plano ${nivel}: ${trazos.length} trazos; se espera 1 continuo`);
}
const [c] = isolineas({ xs, ys, valores: campo(xs, ys, (x, y) => x * x + y * y), niveles: [1] });
if (c.trazos.length !== 1) falla(`círculo en ${c.trazos.length} trazos`);
for (const [x, y] of c.trazos.flat()) if (Math.abs(Math.hypot(x, y) - 1) > 0.002) { falla('radio del círculo'); break; }
if (Math.abs(largo(c.trazos[0]) - 2 * Math.PI) > 0.02) falla('perímetro del círculo ' + largo(c.trazos[0]));
const [s] = isolineas({ xs, ys, valores: campo(xs, ys, (x, y) => x * y), niveles: [0.5] });
if (s.trazos.length !== 2) falla(`silla en ${s.trazos.length} ramas`);
for (const [x, y] of s.trazos.flat()) if (Math.abs(x * y - 0.5) > 0.002) { falla('silla'); break; }

// Celdas sin valor: ningún trazo las cruza.
const hueco = isolineas({ xs, ys, valores: campo(xs, ys, (x, y) => x > 0.5 ? null : y), niveles: [0.2] })[0];
if (!hueco.trazos.length || hueco.trazos.flat().some(([x]) => x > 0.5 + 1e-9)) falla('la isolínea entra en la zona sin valor');
const constante = isolineas({ xs, ys, valores: campo(xs, ys, () => 3), niveles: [3] });
if (constante[0].trazos.flat().some(p => !p.every(Number.isFinite))) falla('campo constante');

for (const [a, b] of [[0, 1], [83.2, 197.6], [-41, 12], [0.0012, 0.0049], [1e4, 9e4]]) {
  const n = nivelesRedondos(a, b);
  if (n.length < 4 || n.length > 12) falla(`niveles ${a}–${b}: ${n.length}`);
  if (n.some(v => v < a || v > b)) falla('nivel fuera de rango');
  const paso = n[1] - n[0], m = paso / 10 ** Math.floor(Math.log10(paso) + 1e-9);
  if (![1, 2, 2.5, 5, 10].some(k => Math.abs(k - m) < 1e-6)) falla(`paso ${paso} no es redondo`);
}

// Dibujo: valores con decimales, límite, punto y ningún texto encima de otro.
const base = { id: 'prueba', titulo: 'Prueba', magnitud: 'q', unidad: 'kPa', decimales: 1,
  ejeX: { nombre: 'x', unidad: 'm', decimales: 2 }, ejeY: { nombre: 'y', unidad: 'm', decimales: 2 }, xs, ys };
const revisar = (nombre, svg) => {
  if (/NaN|undefined|null|Infinity/.test(svg)) falla(nombre + ': valor no numérico en el SVG');
  if (!/viewBox="0 0 [\d.]+ [\d.]+"/.test(svg)) falla(nombre + ': sin viewBox');
  const textos = [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, at, t]) => {
    const n = k => Number(at.match(new RegExp(`\\b${k}="([-\\d.]+)"`))?.[1]);
    const alto = n('font-size'), ancho = t.length * alto * 0.5;
    if (!(alto >= 9)) falla(`${nombre}: texto de ${alto} en «${t}»`);
    if (/rotate/.test(at)) return null;
    const ancla = at.match(/text-anchor="(\w+)"/)?.[1] ?? 'start';
    const x = n('x') - (ancla === 'middle' ? ancho / 2 : ancla === 'end' ? ancho : 0);
    return { t, x, y: n('y') - alto * 0.75, u: x + ancho, v: n('y') };
  }).filter(Boolean);
  textos.forEach((a, i) => textos.slice(i + 1).forEach(b => {
    if (Math.min(a.u, b.u) - Math.max(a.x, b.x) > 1 && Math.min(a.v, b.v) - Math.max(a.y, b.y) > 1) falla(`${nombre}: «${a.t}» sobre «${b.t}»`);
  }));
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  for (const a of textos) if (a.x < -1 || a.u > w + 1 || a.y < -1 || a.v > h + 1) falla(`${nombre}: «${a.t}» fuera del dibujo`);
  return textos.map(a => a.t);
};
const valores = campo(xs, ys, (x, y) => 120 + 30 * x + 12 * y);
const t1 = revisar('plano', mapaIsovalores({ ...base, valores, limite: { valor: 150, texto: 'qadm' }, punto: { x: 0.4, y: 0.2, texto: 'Diseño' } }));
if (t1.filter(t => /^\d+\.\d$/.test(t)).length < 6) falla('faltan isolíneas rotuladas con un decimal');
if (!t1.some(t => /Diseño/.test(t)) || !t1.some(t => t.includes('134.4'))) falla('el punto de diseño no muestra su valor (134.4)');
if (!t1.some(t => /qadm/.test(t))) falla('la isolínea límite no está rotulada');
revisar('signo', mapaIsovalores({ ...base, valores: campo(xs, ys, (x, y) => 40 * x * y) }));
revisar('hueco', mapaIsovalores({ ...base, valores: campo(xs, ys, (x, y) => x + y > 1.5 ? null : 100 * Math.exp(-x * x - y * y)) }));
revisar('constante', mapaIsovalores({ ...base, valores: campo(xs, ys, () => 85.5) }));

// Mapas de cada app: { mapasXxx(caso) } se registra aquí al integrar su tarea.
const zapata = require(path.join(raiz, 'frava-zapata/src/draw/mapasZapata'));
const { calcular, inicial } = require(path.join(raiz, 'frava-zapata/src/ui/datos'));
const caso = extra => calcular('verificar', { ...inicial.verificar, ...extra });
const casi = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const mapaDe = (k, id) => zapata.mapasZapata('verificar', k).find(m => m.id === id) ?? (falla('falta el mapa ' + id), null);
const esquina = (m, n) => { const k = Math.sqrt(m * m + n * n + 1); return (Math.atan(m * n / k) + m * n / k * (1 / (1 + m * m) + 1 / (1 + n * n))) / (2 * Math.PI); };
if (!casi(esquina(1, 1), 0.1752, 1e-3)) falla('referencia de Newmark');
for (const extra of [{}, { MxD: '40' }, { MxD: '-30', MyD: '25' }]) {
  const k = caso(extra);
  if (!k.ok) { falla('caso de zapata ' + JSON.stringify(extra) + ' ' + k.errores); continue; }
  const { entrada: d, resultado: r } = k;
  const q = mapaDe(k, 'presion');
  if (q) {
    const v = q.valores.flat().filter(Number.isFinite);
    if (!casi(Math.max(...v), r.qmax, 1e-6)) falla(`presión máxima del mapa ${Math.max(...v)} y del cálculo ${r.qmax}`);
    if (!casi(Math.min(...v), r.qmin, 1e-6)) falla('presión mínima');
    // Equilibrio: la resultante del mapa es la carga total y su posición, la excentricidad con signo.
    const w = n => n.map((_, i) => i === 0 || i === n.length - 1 ? 0.5 : 1);
    const wx = w(q.xs), wy = w(q.ys), dA = (q.xs[1] - q.xs[0]) * (q.ys[1] - q.ys[0]);
    let N = 0, Mx = 0, My = 0;
    q.ys.forEach((y, j) => q.xs.forEach((x, i) => { const f = q.valores[j][i] * wx[i] * wy[j] * dA; N += f; Mx += f * x; My += f * y; }));
    if (!casi(N, r.Ptotal, 0.01)) falla(`resultante ${N} y carga total ${r.Ptotal}`);
    const tx = (d.MxD ?? 0) + (d.MxL ?? 0), ty = (d.MyD ?? 0) + (d.MyL ?? 0);
    if (Math.abs(Mx - tx) > 0.02 * Math.max(5, Math.abs(tx)) || Math.abs(My - ty) > 0.02 * Math.max(5, Math.abs(ty))) falla(`momentos ${Mx}, ${My}; se esperan ${tx}, ${ty}`);
  }
  const b = mapaDe(k, 'bulbo');
  if (b) for (const [j, z] of b.ys.entries()) for (const [i, x] of b.xs.entries()) {
    const f = a => Math.sign(a) * esquina(Math.abs(a) / z, d.L / 2 / z);
    const espera = 2 * (f(x + d.B / 2) - f(x - d.B / 2));
    if (!casi(b.valores[j][i], espera, 1e-6)) { falla(`bulbo en x=${x}, z=${z}: ${b.valores[j][i]} y ${espera}`); j; break; }
  }
  const u = mapaDe(k, 'uso');
  if (u) {
    for (const [i, j] of [[0, 0], [u.xs.length - 1, u.ys.length - 1], [3, 5]]) {
      const B = u.xs[i], h = u.ys[j], otro = calcular('verificar', { ...inicial.verificar, ...extra, B: String(B), L: String(B * d.L / d.B), h: String(h), Df: String(Math.max(d.Df ?? h, h)) });
      if (!otro.ok) { if (u.valores[j][i] != null) falla('uso con cálculo no válido'); continue; }
      const cumple = u.valores[j][i] <= 1 + 1e-9, s = otro.resultado;
      const real = s.cumplePresion && s.contactoTotal && s.cortanteX.cumple && s.cortanteY.cumple && s.punzonamiento.cumple && s.aplastamiento.cumple;
      if (real !== cumple && s.flexionX.cumple && s.flexionY.cumple) falla(`uso ${u.valores[j][i]} y veredicto ${real} en B=${B}, h=${h}`);
    }
  }
}
for (const tipo of Object.keys(inicial)) {
  const k = calcular(tipo, inicial[tipo]);
  const mapas = zapata.mapasZapata(tipo, k);
  if (!mapas.length) falla(tipo + ': sin mapas');
  const t0 = Date.now();
  for (const m of mapas) revisar(tipo + ' ' + m.id, mapaIsovalores(m));
  console.log(`${tipo}: ${mapas.map(m => m.id).join(', ')} · ${Date.now() - t0} ms`);
}
const { BASE, entradaPilote } = require(path.join(raiz, 'frava-zapata/src/ui/datosPilote'));
const { calcularPilote, defecto } = require(path.join(raiz, 'frava-zapata/src/calc/pilote'));
const dp = entradaPilote({ ...defecto, ...BASE }), sp = calcularPilote(dp), entradaDe = c => c.entrada ?? dp;
const [mp] = zapata.mapasZapata('pilote', { ...sp, entrada: entradaDe(sp) });
if (mp?.id !== 'capacidad') falla('pilote: falta el mapa capacidad');
else {
  revisar('pilote capacidad', mapaIsovalores(mp));
  for (const [i, j] of [[0, 0], [4, 6], [mp.xs.length - 1, mp.ys.length - 1]]) {
    const o = calcularPilote({ ...dp, d: mp.xs[i], L: mp.ys[j] });
    if (o.ok ? !casi(mp.valores[j][i], o.resultado.Qadm) : mp.valores[j][i] != null) falla(`pilote d=${mp.xs[i]}, L=${mp.ys[j]}: ${mp.valores[j][i]} y ${o.resultado?.Qadm}`);
  }
}
console.log(fallas + ' fallas');
process.exit(fallas ? 1 : 0);
