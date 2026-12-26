const { desarrolloResalto } = require('./desarrolloFlujo');
/* Esquema longitudinal SVG y memoria A4 para expo-print. */
const { vista3dResalto, figuraIsometrica } = require('./vista3d');
const { NOMBRES_SECCION } = require('./seccion');

const {
  esc, num, fila, documentoHtml, codigoDocumento, tablaTrazabilidad, seccionValidacion,
} = require('./controlDocumento');

function svgResalto(r) {
  if (!r.ok) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 50"><text x="16" y="28">Esquema no disponible</text></svg>`;
  }
  const fondo = 165;
  const cota = (y) => (fondo - 125 * (y / r.E1)).toFixed(3);
  const y1 = cota(r.y1);
  const y2 = cota(r.y2);
  const e1 = cota(r.E1);
  const e2 = cota(r.E2);
  const superficie = `M65,${y1} H132 C218,${y1} 302,${y2} 388,${y2} H455`;
  const vertical = (x, a, b) =>
    `<path d="M${x},${a} V${b} M${x - 4},${a} h8 M${x - 4},${b} h8" fill="none" stroke="currentColor"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 218" width="100%" role="img"
    font-family="Arial, sans-serif" font-size="11" color="#0E1B26" fill="currentColor">
    <title>Esquema longitudinal del resalto hidráulico</title>
    <rect width="100%" height="100%" fill="#F6F8F7"/>
    <path d="${superficie} V${fondo} H65 Z" fill="#D8EAF6"/>
    <path d="${superficie}" fill="none" stroke="#0B6AA8" stroke-width="2"/>
    <path d="M65,${fondo} H455" stroke="#A8571B" stroke-width="2"/>
    <path d="M65,${e1} H132 L388,${e2} H455 M455,${e1} H473 M455,${e2} H473"
      fill="none" stroke="#4F5D68" stroke-dasharray="6 4"/>
    ${vertical(473, e1, e2)}
    <text x="465" y="22" text-anchor="end">Línea de energía · ΔE = ${num(r.dE)} m</text>
    ${vertical(65, y1, fondo)}
    ${vertical(455, y2, fondo)}
    <text x="57" y="${Math.min(152, Number(y1) + 12)}" text-anchor="end">y₁</text>
    <text x="463" y="${Math.min(152, Number(y2) + 12)}">y₂</text>
    <text x="57" y="${fondo + 14}" text-anchor="end">${num(r.y1)} m</text>
    <text x="463" y="${fondo + 14}">${num(r.y2)} m</text>
    <path d="M132,181 v8 m0,-4 H388 m0,-4 v8" fill="none" stroke="currentColor"/>
    <text x="260" y="205" text-anchor="middle">${r.L === null ? 'L no calculada' : `L = ${num(r.L)} m · verificar`}</text>
  </svg>`;
}

const DIMENSIONES = {
  rectangular: [['b', 'Ancho de fondo b', 'm']],
  trapezoidal: [['b', 'Ancho de fondo b', 'm'], ['z', 'Talud z (H:V)', '']],
  triangular: [['z', 'Talud z (H:V)', '']],
  parabolica: [['p', 'Parámetro p', 'm']],
  circular: [['D', 'Diámetro D', 'm']],
};

function memoriaResaltoHtml(r, meta = {}) {
  const lista = (mensajes) => `<ul>${mensajes.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>`;
  const codigo = meta.codigo || codigoDocumento('RES', r.entrada ?? {});
  let adicionales = '';
  let contenido = lista(r.errores ?? []);
  if (r.ok) {
    const { seccion, dims, Q, y1, y2 } = r.entrada;
    const resultados = [
      ['Tirante crítico yc', r.yc, 'm'],
      ['Altura y₂ − y₁', r.altura, 'm'],
      ['Pérdida ΔE', r.dE, 'm'],
      ['Eficiencia E₂/E₁', r.eficiencia],
      ['Longitud L', r.L, r.L === null ? '' : 'm'],
    ];
    const pares = [
      ['Tirante (m)', r.y1, r.y2], ['Velocidad (m/s)', r.V1, r.V2],
      ['Número de Froude', r.Fr1, r.Fr2], ['Energía específica (m)', r.E1, r.E2],
      ['Fuerza específica (m³)', r.M1, r.M2],
    ];
    const items = [];
    if (seccion === 'trapezoidal' || seccion === 'triangular') {
      items.push({ dato: 'Talud z (H:V)', valor: num(dims.z),
        fuente: 'Dato de entrada', estado: 'SELECCIONADO' });
    }
    if (r.fuenteL) {
      items.push({
        dato: 'K de longitud', valor: num(r.L / r.altura, seccion === 'rectangular' ? 1 : 2),
        fuente: r.fuenteL, estado: r.estadoL,
      });
    }
    contenido = `
    <h2>Datos de entrada</h2>
    <table>
      ${fila('Sección', NOMBRES_SECCION[seccion])}
      ${DIMENSIONES[seccion].map(([k, nombre, u]) => fila(nombre, num(dims[k]), u)).join('')}
      ${fila('Caudal Q', num(Q), 'm³/s')}
      ${fila(y1 == null ? 'Tirante dado y₂' : 'Tirante dado y₁', num(y1 ?? y2), 'm')}
    </table>
    <h2>Método y ecuaciones</h2>
    <p class="eq">M = Q²/(g·A) + A·ȳ · M₁ = M₂<br>
    V = Q/A · Fr = V/√(g·A/T) · Fr(yc) = 1<br>
    E = y + V²/(2g) · ΔE = E₁ − E₂ · η = E₂/E₁</p>
    <p>Fuerza específica según Villón Béjar, <i>HCanales 3.0</i>, «Ecuación general del resalto».
    Clasificación según Chow (1959), <i>Open-Channel Hydraulics</i>, cap. 15.</p>
    ${desarrolloResalto(r)}
    <h2>Resultados · ${esc(r.tipo)}</h2>
    <table><thead><tr><th scope="col">Magnitud</th><th scope="col">Aguas arriba</th><th scope="col">Aguas abajo</th></tr></thead>
    <tbody>${pares.map(([nombre, a, b]) =>
      `<tr><th scope="row">${nombre}</th><td>${num(a)}</td><td class="n">${num(b)}</td></tr>`).join('')}</tbody></table>
    <table>${resultados.map(([nombre, valor, u]) => fila(nombre, num(valor), u)).join('')}</table>
    <figure>${svgResalto(r)}</figure>
    ${figuraIsometrica(vista3dResalto(r))}
    ${r.fuenteL ? `<p>${esc(r.estadoL)} · ${esc(r.fuenteL)} · verificar</p>` : ''}`;
    adicionales = `${tablaTrazabilidad(items)}
    ${seccionValidacion('RES')}
    <h2>Alcance y limitaciones</h2>
    <p>Resalto hidráulico en canal prismático. Verificar la longitud con bibliografía específica o ensayo.</p>`;
  }
  return documentoHtml({ titulo: 'Memoria de resalto hidráulico', codigo, meta,
    css: `figure{margin:10px 0 0}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? [['Tirante inicial', num(r.y1), 'm'], ['Tirante conjugado', num(r.y2), 'm'], ['Pérdida', num(r.dE), 'm']] : [],
    controles: r.ok ? [
      ['Froude de entrada', num(r.Fr1), '> 1', r.Fr1 > 1 ? 'Cumple' : 'No cumple'],
      ['Froude de salida', num(r.Fr2), '< 1', r.Fr2 < 1 ? 'Cumple' : 'No cumple'],
      ['Pérdida de energía', num(r.dE) + ' m', '> 0 m', r.dE > 0 ? 'Cumple' : 'No cumple'],
      ['Residuo |M₁ − M₂|/M₁', num(100 * Math.abs(r.M1 - r.M2) / r.M1) + ' %', '< 10⁻⁷ %', Math.abs(r.M1 - r.M2) / r.M1 < 1e-9 ? 'Cumple' : 'No cumple'],
    ] : [],
    adicionales,
    secciones: contenido,
  });
}

module.exports = { svgResalto, memoriaResaltoHtml };
