/* Memoria de aforo A4 (HTML para expo-print). */
const { vista3dAforo, figuraIsometrica } = require('./vista3d');
const { G } = require('../calc/canal');

const {
  esc, num, fila, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, seccionValidacion, cuadroFirmas, pie,
} = require('./controlDocumento');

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
  const codigo = meta.codigo || codigoDocumento('AFO', {
    tipo: r.tipo, ...r.entrada, variableResuelta: r.variableResuelta, Qobjetivo: r.Qobjetivo,
  });
  const estructura = r.ok && ESTRUCTURAS[r.tipo];
  const dimension = estructura ? estructura.datos.find(([clave]) => clave === r.variableResuelta) : undefined;
  const datos = estructura ? estructura.datos
    .filter(([clave]) => clave !== r.variableResuelta && r.entrada[clave] != null)
    .map(([clave, nombre, unidad]) => fila(nombre, clave === 'forma' ? r.entrada[clave] : num(r.entrada[clave], 'significativos'), unidad)).join('') : '';
  const derivados = estructura ? estructura.derivados
    .filter(([clave]) => Number.isFinite(r[clave]))
    .map(([clave, nombre, unidad]) => fila(nombre, num(r[clave], 'significativos'), unidad)).join('') : '';
  const items = r.coeficientes.map(({ nombre, valor, fuente, estado }) =>
    ({ dato: nombre, valor: num(valor, 'significativos'), fuente, estado }));
  if (r.tipo === 'parshall' && r.ok) {
    items.push({ dato: 'Límite de flujo libre', valor: num(r.limiteSumergencia, 'significativos'),
      fuente: 'Criterio de sumergencia del motor Parshall (src/calc/aforos.js)' });
  }
  const avisos = (r.ok ? r.avisos : r.errores).map((mensaje) => `<li>${esc(mensaje)}</li>`).join('');
  const contenido = estructura ? `
    <h2>1. Datos</h2><table>${datos}${dimension ? fila('Caudal solicitado Q', num(r.Qobjetivo, 'significativos'), 'm³/s') : ''}</table>
    <h2>2. Método y ecuaciones</h2><div class="eq">${estructura.ecuacion}</div>
    ${dimension ? '<p>La dimensión se obtiene por bisección.</p>' : ''}
    ${r.tipo === 'orificio' || r.tipo === 'compuerta' ? `<p>g = ${num(G, 'significativos')} m/s²</p>` : ''}
    <h2>3. Resultados</h2>
    <table>${dimension ? fila(dimension[1], num(r.entrada[dimension[0]], 'significativos'), dimension[2]) : ''}${fila('Caudal Q', num(r.Q, 'significativos'), 'm³/s')}${derivados}</table>
    <figure>${esquema(r, estructura)}<figcaption>Esquema sin escala</figcaption></figure>
    ${figuraIsometrica(vista3dAforo(r))}` : '';

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Memoria de aforo</title><style>
    ${CSS_BASE}
    figure{margin:12px 0 0;border:1px solid #C5D1CF;text-align:center}
    svg{display:block;width:100%;height:145px}
    figcaption{font-size:9pt;padding-bottom:4px}
  </style></head><body>
    ${cabecera({ titulo: 'Memoria de aforo', subtitulo: estructura ? estructura.nombre : 'Medición de caudales',
      codigo, meta: { ...meta, proyecto: meta.proyecto || 'Medición de caudales' } })}
    ${contenido}
    ${r.ok ? `<h2>4. Verificaciones</h2>
    ${avisos ? `<ul>${avisos}</ul>` : '<p>El caudal calculado es positivo y finito.</p>'}
    ${tablaTrazabilidad(items)}
    ${seccionValidacion('AFO')}
    <h2>7. Alcance y limitaciones</h2>
    <p>Se aplican las ecuaciones de la estructura seleccionada. El aforador Parshall calcula el caudal libre.</p>
    ${cuadroFirmas(meta)}` : `<h2>Errores</h2><ul>${avisos}</ul>`}
    ${pie(codigo, meta)}
  </body></html>`;
}

module.exports = { memoriaAforoHtml };
