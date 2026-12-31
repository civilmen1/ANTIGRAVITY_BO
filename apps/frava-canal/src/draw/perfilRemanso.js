const { documentoCanal } = require('./disenoCanal');
const { desarrolloRemanso } = require('./desarrolloFlujo');
/* Perfil longitudinal SVG y memoria A4 para expo-print. */
const { NOMBRES_SECCION } = require('./seccion');

// Formato y paleta de seccion.js, cuyos auxiliares son privados.
const TINTA = '#0E1B26';
const AGUA = '#0B6AA8';
const AGUA_CLARA = '#D8EAF6';
const OBRA = '#A8571B';
const PAPEL = '#F6F8F7';
const GRIS = '#4F5D68';
const { num, fila, codigoDocumento, tablaTrazabilidad, seccionValidacion } = require('./controlDocumento');
const curva = ({ perfil }) => `Curva ${perfil.tipo}${perfil.zona}`;

function svgPerfil(r, { ancho = 520, alto = 230 } = {}) {
  const { filas, entrada: { S0 }, yn, yc, L } = r;
  const xFinal = filas[filas.length - 1].x;
  const xMin = Math.min(0, xFinal);
  const margen = 64;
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
  const P = (x, z) => `${(margen + (x - xMin) * kH).toFixed(2)},${(42 + (cotaMax - z) * kV).toFixed(2)}`;
  const solera = [P(0, fondo(0)), P(xFinal, fondo(xFinal))];
  const agua = filas.map(({ x, y }) => P(x, fondo(x) + y));
  const linea = (puntos, color, trazo = '') => `<polyline points="${puntos.join(' ')}" fill="none" stroke="${color}" stroke-width="1.5"${trazo ? ` stroke-dasharray="${trazo}" stroke-linecap="round"` : ''}/>`;
  const cotaY = alto - 32;
  const mitad = ancho / 2;
  const leyenda = referencias.map(([nombre, , trazo, color], i) => {
    const x = margen + i * 110;
    return `${linea([`${x},${alto - 14}`, `${x + 18},${alto - 14}`], color, trazo)}
    <text x="${x + 22}" y="${alto - 10}">${nombre} = ${num(referencias[i][1])} m</text>`;
  }).join('');
  const cota = L > 0 ? `<path d="M${margen},${cotaY - 4}v8 M${margen},${cotaY}H${ancho - margen} m0,-4v8" fill="none" stroke="${TINTA}"/>` : '';
  const escala = L > 0 ? `Esc. V = ${num(kV / kH, 2)} × H` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="100%" height="100%" role="img" font-family="JetBrains Mono, monospace" font-size="11" fill="${TINTA}">
  <title>${curva(r)}</title>
  <rect width="100%" height="100%" fill="${PAPEL}"/>
  <text x="${margen}" y="22" font-weight="700">${curva(r)}</text>
  <text x="${ancho - margen}" y="22" text-anchor="end">${escala}</text>
  <text x="8" y="22">Cota (m)</text>
  <text x="${ancho / 2}" y="22" text-anchor="middle">Máx. y = ${num(Math.max(...filas.map(f => f.y)))} m</text>
  <text x="${ancho - 8}" y="${alto - 10}" text-anchor="end">Distancia (m)</text>
  ${[0, .5, 1].map(t => `<text x="${margen - 6}" y="${46 + (alto - 90) * t}" text-anchor="end">${num(cotaMax - (cotaMax - cotaMin) * t, 2)}</text>`).join('')}
  <text x="${margen}" y="${cotaY - 5}">${num(xMin, 2)}</text>
  <text x="${ancho - margen}" y="${cotaY - 5}" text-anchor="end">${num(xMin + L, 2)}</text>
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
  ['E', 'm'], ['Sf', '‰'], ['dx', 'm'], ['x', 'm'],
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

  return documentoCanal('remanso', { ...r, ok: true }, { titulo: 'Memoria de cálculo',
    subtitulo: 'Curva de remanso · flujo gradualmente variado', codigo, meta,
    css: `.tramos th,.tramos td{text-align:right;font-size:9pt}
  figure{margin:6px 0;height:230px;border:1px solid #C5D1CF}`,
    avisos: aviso ? [aviso] : [],
    resumen: [['Longitud', num(L), 'm'], ['Tirante crítico', num(yc), 'm'], ['Tirante final', num(filas.at(-1)?.y), 'm']],
    adicionales: `${tablaTrazabilidad([
    { dato: 'Rugosidad n de Manning', valor: num(e.n, 'dato'), fuente: 'Dato de entrada', estado: 'SELECCIONADO' },
    ...dimensiones.filter(([k]) => k === 'z').map(([k, dato]) => ({
      dato, valor: num(e.dims[k], 'dato'), fuente: 'Dato de entrada', estado: 'SELECCIONADO',
    })),
  ])}
  ${seccionValidacion('REM')}
  <h2>Alcance y limitaciones</h2>
  <p>Flujo gradualmente variado en canal prismático. El cálculo se limita a la misma rama del perfil.</p>`,
    secciones: `<h2>Datos de entrada</h2>
  <table>
  ${fila('Sección', NOMBRES_SECCION[e.seccion])}
  ${dimensiones.map(([k, nombre, unidad]) => fila(nombre, num(e.dims[k], 'dato'), unidad)).join('')}
  ${fila('Caudal Q', num(e.Q, 'dato'), 'm³/s')}
  ${fila('Rugosidad n de Manning', num(e.n, 'dato'))}
  ${fila('Pendiente S₀', num(e.S0, 'dato'), 'm/m')}
  ${fila('Tirante inicial y₁', num(e.y1, 'dato'), 'm')}
  ${directo ? fila('Tirante final y₂', num(e.y2, 'dato'), 'm') : fila('Paso Δx', num(e.dx, 'dato'), 'm')}
  ${fila('Tramos solicitados', e.tramos)}
  </table>
  <h2>Método y ecuaciones</h2>
  <p>${metodo}. Δx es positivo aguas abajo y negativo aguas arriba.</p>
  <p class="eq">V = Q/A · R = A/P<br>E = y + V²/(2g) · Sf = (V·n)²/R<sup>4/3</sup><br>${ecuacion}${directo ? ' · S̄f = (Sf₁ + Sf₂)/2' : ''}</p>
  <p>Referencias de cálculo. Máximo Villón Béjar, <i>Hidráulica de canales</i>. Ven Te Chow, <i>Open-Channel Hydraulics</i> (1959), cap. 10.</p>
  ${desarrolloRemanso(r)}
  <h2>Resultados</h2>
  <h3>Perfil calculado</h3>
  <p>${curva(r)} · yn = ${Number.isFinite(yn) ? `${num(yn)} m` : '—'} · yc = ${num(yc)} m · L = ${num(L)} m</p>
  <h3>Tabla de tramos</h3>
  <p>Sf expresa la pendiente en milésimas para distinguir valores que se redondean a cero en m/m.</p>
  <table class="tramos"><thead><tr><th scope="col">Tramo</th>${COLUMNAS.map(([k, u]) => `<th scope="col">${k}<br>(${u})</th>`).join('')}</tr></thead>
  <tbody>${filas.map((f, i) => `<tr><th scope="row">${i}</th>${COLUMNAS.map(([k]) => `<td>${k === 'Sf' ? num(1000 * f.Sf, 4) : num(f[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
  }, svgPerfil);
}

module.exports = { svgPerfil, memoriaRemansoHtml };
