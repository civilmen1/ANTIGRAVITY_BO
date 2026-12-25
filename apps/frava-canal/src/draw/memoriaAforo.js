/* Memoria de aforo A4 (HTML para expo-print). */
const { vista3dAforo, figuraIsometrica } = require('./vista3d');
const { G, DATOS_MURO_USBR } = require('../calc/canal');

const {
  esc, num, fila, documentoHtml, control, codigoDocumento, tablaTrazabilidad, seccionValidacion,
} = require('./controlDocumento');

const EXTREMO_ARRIBA_VILLON = [['Q0', 'Caudal aguas arriba Q₀', 'm³/s'], ['y0', 'Tirante aguas arriba y₀', 'm']];
const EXTREMO_ABAJO_VILLON = [['y1', 'Tirante aguas abajo y₁', 'm'], ['Q1', 'Caudal aguas abajo Q₁', 'm³/s']];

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
  creager: {
    nombre: 'Vertedero de cimacio Creager (perfil WES)',
    ecuacion: 'Q = C · Le · He<sup>3/2</sup><br>Le = L − 2·(N·Kp + Ka)·He<br>He = h + [Q/(L·(P + h))]²/(2g)<br>x<sup>1.85</sup> = 2 · Hd<sup>0.85</sup> · y',
    dibujo: '<path d="M30 38H113Q145 38 178 61L178 75Q145 55 113 55H30Z" fill="#DBF0F6"/><path d="M105 116V56Q110 55 118 55C175 55 206 109 277 116Z" fill="#D9D4C7" stroke="#14130F"/><path d="M30 38H113Q145 38 178 61" fill="none" stroke="#19769A"/><path d="M97 38V55" stroke="#14130F"/><text x="81" y="51">h</text>',
    datos: [['L', 'Longitud neta L', 'm'], ['h', 'Carga sobre la cresta h', 'm'], ['P', 'Altura del paramento P', 'm'], ['N', 'Número de pilas N']],
    derivados: [['He', 'Carga de energía He', 'm'], ['Le', 'Longitud efectiva Le', 'm'], ['Hd', 'Carga de diseño Hd', 'm'], ['Cv', 'Coeficiente de velocidad Cv']],
    alcance: 'C por defecto válido para P/Hd ≥ 3 y He = Hd.',
  },
  crestaAncha: {
    nombre: 'Vertedero de cresta ancha',
    ecuacion: 'Q = Cd · (2/3) · √(2g/3) · b · H<sup>3/2</sup><br>H = h + [Q/(b·(P + h))]²/(2g)<br>Cd de Bos = 0.93 + 0.10·H/Lc<br>Cv = (H/h)<sup>3/2</sup>',
    dibujo: '<path d="M30 36H100Q115 36 128 47H221V59H110V115H30Z" fill="#DBF0F6"/><path d="M30 36H100Q115 36 128 47H221" fill="none" stroke="#19769A"/><path d="M108 115V69Q108 59 119 59H221V115Z" fill="#D9D4C7" stroke="#14130F"/><path d="M108 95H221" stroke="#14130F"/><text x="156" y="89">Lc</text>',
    datos: [['b', 'Ancho de cresta b', 'm'], ['Lc', 'Longitud de cresta Lc', 'm'], ['h', 'Carga sobre la cresta h', 'm'], ['P', 'Altura de la cresta P', 'm'], ['h2', 'Carga aguas abajo h₂', 'm']],
    derivados: [['H', 'Carga de energía H', 'm'], ['Cd', 'Coeficiente de descarga Cd'], ['relacionHL', 'Relación H/Lc'], ['Cv', 'Coeficiente de velocidad Cv']],
    alcance: 'Cd de Bos para cresta de nariz redondeada.',
  },
  lateral: {
    nombre: 'Vertedero lateral (De Marchi)',
    ecuacion: 'E = y₁ + Q₁²/(2g·B²·y₁²)<br>dQ/dx = −(2/3)·Cm·√(2g)·(y − P)<sup>3/2</sup><br>L = (3B/(2Cm))·[φ(y₂) − φ(y₁)]<br>φ(y) = [(2E − 3P)/(E − P)]·√[(E − y)/(y − P)] − 3·asin(√[(E − y)/(E − P)])<br>Q₂ = B·y₂·√[2g·(E − y₂)], Q = Q₁ − Q₂<br>F₁ = Q₁/(B·y₁·√(g·y₁))<br>Cm de Subramanya y Awasthy = 0.611·√[1 − 3F₁²/(F₁² + 2)]',
    dibujo: '<path d="M30 35H290V90H210V116H113V90H30Z" fill="#DBF0F6"/><path d="M30 35H290M30 90H113V116M210 116V90H290" fill="none" stroke="#14130F"/><path d="M113 90H210" stroke="#19769A" stroke-dasharray="5 3"/><path d="M50 64H92L85 59M92 64L85 69M161 72V107L156 100M161 107L166 100M230 64H270L263 59M270 64L263 69" fill="none" stroke="#19769A"/><text x="58" y="57">Q₁</text><text x="240" y="57">Q₂</text><text x="174" y="105">Q</text>',
    datos: [['B', 'Ancho del canal B', 'm'], ['P', 'Altura de la cresta P', 'm'], ['Q1', 'Caudal aguas arriba Q₁', 'm³/s'], ['y1', 'Tirante aguas arriba y₁', 'm'], ['L', 'Longitud del vertedero L', 'm']],
    derivados: [['E', 'Energía específica E', 'm'], ['F1', 'Número de Froude F₁'], ['Cm', 'Coeficiente de De Marchi Cm'], ['y2', 'Tirante aguas abajo y₂', 'm'], ['Q2', 'Caudal aguas abajo Q₂', 'm³/s']],
    alcance: 'Solo canal rectangular y régimen subcrítico.',
  },
  lateralVillon: {
    nombre: 'Vertedero lateral (Villón)',
    ecuacion: 'Δy = Q·ΔQ/(Q²·T/A − g·A²) (5.8, p. 88)<br>|ΔQ| = k·m·h·√(2g·h)·ΔL (5.9, pp. 88–89)',
    dibujo: '<path d="M36 42H284 M36 108H284" stroke="#14130F"/><path d="M36 70H284" stroke="#19769A" stroke-dasharray="5 3"/><path d="M36 62Q160 58 284 48" fill="none" stroke="#19769A"/><text x="40" y="31">Q₀</text><text x="255" y="31">Q₁</text><text x="145" y="93">Cresta</text>',
    datos: [['b', 'Ancho de fondo b', 'm'], ['z', 'Talud del canal z'], ['n', 'Rugosidad de Manning n'],
      ['S', 'Pendiente S', 'm/m'], ['a', 'Altura de la cresta a', 'm'], ...EXTREMO_ABAJO_VILLON,
      ['L', 'Longitud del vertedero L', 'm'],
      ['taludCresta', 'Talud de la cresta Z'], ['dL', 'Paso de integración ΔL', 'm']],
    derivados: [...EXTREMO_ARRIBA_VILLON, ['yn', 'Tirante normal yn', 'm'], ['m', 'Coeficiente medio m'], ['k', 'Factor de cresta k']],
    alcance: 'La p. 86 pide m de Bazin para el Procedimiento I y la p. 90 pide m teórica para el Procedimiento II. Rehbock queda pendiente de verificar porque el exponente de la p. 78 es ilegible.',
  },
};

function esquema(r, estructura) {
  let dibujo = estructura.dibujo;
  if (r.tipo === 'lateralVillon' && r.regimen === 'supercritico') {
    dibujo = dibujo.replace('M36 62Q160 58 284 48', 'M36 48L284 62');
  }
  if (r.tipo === 'orificio') {
    dibujo += r.entrada.forma === 'circular'
      ? '<circle cx="160" cy="77" r="20" fill="#DBF0F6" stroke="#14130F"/>'
      : '<rect x="130" y="57" width="60" height="40" fill="#DBF0F6" stroke="#14130F"/>';
    dibujo += '<path d="M160 35V77" stroke="#14130F" stroke-dasharray="4 2"/><text x="168" y="53">h</text>';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 130" role="img" aria-label="${esc(estructura.nombre)}"><title>${esc(estructura.nombre)}</title>${dibujo}</svg>`;
}

function memoriaDisenoParshall(r) {
  const valor = (n) => Number.isFinite(n) ? num(n, 'significativos') : '—';
  const datos = [
    ['Q', 'Caudal máximo Q', 'm³/s'], ['Qmin', 'Caudal mínimo Qmin', 'm³/s'],
    ['b', 'Ancho de fondo b', 'm'], ['z', 'Talud z'], ['S', 'Pendiente S', 'm/m'],
    ['n', 'Rugosidad de Manning n'], ['H', 'Altura del canal H', 'm'],
  ].filter(([clave]) => r.canal[clave] !== undefined)
    .map(([clave, nombre, unidad]) => fila(nombre, valor(r.canal[clave]), unidad)).join('');
  const encabezado = (columnas) => `<thead><tr>${columnas.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>`;
  return {
    datos: datos + fila('Relación de diseño St', valor(r.recomendada.St)),
    metodo: `<ol>
      <li>Calcular yn con Manning para el canal trapezoidal (motor de canales).</li>
      <li>Filtrar las gargantas por caudal libre y revisar la altura útil de muro E − K (USBR, Fig. 8-9).</li>
      <li>Advertir si W queda fuera de b/3 a 2b/3 (manual Apolinario, MINAG Perú, criterio sin verificar).</li>
      <li>Obtener Ha con la ecuación de caudal libre y Hb = St · Ha. Usar St de entrada o el límite de sumergencia USBR (Water Measurement Manual, cap. 8).</li>
      <li>Calcular X = máx(0, yn − Hb) y las cotas E2 = E1 + X y nivel de agua = E2 + Ha (procedimiento de la planilla de Ica, manual sin verificar).</li>
      <li>Estimar y_arriba = X + Ha, p = y_arriba − yn y BL = H − y_arriba por diferencia de niveles, despreciando la carga de velocidad. Comparar BL con el criterio del canal (${esc(DATOS_MURO_USBR.fuente)}).</li>
      <li>Elegir la garganta admisible más pequeña y tabular Ha = (Q/K)<sup>1/m</sup> en diez intervalos iguales de caudal (ecuación de flujo libre del aforador).</li>
    </ol>`,
    resultados: `<table><caption>Cotas y tirante normal</caption>
      ${fila('Tirante normal yn', valor(r.yn), 'm')}
      ${fila('Bordo libre de referencia USBR', valor(r.BLcriterio), 'm')}
      ${fila('Fondo E1', valor(r.cotas.E1), 'm')}
      ${fila('Cresta E2', valor(r.cotas.E2), 'm')}
      ${fila('Nivel de agua aguas arriba', valor(r.cotas.nivelAgua), 'm')}
    </table>
    <table><caption>Gargantas candidatas</caption>
    ${encabezado(['W (m)', 'Ha (m)', 'Hb (m)', 'X (m)', 'y_arriba (m)', 'p (m)', 'BL (m)', 'Estado'])}
    <tbody>${r.candidatas.map((c) => `<tr>${[c.W, c.Ha, c.Hb, c.X, c.y_arriba, c.p, c.BL]
      .map((n) => `<td>${valor(n)}</td>`).join('')}
      <td>${esc(c === r.recomendada ? 'Recomendada' : c.motivo ?? 'Admitida')}</td></tr>`).join('')}</tbody></table>
    <table><caption>Regla Ha–Q</caption>
    ${encabezado(['Q (m³/s)', 'Ha (m)'])}
    <tbody>${r.regla.map(({ Q, Ha }) => `<tr><td>${valor(Q)}</td><td>${valor(Ha)}</td></tr>`).join('')}</tbody></table>`,
  };
}

function memoriaLateralVillon(r) {
  const valor = (n) => num(n, 'significativos');
  const formula = {
    teorica: 'Teórica, m = 0.434 + 0.21·h²/(h + a)²',
    bazin: 'Bazin, m = (0.405 + 0.003/h)·(1 + 0.55·h²/(h + a)²)',
  }[r.coeficienteM] ?? 'Valor introducido, m = ' + valor(r.coeficienteM);
  const c = r.comparacion;
  const supercritico = r.regimen === 'supercritico';
  const regimen = supercritico ? 'supercrítico' : 'subcrítico';
  const hacia = supercritico ? 'aguas abajo' : 'aguas arriba';
  const phi = r.comparacionPhi;
  return {
    metodo: `<p>Procedimiento II, pp. 87–92. Régimen ${regimen}. Se avanza desde el control ${r.perfilDesde} hacia ${hacia} con h = y − a, A igual al área mojada y T igual al ancho superficial. ΔQ es ${supercritico ? 'negativo' : 'positivo'}.</p>
      <p>${esc(formula)} (Villón, p. 78). Factor k interpolado según el talud de la cresta en la tabla 5.1 (pp. 78–79).</p>`,
    resultados: `<table><caption>Perfil cada 0.5 m desde el extremo ${r.perfilDesde}</caption>
      <thead><tr><th scope="col">x (m)</th><th scope="col">y (m)</th><th scope="col">Q (m³/s)</th></tr></thead>
      <tbody>${r.perfil.map(({ x, y, Q }) =>
        `<tr><td>${valor(x)}</td><td>${valor(y)}</td><td>${valor(Q)}</td></tr>`).join('')}</tbody></table>
      <h3>Comparación con dL = 0.5 m (tabla 5.2)</h3>
      ${c.error ? `<p>${esc(c.error)}</p>` : `<table>
        ${fila('Caudal vertido Qv', valor(c.Qv), 'm³/s')}
        ${fila(supercritico ? 'Caudal aguas abajo Q₁' : 'Caudal aguas arriba Q₀', valor(supercritico ? c.Q1 : c.Q0), 'm³/s')}
        ${fila(supercritico ? 'Tirante aguas abajo y₁' : 'Tirante aguas arriba y₀', valor(supercritico ? c.y1 : c.y0), 'm')}
      </table>`}
      ${supercritico ? `<h3>Procedimiento I con φ₀ (p. 86)</h3>
        <p>Comparación aproximada con lámina lineal. K₀ = h₀/h₁ y Qv_φ = m·√(2g)·L·φ₀·h₀^(3/2).
        Se evalúa m con la carga y el tirante medios de los extremos.</p>
        ${phi ? `<table>
          ${fila('K₀', Number.isFinite(phi.K0) ? valor(phi.K0) : '∞')}
          ${fila('φ₀', valor(phi.phi0))}
          ${fila('m en el punto medio', valor(phi.m))}
          ${fila('Caudal aproximado Qv_φ', valor(phi.Qv), 'm³/s')}
          ${fila('Diferencia respecto a la integración', valor(phi.diferenciaPorcentual), '%')}
        </table>` : '<p>Comparación no disponible cuando el caudal vertido es cero o la lámina termina bajo la cresta.</p>'}` : ''}`,
  };
}

function memoriaAforoHtml(r, meta = {}) {
  const diseno = r.ok && r.recomendada ? memoriaDisenoParshall(r) : null;
  const villon = r.ok && r.tipo === 'lateralVillon' ? memoriaLateralVillon(r) : null;
  const codigo = meta.codigo || codigoDocumento('AFO', {
    tipo: r.tipo, ...r.entrada, ...r.canal, variableResuelta: r.variableResuelta, Qobjetivo: r.Qobjetivo,
  });
  let estructura = r.ok && ESTRUCTURAS[r.tipo];
  if (villon && r.regimen === 'supercritico') {
    estructura = {
      ...estructura,
      datos: [...estructura.datos.filter((campo) => !EXTREMO_ABAJO_VILLON.includes(campo)), ...EXTREMO_ARRIBA_VILLON],
      derivados: [...EXTREMO_ABAJO_VILLON, ['F0', 'Número de Froude aguas arriba F₀'],
        ...estructura.derivados.filter((campo) => !EXTREMO_ARRIBA_VILLON.includes(campo))],
    };
  }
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
  const perfil = estructura && r.tipo === 'creager' ? `
    <table><caption>Perfil WES aguas abajo</caption><thead><tr><th scope="col">x (m)</th><th scope="col">y (m)</th></tr></thead>
    <tbody>${r.perfil.filter((_, i) => i % 4 === 0)
      .map(({ x, y }) => `<tr><td>${num(x, 'significativos')}</td><td>${num(y, 'significativos')}</td></tr>`).join('')}</tbody></table>` : '';
  const dimensiones = estructura && r.tipo === 'parshall' ? `
    <table><caption>Dimensiones del aforador Parshall (mm)</caption>
    ${Object.entries({ W: r.entrada.W, ...r.dimensiones }).map(([letra, valor]) =>
      fila(letra === 'dosTerciosA' ? '2/3A' : letra, valor == null ? '—' : num(valor * 1000, 4),
        valor == null ? '' : 'mm')).join('')}</table>
    <p>${esc(r.muros[0].fuente)} · ${esc(r.muros[0].estado)}</p>` : '';
  const contenido = estructura ? `
    <h2>Datos de entrada</h2><table>${datos}${diseno?.datos ?? ''}${dimension ? fila('Caudal solicitado Q', num(r.Qobjetivo, 'significativos'), 'm³/s') : ''}</table>
    <h2>Método y ecuaciones</h2><div class="eq">${estructura.ecuacion}</div>
    ${diseno?.metodo ?? villon?.metodo ?? ''}
    ${dimension ? '<p>La dimensión se obtiene por bisección.</p>' : ''}
    ${r.tipo === 'orificio' || r.tipo === 'compuerta' ? `<p>g = ${num(G, 'significativos')} m/s²</p>` : ''}
    <h2>Resultados</h2>
    <table>${dimension ? fila(dimension[1], num(r.entrada[dimension[0]], 'significativos'), dimension[2]) : ''}${fila(villon ? 'Caudal vertido Qv' : 'Caudal Q', num(r.Q, 'significativos'), 'm³/s')}${derivados}</table>
    ${diseno?.resultados ?? villon?.resultados ?? ''}
    ${perfil}
    ${dimensiones}
    <figure>${esquema(r, estructura)}<figcaption>Esquema sin escala</figcaption></figure>
    ${['orificio', 'compuerta', 'francis', 'thomson', 'parshall'].includes(r.tipo)
      ? figuraIsometrica(vista3dAforo(r)) : ''}` : '';

  return documentoHtml({ titulo: 'Memoria de aforo', subtitulo: estructura ? estructura.nombre : 'Medición de caudales',
      codigo, meta: { ...meta, proyecto: meta.proyecto || 'Medición de caudales' },
    css: `figure{margin:12px 0 0;border:1px solid #C5D1CF;text-align:center}
    svg{display:block;width:100%;height:145px}
    figcaption{font-size:9pt;padding-bottom:4px}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? [['Caudal', num(r.Q, 'significativos'), 'm³/s'], ...[...estructura.derivados, ...estructura.datos]
      .filter(([k]) => Number.isFinite(r[k] ?? r.entrada[k])).slice(0, 3)
      .map(([k, nombre, u]) => [nombre, num(r[k] ?? r.entrada[k], 'significativos'), u])] : [],
    controles: r.ok ? Number.isFinite(r.sumergencia) ? [control('Sumergencia · Parshall', r.sumergencia, r.limiteSumergencia, '', r.sumergencia <= r.limiteSumergencia ? 'Cumple' : 'Aviso', false, 4)] : [] : [],
    adicionales: r.ok ? `${tablaTrazabilidad(items)}
    ${seccionValidacion('AFO')}
    <h2>Alcance y limitaciones</h2>
    <p>Se aplican las ecuaciones de la estructura seleccionada. El aforador Parshall calcula el caudal libre.</p>
    ${estructura?.alcance ? `<p>${estructura.alcance}</p>` : ''}` : '',
    secciones: r.ok ? `${contenido}` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  });
}

module.exports = { memoriaAforoHtml };
