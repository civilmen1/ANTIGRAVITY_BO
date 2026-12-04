/*
 * Geometría de la sección típica del canal y sus salidas:
 *  - svgSeccion(): figura para la pantalla (escala libre, ajustada al cuadro)
 *  - laminaHtml(): lámina A3 horizontal a escala normalizada, con cuadro de datos,
 *    notas, detalle de junta y cajetín (para expo-print -> PDF)
 *  - dxfSeccion(): DXF R12 solo con espacio modelo (sin lámina), en metros
 */
const ESCALAS = [10, 20, 25, 50, 75, 100, 200, 250, 500];
const fmt = (x, d = 2) => Number(x).toFixed(d);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Elementos en metros; origen en el centro del fondo interior del canal.
function geometria(r, extra = {}) {
  const { b, H, y } = r;
  const z = r.entrada.z;
  const e = r.entrada.espesor;
  const k = Math.sqrt(1 + z * z);
  const banqueta = extra.banqueta ?? 0.6;
  const camino = extra.camino ?? 3.0;
  const xi = (yy) => b / 2 + z * yy;             // talud interior
  const xo = (yy) => b / 2 + z * yy + e * k;     // cara exterior del revestimiento
  const interior = [[-xi(H), H], [-b / 2, 0], [b / 2, 0], [xi(H), H]];
  const exterior = [[-xo(H), H], [-xo(-e), -e], [xo(-e), -e], [xo(H), H]];
  const agua = [[-xi(y), y], [xi(y), y]];
  const terrenoIzq = [[-xo(H) - banqueta - 0.8, H], [-xo(H), H]];
  const terrenoDer = [[xo(H), H], [xo(H) + camino, H - camino * 0.02], [xo(H) + camino + 0.8, H - camino * 0.02]];
  return { b, H, y, z, e, k, xi, xo, interior, exterior, agua, terrenoIzq, terrenoDer, banqueta, camino };
}

/* Dibuja la sección en un sistema de papel (mm) dado por P(x,y) y alturas de texto th. */
function dibujo(r, P, th, opts = {}) {
  const g = geometria(r, opts);
  const out = [];
  const pl = (pts, attrs) => out.push(`<polyline points="${pts.map((p) => P(...p).map((v) => fmt(v, 2)).join(',')).join(' ')}" ${attrs}/>`);
  const ln = (a, b2, attrs) => { const [x1, y1] = P(...a); const [x2, y2] = P(...b2); out.push(`<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" ${attrs}/>`); };
  const tx = (p, s, { h = th, anchor = 'middle', rot = 0, peso = 400, color = '#14130F', dx = 0, dy = 0 } = {}) => {
    let [x, yy] = P(...p);
    x += dx; yy += dy;
    const tr = rot ? ` transform="rotate(${rot} ${fmt(x)} ${fmt(yy)})"` : '';
    out.push(`<text x="${fmt(x)}" y="${fmt(yy)}" font-size="${fmt(h, 2)}" text-anchor="${anchor}" font-weight="${peso}" fill="${color}" font-family="JetBrains Mono, monospace"${tr}>${esc(s)}</text>`);
  };
  const lw = th * 0.09;
  const tinta = `fill="none" stroke="#14130F" stroke-width="${fmt(lw * 2.2)}" stroke-linejoin="round"`;

  // relleno del revestimiento (polígono cerrado entre interior y exterior)
  const anillo = [...g.exterior, ...[...g.interior].reverse()];
  out.push(`<polygon points="${anillo.map((p) => P(...p).map((v) => fmt(v)).join(',')).join(' ')}" fill="#BDB8AA" stroke="none"/>`);
  // agua
  const aguaPoly = [[-g.xi(g.y), g.y], [-g.b / 2, 0], [g.b / 2, 0], [g.xi(g.y), g.y]];
  out.push(`<polygon points="${aguaPoly.map((p) => P(...p).map((v) => fmt(v)).join(',')).join(' ')}" fill="${opts.colorAgua || '#9CC9E8'}" fill-opacity="0.55" stroke="none"/>`);
  pl(g.interior, tinta);
  pl(g.exterior, tinta);
  pl(g.terrenoIzq, `fill="none" stroke="#6B5B3E" stroke-width="${fmt(lw * 1.6)}"`);
  pl(g.terrenoDer, `fill="none" stroke="#6B5B3E" stroke-width="${fmt(lw * 1.6)}"`);
  ln(g.agua[0], g.agua[1], `stroke="#1C6FB0" stroke-width="${fmt(lw * 1.4)}"`);

  // símbolo de nivel de agua (triángulo invertido)
  const [nx, ny] = P(g.xi(g.y) * 0.45, g.y);
  const s = th * 0.9;
  out.push(`<polygon points="${fmt(nx - s / 2)},${fmt(ny - s)} ${fmt(nx + s / 2)},${fmt(ny - s)} ${fmt(nx)},${fmt(ny)}" fill="none" stroke="#1C6FB0" stroke-width="${fmt(lw * 1.4)}"/>`);
  tx([g.xi(g.y) * 0.45, g.y], `N.A.`, { h: th * 0.8, anchor: "start", color: "#1C6FB0", dx: s * 0.9, dy: -s * 0.2 });

  if (opts.cotas !== false) {
    const dcol = '#C4320A';
    const dim = `stroke="${dcol}" stroke-width="${fmt(lw)}"`;
    const cota = (a, b2, off, texto, vertical = false, lado = null) => {
      // a, b2 en metros; off en metros (desplazamiento perpendicular)
      const A = vertical ? [a[0] + off, a[1]] : [a[0], a[1] + off];
      const B = vertical ? [b2[0] + off, b2[1]] : [b2[0], b2[1] + off];
      ln(a, A, dim); ln(b2, B, dim); ln(A, B, dim);
      for (const p of [A, B]) {
        const [cx, cy] = P(...p);
        const t = th * 0.35;
        out.push(`<line x1="${fmt(cx - t)}" y1="${fmt(cy + t)}" x2="${fmt(cx + t)}" y2="${fmt(cy - t)}" stroke="${dcol}" stroke-width="${fmt(lw * 2)}"/>`);
      }
      const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      if (lado === 'der') tx(m, texto, { anchor: 'start', color: dcol, h: th * 0.85, dx: th * 0.7, dy: th * 0.3 });
      else if (lado === 'abajo') tx(m, texto, { color: dcol, h: th * 0.85, dy: th * 1.25 });
      else if (vertical) tx(m, texto, { rot: -90, color: dcol, h: th * 0.85, dx: -th * 0.45 });
      else tx(m, texto, { color: dcol, h: th * 0.85, dy: -th * 0.45 });
    };
    const u = opts.metrosPorMm || 0.02; // metros de modelo por mm de papel (para offsets)
    cota([-g.b / 2, -g.e], [g.b / 2, -g.e], -6 * u, `b = ${fmt(g.b)}`, false, 'abajo');
    cota([-g.xi(g.H), g.H], [g.xi(g.H), g.H], 6 * u, `T = ${fmt(g.b + 2 * g.z * g.H)}`);
    cota([-g.xo(g.H) - g.banqueta - 0.8, 0], [-g.xo(g.H) - g.banqueta - 0.8, g.H], -6 * u, `H = ${fmt(g.H)}`, true);
    cota([g.xo(g.H) + g.camino + 0.8, 0], [g.xo(g.H) + g.camino + 0.8, g.y], 8 * u, `y = ${fmt(g.y)}`, true, 'der');
    cota([g.xo(g.H) + g.camino + 0.8, g.y], [g.xo(g.H) + g.camino + 0.8, g.H], 8 * u, `BL = ${fmt(g.H - g.y)}`, true, 'der');
    // talud
    const tm = [-(g.xi(g.H * 0.55)) - 6 * u, g.H * 0.55];
    tx(tm, g.z > 0 ? `1 : ${fmt(g.z, 2)}` : 'vertical', { anchor: 'end', h: th * 0.85 });
    // espesor
    if (!opts.compacto) tx([0, -g.e - 16 * u], `revestimiento e = ${fmt(g.e * 100, 1)} cm`, { h: th * 0.8 });
    if (!opts.compacto) tx([g.xo(g.H) + g.camino / 2, g.H + 2.5 * u], `camino de servicio ${fmt(g.camino, 1)} m · 2%`, { h: th * 0.75 });
    if (!opts.compacto) tx([-g.xo(g.H) - g.banqueta / 2, g.H + 2.5 * u], `banqueta`, { h: th * 0.75 });
  }
  return { svg: out.join('\n'), g };
}

function extension(r, opts = {}) {
  const g = geometria(r, opts);
  const xmin = -g.xo(g.H) - g.banqueta - 0.8;
  const xmax = g.xo(g.H) + g.camino + 0.8;
  return { xmin, xmax, ymin: -g.e, ymax: g.H, w: xmax - xmin, h: g.H + g.e };
}

/* Figura para pantalla: viewBox en "mm" ficticios, escala libre. */
function svgSeccion(r, { ancho = 360, alto = 210, colorAgua } = {}) {
  const geo = { camino: 1.2, banqueta: 0.4 };
  const ex = extension(r, geo);
  const mi = 34, md = 78, ms = 26, mb = 34;   // márgenes: izq, der (rótulos y/BL), sup, inf
  const k = Math.min((ancho - mi - md) / ex.w, (alto - ms - mb) / ex.h);
  const holgura = (alto - ms - mb - ex.h * k) / 2;
  const P = (x, y) => [mi + (x - ex.xmin) * k, alto - mb - holgura - (y - ex.ymin) * k];
  const { svg } = dibujo(r, P, 10, { ...geo, metrosPorMm: 1 / k, colorAgua, compacto: true });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="100%" height="100%">${svg}</svg>`;
}

function escalaNormalizada(r, anchoMm, altoMm) {
  const ex = extension(r);
  return ESCALAS.find((s) => (ex.w * 1000) / s <= anchoMm && ((ex.h * 1000) / s) <= altoMm) || ESCALAS[ESCALAS.length - 1];
}

/* Lámina A3 horizontal (420 x 297 mm). Devuelve HTML listo para expo-print. */
function laminaHtml(r, meta = {}) {
  const W = 420, Hh = 297, m = 10;
  const zona = { x: m + 8, y: m + 30, w: 262, h: 150 };
  const s = escalaNormalizada(r, zona.w - 30, zona.h - 45);
  const ex = extension(r);
  const k = 1000 / s;                     // mm de papel por metro
  const ox = zona.x + (zona.w - ex.w * k) / 2 - ex.xmin * k;
  const oy = zona.y + zona.h / 2 + (ex.ymin + ex.h / 2) * k;
  const P = (x, y) => [ox + x * k, oy - y * k];
  const { svg: figura } = dibujo(r, P, 3.0, { metrosPorMm: 1 / k });

  const filas = [
    ['Caudal de diseño Q', `${fmt(r.entrada.Q, 3)} m³/s`],
    ['Pendiente S', `${fmt(r.entrada.S * 1000, 2)} ‰`],
    ['Rugosidad n (Manning)', fmt(r.entrada.n, 3)],
    ['Talud z (H:V)', fmt(r.entrada.z, 2)],
    ['Ancho de fondo b', `${fmt(r.b)} m`],
    ['Tirante normal y', `${fmt(r.y, 3)} m`],
    ['Tirante crítico yc', `${fmt(r.yc, 3)} m`],
    ['Bordo libre BL', `${fmt(r.BL)} m`],
    ['Altura total H', `${fmt(r.H)} m`],
    ['Velocidad V', `${fmt(r.V)} m/s`],
    ['Froude Fr', fmt(r.Fr, 2)],
    ['Régimen', r.regimen],
  ];
  const tabla = filas.map(([a, v], i) => {
    const yy = m + 26 + i * 6.2;
    return `<text x="${W - m - 118}" y="${yy}" font-size="2.6">${esc(a)}</text><text x="${W - m - 6}" y="${yy}" font-size="2.6" text-anchor="end" font-weight="700">${esc(v)}</text><line x1="${W - m - 120}" y1="${yy + 1.8}" x2="${W - m - 4}" y2="${yy + 1.8}" stroke="#14130F" stroke-width="0.12"/>`;
  }).join('');

  const notas = [
    'Cotas y niveles en metros, salvo indicación.',
    `Revestimiento: ${r.revestimiento.nombre.toLowerCase()}, espesor ${fmt(r.entrada.espesor * 100, 1)} cm.`,
    'Juntas de contracción cada 3.00 m con sello elastomérico (ver detalle).',
    'Subrasante compactada al 95 % del Proctor modificado.',
    'Ajustar a topografía y estudio de suelos del tramo.',
    'Plano tipo referencial: requiere revisión y firma de ingeniero civil habilitado.',
  ].map((t, i) => `<text x="${m + 6}" y="${Hh - m - 40 + i * 5.2}" font-size="2.5">${i + 1}. ${esc(t)}</text>`).join('');

  // detalle de junta (sin escala)
  const jx = W - m - 118, jy = m + 118;
  const junta = `
    <text x="${jx}" y="${jy - 6}" font-size="3" font-weight="700">DETALLE DE JUNTA</text>
    <text x="${jx + 62}" y="${jy - 6}" font-size="2.3">S/E</text>
    <rect x="${jx}" y="${jy}" width="50" height="12" fill="#BDB8AA" stroke="#14130F" stroke-width="0.35"/>
    <rect x="${jx + 52}" y="${jy}" width="50" height="12" fill="#BDB8AA" stroke="#14130F" stroke-width="0.35"/>
    <rect x="${jx + 50}" y="${jy}" width="2" height="4" fill="#14130F"/>
    <line x1="${jx + 51}" y1="${jy + 4}" x2="${jx + 51}" y2="${jy + 12}" stroke="#14130F" stroke-width="0.2" stroke-dasharray="0.8 0.6"/>
    <line x1="${jx + 51}" y1="${jy + 2}" x2="${jx + 70}" y2="${jy - 2}" stroke="#C4320A" stroke-width="0.2"/>
    <text x="${jx + 71}" y="${jy - 1.5}" font-size="2.3" fill="#C4320A">sello elastomérico 1 cm</text>
    <text x="${jx}" y="${jy + 17}" font-size="2.3">losa e = ${fmt(r.entrada.espesor * 100, 1)} cm · junta c/3.00 m</text>`;

  const fecha = meta.fecha || new Date().toLocaleDateString('es-BO');
  const cx = W - m - 180, cy = Hh - m - 34;
  const cajetin = `
    <rect x="${cx}" y="${cy}" width="180" height="34" fill="#fff" stroke="#14130F" stroke-width="0.5"/>
    <rect x="${cx}" y="${cy}" width="38" height="34" fill="#14130F"/>
    <text x="${cx + 19}" y="${cy + 16}" font-size="8" fill="#F4F1E8" text-anchor="middle" font-weight="900" font-family="Archivo Black, sans-serif">FRAVA</text>
    <text x="${cx + 19}" y="${cy + 23}" font-size="2.3" fill="#F4F1E8" text-anchor="middle">app 01 de 10</text>
    <line x1="${cx + 38}" y1="${cy + 17}" x2="${cx + 180}" y2="${cy + 17}" stroke="#14130F" stroke-width="0.3"/>
    <line x1="${cx + 100}" y1="${cy + 17}" x2="${cx + 100}" y2="${cy + 34}" stroke="#14130F" stroke-width="0.3"/>
    <line x1="${cx + 140}" y1="${cy + 17}" x2="${cx + 140}" y2="${cy + 34}" stroke="#14130F" stroke-width="0.3"/>
    <text x="${cx + 41}" y="${cy + 6}" font-size="2.2">PROYECTO</text>
    <text x="${cx + 41}" y="${cy + 11.5}" font-size="3.4" font-weight="700">${esc((meta.proyecto || 'CANAL DE RIEGO').toUpperCase().slice(0, 60))}</text>
    <text x="${cx + 41}" y="${cy + 15.5}" font-size="2.4">SECCIÓN TÍPICA DE CANAL ${esc(r.revestimiento.nombre.toUpperCase())}</text>
    <text x="${cx + 41}" y="${cy + 21.5}" font-size="2.2">ELABORADO</text>
    <text x="${cx + 41}" y="${cy + 28}" font-size="2.8">${esc((meta.usuario || '').slice(0, 34))}</text>
    <text x="${cx + 103}" y="${cy + 21.5}" font-size="2.2">ESCALA</text>
    <text x="${cx + 103}" y="${cy + 29}" font-size="4.2" font-weight="700">1:${s}</text>
    <text x="${cx + 143}" y="${cy + 21.5}" font-size="2.2">LÁMINA · FECHA</text>
    <text x="${cx + 143}" y="${cy + 26.5}" font-size="3.6" font-weight="700">CR-01</text>
    <text x="${cx + 143}" y="${cy + 31.5}" font-size="2.4">${esc(fecha)}</text>`;

  // escala gráfica: 1 m
  const sbx = zona.x + 6, sby = Math.min(oy - ex.ymin * k + 30, zona.y + zona.h + 20);
  const escalaGrafica = [0, 1, 2, 3, 4].map((i) => `<rect x="${sbx + i * k * 0.25}" y="${sby}" width="${k * 0.25}" height="1.6" fill="${i % 2 ? '#fff' : '#14130F'}" stroke="#14130F" stroke-width="0.2"/>`).slice(0, 4).join('')
    + `<text x="${sbx}" y="${sby + 5}" font-size="2.2">0</text><text x="${sbx + k}" y="${sby + 5}" font-size="2.2" text-anchor="middle">1 m</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${Hh}mm" viewBox="0 0 ${W} ${Hh}" font-family="JetBrains Mono, monospace">
    <rect x="${m}" y="${m}" width="${W - 2 * m}" height="${Hh - 2 * m}" fill="none" stroke="#14130F" stroke-width="0.7"/>
    <text x="${zona.x}" y="${m + 12}" font-size="6" font-weight="900" font-family="Archivo Black, sans-serif">SECCIÓN TÍPICA</text>
    <text x="${zona.x}" y="${m + 18}" font-size="2.8">Canal trapezoidal · flujo uniforme · Manning · Esc. 1:${s}</text>
    <text x="${W - m - 118}" y="${m + 16}" font-size="3" font-weight="700">CUADRO DE DATOS HIDRÁULICOS</text>
    ${tabla}
    ${figura}
    ${escalaGrafica}
    ${junta}
    <text x="${m + 6}" y="${Hh - m - 46}" font-size="3" font-weight="700">NOTAS</text>
    ${notas}
    ${cajetin}
  </svg>`;
  return {
    escala: s,
    html: `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A3 landscape;margin:0}html,body{margin:0;padding:0}svg{display:block}</style></head><body>${svg}</body></html>`,
  };
}

/* DXF R12 (AC1009), solo espacio modelo, unidades: metros. */
function dxfSeccion(r) {
  const g = geometria(r);
  const capas = { 'C-CANL-REVS': 7, 'C-CANL-AGUA': 5, 'C-TOPO-EXST': 3, 'C-ANNO-TEXT': 2 };
  const L = [];
  const p = (...kv) => { for (let i = 0; i < kv.length; i += 2) L.push(String(kv[i]), String(kv[i + 1])); };
  p(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 0, 'ENDSEC');
  p(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, Object.keys(capas).length);
  for (const [n, c] of Object.entries(capas)) p(0, 'LAYER', 2, n, 70, 0, 62, c, 6, 'CONTINUOUS');
  p(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  const linea = (pts, capa) => {
    for (let i = 0; i < pts.length - 1; i++) {
      p(0, 'LINE', 8, capa, 10, fmt(pts[i][0], 4), 20, fmt(pts[i][1], 4), 30, 0, 11, fmt(pts[i + 1][0], 4), 21, fmt(pts[i + 1][1], 4), 31, 0);
    }
  };
  const texto = (x, y, h, s, capa = 'C-ANNO-TEXT') => p(0, 'TEXT', 8, capa, 10, fmt(x, 4), 20, fmt(y, 4), 30, 0, 40, fmt(h, 3), 1, s);
  linea(g.interior, 'C-CANL-REVS');
  linea(g.exterior, 'C-CANL-REVS');
  linea([g.interior[0], g.exterior[0]], 'C-CANL-REVS');
  linea([g.interior[3], g.exterior[3]], 'C-CANL-REVS');
  linea(g.agua, 'C-CANL-AGUA');
  linea(g.terrenoIzq, 'C-TOPO-EXST');
  linea(g.terrenoDer, 'C-TOPO-EXST');
  const h = Math.max(0.05, r.H / 12);
  texto(-g.b / 2, -g.e - 2 * h, h, `b=${fmt(g.b)} m  y=${fmt(g.y, 3)} m  BL=${fmt(g.H - g.y)} m  H=${fmt(g.H)} m  z=${fmt(g.z)}`);
  texto(-g.b / 2, -g.e - 3.6 * h, h, `Q=${fmt(r.entrada.Q, 3)} m3/s  S=${fmt(r.entrada.S, 5)}  n=${fmt(r.entrada.n, 3)}  V=${fmt(r.V)} m/s  Fr=${fmt(r.Fr)}`);
  texto(-g.b / 2, -g.e - 5.2 * h, h * 0.8, 'FRAVA Canal - seccion tipica referencial (unidades: m)');
  p(0, 'ENDSEC', 0, 'EOF');
  return L.join('\r\n') + '\r\n';
}

module.exports = { svgSeccion, laminaHtml, dxfSeccion, escalaNormalizada, geometria, ESCALAS };
