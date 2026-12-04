/* Memoria de aforo A4 (HTML para expo-print). */
const { G } = require('../calc/canal');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
}[c]));
const formato = (n) => typeof n === 'number' ? n.toLocaleString('es-BO', { maximumSignificantDigits: 7 }) : n;
const fila = (nombre, valor, unidad = '') =>
  `<tr><th scope="row">${esc(nombre)}</th><td class="n">${esc(formato(valor))}</td><td>${esc(unidad)}</td></tr>`;

const ESTRUCTURAS = {
  orificio: {
    nombre: 'Orificio de pared delgada',
    ecuacion: 'Q = Cd · A · √(2g·h)',
    dibujo: '<rect x="45" y="18" width="230" height="94" fill="#D9D4C7"/><path d="M45 35H275" stroke="#19769A" stroke-dasharray="5 3"/>',
    datos: [['forma', 'Forma'], ['diametro', 'Diámetro', 'm'], ['ancho', 'Ancho', 'm'], ['alto', 'Altura', 'm'], ['h', 'Carga sobre el centro h', 'm']],
    derivados: [['A', 'Área del orificio A', 'm²']],
  },
  compuerta: {
    nombre: 'Compuerta plana',
    ecuacion: 'Q = Cd · b · a · √(2g·y₁)<br>Cd = Cc · Cv / √(1 + Cc·a/y₁)<br>Cv = 0.960 + 0.0979·a/y₁',
    dibujo: '<path d="M30 35H152V78Q189 105 290 105V116H30Z" fill="#DBF0F6"/><path d="M30 116H290 M30 35H152 M152 78Q189 105 290 105" fill="none" stroke="#19769A"/><rect x="152" y="15" width="12" height="63" fill="#D9D4C7"/><path d="M145 78V116" stroke="#14130F"/><text x="127" y="102">a</text>',
    datos: [['b', 'Ancho b', 'm'], ['a', 'Abertura a', 'm'], ['y1', 'Tirante aguas arriba y₁', 'm']],
    derivados: [['y2', 'Tirante contraído y₂', 'm']],
  },
  francis: {
    nombre: 'Vertedero rectangular Francis',
    ecuacion: 'Q = 1.84 · L′ · h<sup>3/2</sup><br>L′ = L − 0.1·N·h',
    dibujo: '<path d="M45 20H105V78H215V20H275V112H45Z" fill="#D9D4C7"/><path d="M105 46H215V78H105Z" fill="#DBF0F6"/><path d="M105 46H215" stroke="#19769A"/><text x="122" y="69">h</text><text x="157" y="98">L</text>',
    datos: [['L', 'Longitud de cresta L', 'm'], ['N', 'Contracciones laterales N'], ['h', 'Carga sobre la cresta h', 'm']],
    derivados: [['Le', 'Longitud efectiva L′', 'm']],
  },
  thomson: {
    nombre: 'Vertedero triangular Thomson de 90°',
    ecuacion: 'Q = 1.4 · h<sup>5/2</sup>',
    dibujo: '<path d="M45 20H90L160 90L230 20H275V112H45Z" fill="#D9D4C7"/><path d="M117 47H203L160 90Z" fill="#DBF0F6"/><path d="M117 47H203" stroke="#19769A"/><text x="154" y="68">h</text>',
    datos: [['h', 'Carga sobre el vértice h', 'm']],
    derivados: [],
  },
  parshall: {
    nombre: 'Aforador Parshall en planta',
    ecuacion: 'Q = K · Ha<sup>m</sup><br>Hb/Ha = relación de sumergencia',
    dibujo: '<path d="M30 21L140 45H195L290 27V103L195 85H140L30 109Z" fill="#DBF0F6" stroke="#19769A"/><path d="M52 65H113L106 60M113 65L106 70 M160 45V85" fill="none" stroke="#14130F"/><circle cx="72" cy="31" r="3"/><circle cx="185" cy="47" r="3"/><text x="64" y="19">Ha</text><text x="177" y="35">Hb</text><text x="165" y="72">W</text>',
    datos: [['W', 'Ancho de garganta W', 'm'], ['Ha', 'Carga aguas arriba Ha', 'm'], ['Hb', 'Carga aguas abajo Hb', 'm']],
    derivados: [['sumergencia', 'Relación Hb/Ha'], ['limiteSumergencia', 'Límite de flujo libre']],
  },
};

function esquema(r, estructura) {
  let dibujo = estructura.dibujo;
  if (r.tipo === 'orificio') {
    dibujo += r.entrada.forma === 'circular'
      ? '<circle cx="160" cy="77" r="20" fill="#DBF0F6" stroke="#14130F"/>'
      : '<rect x="130" y="57" width="60" height="40" fill="#DBF0F6" stroke="#14130F"/>';
    dibujo += '<path d="M160 35V77" stroke="#14130F" stroke-dasharray="4 2"/><text x="168" y="53">h</text>';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 130" role="img" aria-label="${esc(estructura.nombre)}"><title>${esc(estructura.nombre)}</title>${dibujo}</svg>`;
}

function memoriaAforoHtml(r, meta = {}) {
  const estructura = r.ok && ESTRUCTURAS[r.tipo];
  const dimension = estructura ? estructura.datos.find(([clave]) => clave === r.variableResuelta) : undefined;
  const datos = estructura ? estructura.datos
    .filter(([clave]) => clave !== r.variableResuelta && r.entrada[clave] != null)
    .map(([clave, nombre, unidad]) => fila(nombre, r.entrada[clave], unidad)).join('') : '';
  const derivados = estructura ? estructura.derivados
    .filter(([clave]) => Number.isFinite(r[clave]))
    .map(([clave, nombre, unidad]) => fila(nombre, r[clave], unidad)).join('') : '';
  const coeficientes = r.coeficientes.map(({ nombre, valor, fuente, estado }) =>
    `<tr><th scope="row">${esc(nombre)}</th><td class="n">${esc(formato(valor))}</td><td>${esc(fuente)}</td><td>${esc(estado)}</td></tr>`).join('');
  const avisos = (r.ok ? r.avisos : r.errores).map((mensaje) => `<li>${esc(mensaje)}</li>`).join('');
  const contenido = estructura ? `
    <h2>Datos</h2><table>${datos}${dimension ? fila('Caudal solicitado Q', r.Qobjetivo, 'm³/s') : ''}</table>
    <h2>Ecuación</h2><div class="eq">${estructura.ecuacion}</div>
    ${dimension ? '<p>La dimensión se obtiene por bisección.</p>' : ''}
    ${r.tipo === 'orificio' || r.tipo === 'compuerta' ? `<p>g = ${formato(G)} m/s²</p>` : ''}
    <h2>Coeficientes</h2>
    <table><thead><tr><th>Nombre</th><th>Valor</th><th>Fuente</th><th>Estado</th></tr></thead><tbody>${coeficientes}</tbody></table>
    <h2>Resultados</h2>
    <table>${dimension ? fila(dimension[1], r.entrada[dimension[0]], dimension[2]) : ''}${fila('Caudal Q', r.Q, 'm³/s')}${derivados}</table>
    <figure>${esquema(r, estructura)}<figcaption>Esquema sin escala</figcaption></figure>` : '';

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Memoria de aforo</title><style>
    @page{size:A4;margin:16mm 15mm}
    body{font-family:'Helvetica Neue',Arial,sans-serif;color:#14130F;font-size:10.5pt;line-height:1.38}
    h1{font-family:'Archivo Black',Arial Black,sans-serif;font-size:20pt;margin:0}
    h2{font-size:11pt;text-transform:uppercase;letter-spacing:.6px;border-bottom:2px solid #14130F;margin:16px 0 6px;break-after:avoid}
    header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:6px solid #14130F;padding-bottom:6px}
    .marca{background:#14130F;color:#F4F1E8;padding:6px 10px;font-weight:900;font-size:14pt}
    table{width:100%;border-collapse:collapse}
    th,td{text-align:left;padding:3px 4px;border-bottom:1px solid #D9D4C7}
    .n{text-align:right;font-family:'Courier New',monospace}
    .eq{font-family:'Courier New',monospace;background:#F4F1E8;padding:6px 8px;border-left:3px solid #14130F}
    figure{margin:12px 0 0;border:1px solid #D9D4C7;text-align:center;break-inside:avoid}
    svg{display:block;width:100%;height:145px}
    figcaption{font-size:9pt;padding-bottom:4px}
  </style></head><body>
    <header><div><h1>Memoria de aforo</h1><div>${esc(estructura ? estructura.nombre : 'Medición de caudales')}</div></div><div class="marca">FRAVA</div></header>
    <table>
      ${fila('Proyecto', meta.proyecto || 'Medición de caudales')}
      ${fila('Fecha', meta.fecha || new Date().toLocaleDateString('es-BO'))}
      ${meta.codigo ? fila('Código', meta.codigo) : ''}
      ${meta.usuario ? fila('Solicitante', meta.usuario) : ''}
      ${meta.ubicacion ? fila('Ubicación', meta.ubicacion) : ''}
    </table>
    ${contenido}
    ${avisos ? `<h2>${r.ok ? 'Avisos' : 'Errores'}</h2><ul>${avisos}</ul>` : ''}
  </body></html>`;
}

module.exports = { memoriaAforoHtml };
