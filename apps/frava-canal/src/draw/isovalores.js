const { num, divisiones } = require('./numero');
const { AGUA, AGUA_CLARA, OBRA, TINTA, LINEA } = require('./vista3d');
const { esc } = require('./controlDocumento');

function nivelesRedondos(min, max) {
  if (!(max > min)) return [min];
  const base = 10 ** Math.floor(Math.log10((max - min) / 6));
  const paso = base * [1, 2, 2.5, 5, 10].find(k => k * base >= (max - min) / 10);
  const inicio = Math.ceil(min / paso);
  return Array.from({ length: 11 }, (_, i) => +((inicio + i) * paso).toPrecision(14)).filter(v => v >= min && v <= max);
}

// Los extremos compartidos son el mismo objeto, incluso si el corte cae en un vértice.
function unir(segmentos) {
  const vecinos = new Map(), trazos = [];
  for (const par of segmentos) {
    if (par[0] === par[1]) continue;
    for (const p of par) {
      if (!vecinos.has(p)) vecinos.set(p, []);
      vecinos.get(p).push(par);
    }
  }
  const usados = new Set();
  function recorrer(p) {
    const trazo = [p];
    let lado;
    while ((lado = vecinos.get(p).find(l => !usados.has(l)))) {
      usados.add(lado);
      p = lado[0] === p ? lado[1] : lado[0];
      trazo.push(p);
      if (p === trazo[0]) break;
    }
    if (trazo.length > 1) trazos.push(trazo);
  }
  for (const [p, lados] of vecinos)
    if (lados.length === 1) recorrer(p);
  for (const [p, lados] of vecinos)
    for (const l of lados)
      if (!usados.has(l)) recorrer(p);
  return trazos;
}

function reticula({ xs, ys, valores }) {
  const puntos = ys.map((y, j) => xs.map((x, i) => [x, y]));
  const celdas = [], bordes = [];
  const valida = (i, j) => [valores[j]?.[i], valores[j]?.[i + 1], valores[j + 1]?.[i], valores[j + 1]?.[i + 1]].every(
      Number.isFinite);
  for (let j = 0; j < ys.length - 1; j++)
    for (let i = 0; i < xs.length - 1; i++) {
      if (!valida(i, j)) continue;
      const p = [puntos[j][i], puntos[j][i + 1], puntos[j + 1][i + 1], puntos[j + 1][i]];
      const v = [valores[j][i], valores[j][i + 1], valores[j + 1][i + 1], valores[j + 1][i]];
      const k = 2 * (j * xs.length + i);
      const ids = [k, k + 3, k + 2 * xs.length, k + 1];
      const celda = { p, v, ids, min: Math.min(...v), max: Math.max(...v) };
      celdas.push(celda);
      [valida(i, j - 1), valida(i + 1, j), valida(i, j + 1), valida(i - 1, j)].forEach((hay, a) => {
        if (!hay) bordes.push([celda, a]);
      });
    }
  return { celdas, bordes };
}

function cortar({ celdas, bordes }, nivel, rellenar) {
  const cache = new Map(), segmentos = [];
  function corte({ p, v, ids }, a) {
    const b = (a + 1) % 4;
    if (v[a] === nivel) return p[a];
    if (v[b] === nivel) return p[b];
    if (!cache.has(ids[a])) {
      const t = (nivel - v[a]) / (v[b] - v[a]);
      cache.set(ids[a], p[a].map((x, i) => x + (p[b][i] - x) * t));
    }
    return cache.get(ids[a]);
  }
  for (const c of celdas) {
    if (nivel <= c.min || nivel > c.max) continue;
    const cruces = [];
    for (let a = 0; a < 4; a++) {
      if ((c.v[a] >= nivel) !== (c.v[(a + 1) % 4] >= nivel)) cruces.push(corte(c, a));
    }
    if (cruces.length === 4) {
      const alto = c.v.reduce((s, x) => s + x, 0) / 4 >= nivel;
      if (alto !== (c.v[0] >= nivel)) cruces.push(cruces.shift());
      segmentos.push(cruces.splice(2));
    }
    segmentos.push(cruces);
  }
  const trazos = unir(segmentos);
  if (!rellenar) return { nivel, trazos };
  // Cerrar contra el borde del dominio válido permite rellenar también islas y huecos.
  for (const [c, a] of bordes) {
    const b = (a + 1) % 4;
    if (c.v[a] >= nivel || c.v[b] >= nivel)
      segmentos.push([
        c.v[a] >= nivel ? c.p[a] : corte(c, a),
        c.v[b] >= nivel ? c.p[b] : corte(c, a),
      ]);
  }
  return { nivel, trazos, region: unir(segmentos) };
}

function isolineas(mapa) {
  const red = reticula(mapa);
  return mapa.niveles.map(n => cortar(red, n, false));
}

function valorEn({ xs, ys, valores }, { x, y }) {
  const i = xs.findIndex(t => t >= x), j = ys.findIndex(t => t >= y);
  if (i < 0 || j < 0 || x < xs[0] || y < ys[0]) return null;
  const mezcla = (a, b, t) => Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * t : null;
  const fila = k =>
      xs[i] === x ? valores[k][i] : mezcla(valores[k][i - 1], valores[k][i], (x - xs[i - 1]) / (xs[i] - xs[i - 1]));
  return ys[j] === y ? fila(j) : mezcla(fila(j - 1), fila(j), (y - ys[j - 1]) / (ys[j] - ys[j - 1]));
}

function rampa(a, b, t) {
  return '#' +
      a.slice(1)
          .match(/../g)
          .map((c, i) => {
            const x = parseInt(c, 16), y = parseInt(b.slice(1 + 2 * i, 3 + 2 * i), 16);
            return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
          })
          .join('');
}

function mapaIsovalores(m) {
  const { xs, ys, valores, ejeX, ejeY, limite, punto } = m;
  const red = reticula(m);
  const extremos = [];
  valores.forEach((fila, j) => fila.forEach((v, i) => {
    if (!Number.isFinite(v)) return;
    if (!extremos[0] || v < extremos[0].v) extremos[0] = { v, x: xs[i], y: ys[j] };
    if (!extremos[1] || v > extremos[1].v) extremos[1] = { v, x: xs[i], y: ys[j] };
  }));
  const inicio = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 300" font-family="sans-serif">';
  const txt = (x, y, t, ancla = 'middle', color = TINTA, extra = '') =>
      `<text x="${x}" y="${y}" font-size="10" text-anchor="${ancla}" fill="${color}" ${extra}>${esc(t)}</text>`;
  if (!extremos.length) return inicio + txt(180, 150, 'Sin valores válidos') + '</svg>';
  const [{ v: min }, { v: max }] = extremos;
  const fijo = v => num(v, m.decimales);
  const mixto = min < 0 && max > 0;
  // No crear bandas indistinguibles a la precisión solicitada.
  const etiquetas = new Set([fijo(min), fijo(max)]);
  const candidatos = (m.niveles ?? nivelesRedondos(min, max))
                         .filter(n => {
                           if (etiquetas.has(fijo(n))) return false;
                           etiquetas.add(fijo(n));
                           return true;
                         })
                         .filter(n => !limite || fijo(n) !== fijo(limite.valor));
  const niveles = [...new Set([...candidatos, limite?.valor, ...(mixto ? [0] : [])])]
                      .filter(n => n > min && n < max)
                      .sort((a, b) => a - b);
  const dx = xs.at(-1) - xs[0], dy = ys.at(-1) - ys[0];
  const k = Math.min(226 / dx, 212 / dy);
  const w = m.igual ? dx * k : 226, h = m.igual ? dy * k : 212;
  const izq = 164 - w / 2, arriba = 130 - h / 2;
  const X = x => izq + w * (x - xs[0]) / dx;
  const Y = y => arriba + h * (m.ejeYAbajo ? y - ys[0] : ys.at(-1) - y) / dy;
  const proyectar = ([x, y]) => [+X(x).toFixed(2), +Y(y).toFixed(2)];
  const ruta = (trazos, cerrar = false) =>
      trazos.map(t => 'M' + t.map(proyectar).join('L') + (cerrar ? 'Z' : '')).join('');
  const bandas = [], lineas = [], textos = [], marcas = [], cajas = [];
  const curva = (d, color, ancho) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
  const borde = cortar(red, min, true).region;
  const pasos = [min, ...niveles, max], alto = 212 / (pasos.length - 1);
  const curvas = [];
  for (let i = 0; i < pasos.length - 1; i++) {
    const n = pasos[i], y = 236 - (i + 1) * alto;
    const color = mixto ? rampa(LINEA, n < 0 ? OBRA : AGUA, n / (n < 0 ? min : max)) :
                          rampa(AGUA_CLARA, AGUA, i / Math.max(1, niveles.length));
    const corte = i ? cortar(red, n, true) : { region: borde };
    bandas.push(
        `<path d="${ruta(corte.region, true)}" fill="${color}" fill-rule="evenodd"/>`,
        `<rect x="292" y="${y}" width="12" height="${alto + .1}" fill="${color}"/>`);
    if (i) {
      const especial = n === limite?.valor;
      lineas.push(curva(ruta(corte.trazos), especial ? OBRA : TINTA, especial ? 2 : .55));
      curvas.push({...corte, especial });
    }
    textos.push(txt(309, y + alto + 3, fijo(n), 'start', n === limite?.valor ? OBRA : TINTA));
  }
  if (min !== max) textos.push(txt(309, 27, fijo(max), 'start'));
  textos.push(txt(321, 14, [m.magnitud, m.unidad].filter(Boolean).join(' · ')));
  lineas.push(curva(ruta(borde, true), TINTA, .8));
  if (m.contorno) lineas.push(curva(ruta(m.contorno), TINTA, 1.6));
  const valor = punto && valorEn(m, punto);
  const destacados = min === max ? [] : extremos.map((p, i) => [p, (i ? 'Máx ' : 'Mín ') + fijo(p.v), TINTA]);
  if (Number.isFinite(valor)) destacados.unshift([punto, punto.texto + ' ' + fijo(valor), OBRA]);
  for (const [{ x, y }] of destacados) cajas.push({ x: X(x), y: Y(y), radio: 5, marca: true });
  function rotular(x, y, t, color = TINTA) {
    const radio = t.length * 3.05 + 2;
    if (x - radio < 47 || x + radio > 284 || y < 27 || y > 233 ||
        cajas.some(c => Math.abs(x - c.x) < radio + c.radio && Math.abs(y - c.y) < (c.marca ? 11 : 14)))
      return false;
    cajas.push({ x, y, radio });
    // Un fondo redondeado da el mismo halo en SvgXml y PDF sin depender de paint-order.
    textos.push(
        `<rect x="${x - radio}" y="${y - 6}" width="${2 * radio}" height="12" rx="4" fill="white" fill-opacity=".94"/>`,
        txt(x, y + 3.5, t, 'middle', color));
    return true;
  }
  function marcar({ x, y }, t, color) {
    const [u, v] = proyectar([x, y]);
    marcas.push(`<path d="M${u} ${v - 4}l4 4-4 4-4-4Z" fill="${color}" stroke="white" stroke-width="1.2"/>`);
    const r = t.length * 3.05 + 6;
    for (const a of [12, -12, 26, -26, 40, -40]) {
      if (rotular(Math.min(284 - r, Math.max(47 + r, u)), v + a, t, color)) return;
    }
  }
  for (const datos of destacados) marcar(...datos);
  if (min === max) rotular(164, 130, fijo(min));

  let limiteRotulado = false;
  for (const { nivel, trazos, especial } of curvas.sort((a, b) => Number(b.especial) - Number(a.especial))) {
    const t = (especial ? limite.texto + ' ' : '') + fijo(nivel);
    for (const trazo of trazos) {
      const pts = trazo.map(proyectar), dist = [0];
      for (let i = 1; i < pts.length; i++)
        dist.push(dist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const largo = dist.at(-1);
      if (largo < t.length * 6 && !especial) continue;
      for (const f of [.5, .3, .7, .15, .85, .4, .6, .05, .95]) {
        const i = dist.findIndex(d => d >= largo * f);
        if (i < 1) continue;
        const p = pts[i - 1].map((x, j) => x + (pts[i][j] - x) * (largo * f - dist[i - 1]) / (dist[i] - dist[i - 1]));
        if (rotular(...p, t, especial ? OBRA : TINTA)) {
          if (especial) limiteRotulado = true;
          break;
        }
      }
    }
  }
  const nombre = e => e.nombre + ' (' + e.unidad + ')';
  textos.push(txt(164, 271, nombre(ejeX)), txt(10, 14, nombre(ejeY), 'start'));
  for (const x of divisiones(xs[0], xs.at(-1), ejeX.decimales)) {
    const u = 164 + Math.max(w, 160) * ((x - xs[0]) / dx - .5);
    lineas.push(curva(`M${X(x)} ${arriba + h}L${u} 241`, LINEA, .8));
    textos.push(txt(u, 253, num(x, ejeX.decimales)));
  }
  for (const y of divisiones(ys[0], ys.at(-1), ejeY.decimales)) {
    const fraccion = (y - ys[0]) / dy;
    const v = 130 + Math.max(h, 75) * (m.ejeYAbajo ? fraccion - .5 : .5 - fraccion);
    lineas.push(curva(`M${izq} ${Y(y)}L46 ${v}`, LINEA, .8));
    textos.push(txt(43, v + 3, num(y, ejeY.decimales), 'end'));
  }
  if (red.celdas.length < (xs.length - 1) * (ys.length - 1)) textos.push(txt(263, 290, 'Blanco · sin valor'));
  if (limite && !limiteRotulado) textos.push(txt(12, 290, limite.texto + ' ' + fijo(limite.valor), 'start', OBRA));
  return inicio + bandas.join('') + lineas.join('') + textos.join('') + marcas.join('') + '</svg>';
}

module.exports = {
  isolineas,
  nivelesRedondos,
  mapaIsovalores
};
