/* Perfil longitudinal SVG y memoria A4 para expo-print. */
const { vista3dRemanso, figuraIsometrica } = require('./vista3d');
const { NOMBRES_SECCION } = require('./seccion');

// Formato y paleta de seccion.js, cuyos auxiliares son privados.
const TINTA = '#0E1B26';
const AGUA = '#0B6AA8';
const AGUA_CLARA = '#D8EAF6';
const OBRA = '#A8571B';
const PAPEL = '#F6F8F7';
const GRIS = '#4F5D68';
const {
  esc, num, fila, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, seccionValidacion, cuadroFirmas, pie,
} = require('./controlDocumento');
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
  const P = (x, z) => `${num(margen + (x - xMin) * kH, 2)},${num(42 + (cotaMax - z) * kV, 2)}`;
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
  ${cota}<text x="${mitad}" y="${cotaY - 5}" text-anchor="middle">L = ${num(L)} m</text>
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
  const codigo = meta.codigo || codigoDocumento('REM', e);

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
  ${CSS_BASE}
  .tramos th,.tramos td{text-align:right;font-family:'Courier New',monospace;font-size:9pt}
  figure{margin:6px 0;height:230px;border:1px solid #C5D1CF}
  </style></head><body>
  ${cabecera({ titulo: 'Memoria de cálculo',
    subtitulo: 'Curva de remanso · flujo gradualmente variado', codigo, meta })}
  <h2>1. Datos de diseño</h2>
  <table>
  ${fila('Sección', NOMBRES_SECCION[e.seccion])}
  ${dimensiones.map(([k, nombre, unidad]) => fila(nombre, num(e.dims[k]), unidad)).join('')}
  ${fila('Caudal Q', num(e.Q), 'm³/s')}
  ${fila('Rugosidad n de Manning', num(e.n, 5))}
  ${fila('Pendiente S₀', num(e.S0, 6), 'm/m')}
  ${fila('Tirante inicial y₁', num(e.y1), 'm')}
  ${directo ? fila('Tirante final y₂', num(e.y2), 'm') : fila('Paso Δx', num(e.dx), 'm')}
  ${fila('Tramos solicitados', e.tramos)}
  </table>
  <h2>2. Método y ecuaciones</h2>
  <p>${metodo}. Δx es positivo aguas abajo y negativo aguas arriba.</p>
  <p class="eq">V = Q/A · R = A/P<br>E = y + V²/(2g) · Sf = (V·n)²/R<sup>4/3</sup><br>${ecuacion}${directo ? ' · S̄f = (Sf₁ + Sf₂)/2' : ''}</p>
  <p>Referencias de cálculo. Máximo Villón Béjar, <i>Hidráulica de canales</i>. Ven Te Chow, <i>Open-Channel Hydraulics</i> (1959), cap. 10.</p>
  <h2>3. Resultados</h2>
  <h3>Perfil calculado</h3>
  <p>${curva(r)} · yn = ${Number.isFinite(yn) ? `${num(yn)} m` : '—'} · yc = ${num(yc)} m · L = ${num(L)} m</p>
  <figure>${svgPerfil(r)}</figure>
  ${figuraIsometrica(vista3dRemanso(r))}
  <h3>Tabla de tramos</h3>
  <table class="tramos"><thead><tr><th scope="col">Tramo</th>${COLUMNAS.map(([k, u]) => `<th scope="col">${k}<br>(${u})</th>`).join('')}</tr></thead>
  <tbody>${filas.map((f, i) => `<tr><th scope="row">${i}</th>${COLUMNAS.map(([k]) => `<td>${num(f[k], k === 'Sf' ? 7 : 3)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <h2>4. Verificaciones</h2>
  ${aviso ? `<p><strong>${esc(aviso)}</strong></p>` : '<p>Se completaron los tramos solicitados.</p>'}
  ${tablaTrazabilidad([
    { dato: 'Rugosidad n de Manning', valor: num(e.n, 5), fuente: 'Dato de entrada', estado: 'SELECCIONADO' },
    ...dimensiones.filter(([k]) => k === 'z').map(([k, dato]) => ({
      dato, valor: num(e.dims[k]), fuente: 'Dato de entrada', estado: 'SELECCIONADO',
    })),
  ])}
  ${seccionValidacion('REM')}
  <h2>7. Alcance y limitaciones</h2>
  <p>Flujo gradualmente variado en canal prismático. El cálculo se limita a la misma rama del perfil.</p>
  ${cuadroFirmas(meta)}
  ${pie(codigo, meta)}
  </body></html>`;
}

module.exports = { svgPerfil, memoriaRemansoHtml };
