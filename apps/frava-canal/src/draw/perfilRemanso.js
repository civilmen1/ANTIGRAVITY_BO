/* Perfil longitudinal SVG y memoria A4 para expo-print. */
const { NOMBRES_SECCION } = require('./seccion');

// Formato y paleta de seccion.js, cuyos auxiliares son privados.
const TINTA = '#0E1B26';
const AGUA = '#0B6AA8';
const AGUA_CLARA = '#D8EAF6';
const OBRA = '#A8571B';
const PAPEL = '#F6F8F7';
const LINEA = '#C5D1CF';
const GRIS = '#4F5D68';
const fmt = (x, d = 3) => Number(x).toFixed(d);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const curva = ({ perfil }) => `Curva ${perfil.tipo}${perfil.zona}`;

function svgPerfil(r, { ancho = 520, alto = 230 } = {}) {
  const { filas, entrada: { S0 }, yn, yc, L } = r;
  const xFinal = filas[filas.length - 1].x;
  const xMin = Math.min(0, xFinal);
  const margen = 24;
  const kH = (ancho - 2 * margen) / (L || 1);
  const fondo = (x) => -S0 * x;
  const referencias = [['yc', yc, '1 4', GRIS], ['yn', yn, '7 4', TINTA]]
    .filter(([, y]) => Number.isFinite(y));
  let cotaMin = Math.min(fondo(0), fondo(xFinal));
  let cotaMax = Math.max(fondo(0), fondo(xFinal));
  for (const { x, y } of filas) {
    cotaMin = Math.min(cotaMin, fondo(x));
    cotaMax = Math.max(cotaMax, fondo(x) + y);
  }
  for (const [, y] of referencias) {
    cotaMax = Math.max(cotaMax, fondo(0) + y, fondo(xFinal) + y);
  }
  const kV = (alto - 90) / (cotaMax - cotaMin);
  const P = (x, z) => `${fmt(margen + (x - xMin) * kH, 2)},${fmt(42 + (cotaMax - z) * kV, 2)}`;
  const solera = [P(0, fondo(0)), P(xFinal, fondo(xFinal))];
  const agua = filas.map(({ x, y }) => P(x, fondo(x) + y));
  const linea = (puntos, color, trazo = '') => `<polyline points="${puntos.join(' ')}" fill="none" stroke="${color}" stroke-width="1.5"${trazo ? ` stroke-dasharray="${trazo}" stroke-linecap="round"` : ''}/>`;
  const cotaY = alto - 32;
  const mitad = ancho / 2;
  const leyenda = referencias.map(([nombre, , trazo, color], i) => {
    const x = margen + i * 44;
    return `${linea([`${x},${alto - 14}`, `${x + 18},${alto - 14}`], color, trazo)}
    <text x="${x + 22}" y="${alto - 10}">${nombre}</text>`;
  }).join('');
  const cota = L > 0 ? `<path d="M${margen},${cotaY - 4}v8 M${margen},${cotaY}H${ancho - margen} m0,-4v8" fill="none" stroke="${TINTA}"/>` : '';
  const escala = L > 0 ? `Esc. V = ${Number((kV / kH).toPrecision(3))} × H` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="100%" height="100%" role="img" font-family="JetBrains Mono, monospace" font-size="11" fill="${TINTA}">
  <title>${curva(r)}</title>
  <rect width="100%" height="100%" fill="${PAPEL}"/>
  <text x="${margen}" y="22" font-weight="700">${curva(r)}</text>
  <text x="${ancho - margen}" y="22" text-anchor="end">${escala}</text>
  <polygon points="${[...agua, ...solera.slice().reverse()].join(' ')}" fill="${AGUA_CLARA}"/>
  ${referencias.map(([, y, trazo, color]) => linea([P(0, fondo(0) + y), P(xFinal, fondo(xFinal) + y)], color, trazo)).join('')}
  ${linea(solera, OBRA)}
  ${linea(agua, AGUA)}
  ${L === 0 ? `<polyline points="${solera[0]} ${agua[0]}" stroke="${AGUA}" stroke-width="2"/>` : ''}
  ${cota}<text x="${mitad}" y="${cotaY - 5}" text-anchor="middle">L = ${fmt(L)} m</text>
  ${leyenda}
  </svg>`;
}

const COLUMNAS = [
  ['y', 'm'], ['A', 'm²'], ['P', 'm'], ['R', 'm'], ['V', 'm/s'],
  ['E', 'm'], ['Sf', 'm/m'], ['dx', 'm'], ['x', 'm'],
];

function memoriaRemansoHtml(r, meta = {}) {
  const { entrada: e, yn, yc, filas, L, aviso } = r;
  const directo = r.metodo === 'directo';
  const metodo = directo ? 'Método directo por tramos' : 'Método de tramos fijos';
  const ecuacion = directo ? 'Δx = (E₂ − E₁) / (S₀ − S̄f)'
    : 'E₂ + Δx·Sf₂/2 = S₀·Δx + E₁ − Δx·Sf₁/2';
  const dimensiones = [
    ['b', 'Ancho de fondo b', 'm'], ['z', 'Talud z (H:V)', ''], ['D', 'Diámetro D', 'm'],
  ].filter(([k]) => Number.isFinite(e.dims[k]));
  const fila = (nombre, valor, unidad = '') =>
    `<tr><th scope="row">${nombre}</th><td>${valor} ${unidad}</td></tr>`;
  const fecha = meta.fecha || new Date().toLocaleDateString('es-BO');

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
  @page{size:A4;margin:16mm 15mm}
  body{font-family:'Helvetica Neue',Arial,sans-serif;color:${TINTA};font-size:10.5pt;line-height:1.38}
  h1{font-family:'Archivo Black',Arial Black,sans-serif;font-size:20pt;margin:0}
  h2{font-size:11pt;text-transform:uppercase;letter-spacing:.6px;border-bottom:2px solid ${TINTA};margin:16px 0 6px}
  header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:6px solid ${TINTA};padding-bottom:6px}
  .marca{background:${TINTA};color:${PAPEL};padding:6px 10px;font-weight:900}
  .eq{font-family:'Courier New',monospace;background:${PAPEL};padding:6px 8px;border-left:3px solid ${TINTA}}
  table{width:100%;border-collapse:collapse}
  th,td{padding:3px 4px;border-bottom:1px solid ${LINEA};text-align:left}
  tr,figure{break-inside:avoid}
  thead{display:table-header-group}
  .tramos th,.tramos td{text-align:right;font-family:'Courier New',monospace;font-size:9pt}
  figure{margin:6px 0;height:230px;border:1px solid ${LINEA}}
  </style></head><body>
  <header><div><h1>Memoria de cálculo</h1><div>Curva de remanso · flujo gradualmente variado</div></div><div class="marca">FRAVA</div></header>
  <p>${esc(meta.proyecto || 'Canal de riego')} · ${esc(fecha)}${[meta.codigo, meta.usuario, meta.ubicacion].filter(Boolean).map((valor) => ` · ${esc(valor)}`).join('')}</p>
  <h2>Datos de diseño</h2>
  <table>
  ${fila('Sección', NOMBRES_SECCION[e.seccion])}
  ${dimensiones.map(([k, nombre, unidad]) => fila(nombre, fmt(e.dims[k]), unidad)).join('')}
  ${fila('Caudal Q', fmt(e.Q), 'm³/s')}
  ${fila('Rugosidad n de Manning', fmt(e.n, 5))}
  ${fila('Pendiente S₀', fmt(e.S0, 6), 'm/m')}
  ${fila('Tirante inicial y₁', fmt(e.y1), 'm')}
  ${directo ? fila('Tirante final y₂', fmt(e.y2), 'm') : fila('Paso Δx', fmt(e.dx), 'm')}
  ${fila('Tramos solicitados', e.tramos)}
  </table>
  <h2>Método</h2>
  <p>${metodo}. Δx es positivo aguas abajo y negativo aguas arriba.</p>
  <p class="eq">V = Q/A · R = A/P<br>E = y + V²/(2g) · Sf = (V·n)²/R<sup>4/3</sup><br>${ecuacion}${directo ? ' · S̄f = (Sf₁ + Sf₂)/2' : ''}</p>
  <p>Referencias de cálculo. Máximo Villón Béjar, <i>Hidráulica de canales</i>. Ven Te Chow, <i>Open-Channel Hydraulics</i> (1959), cap. 10.</p>
  <h2>Perfil calculado</h2>
  <p>${curva(r)} · yn = ${Number.isFinite(yn) ? `${fmt(yn)} m` : '—'} · yc = ${fmt(yc)} m · L = ${fmt(L)} m</p>
  ${aviso ? `<p><strong>${esc(aviso)}</strong></p>` : ''}
  <figure>${svgPerfil(r)}</figure>
  <h2>Tabla de tramos</h2>
  <table class="tramos"><thead><tr><th scope="col">Tramo</th>${COLUMNAS.map(([k, u]) => `<th scope="col">${k}<br>(${u})</th>`).join('')}</tr></thead>
  <tbody>${filas.map((f, i) => `<tr><th scope="row">${i}</th>${COLUMNAS.map(([k]) => `<td>${fmt(f[k], k === 'Sf' ? 7 : 3)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  </body></html>`;
}

module.exports = { svgPerfil, memoriaRemansoHtml };
