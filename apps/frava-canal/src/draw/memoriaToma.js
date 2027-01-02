const { documentoCanal } = require('./disenoCanal');
const { desarrolloToma } = require('./desarrolloToma');
/* Memoria A4 de obras de toma (HTML para expo-print). */
const { vista3dToma, figuraIsometrica } = require('./vista3d');
const { G } = require('../calc/canal');
const {
  esc, num, control, deDetalle, fila, codigoDocumento, tablaTrazabilidad, seccionValidacion,
} = require('./controlDocumento');

const ESTRUCTURAS = {
  lateral: {
    nombre: 'Toma lateral con azud',
    dibujo: `<rect x="20" y="26" width="280" height="55" fill="#DBF0F6"/>
      <path d="M20 26H300 M20 81H104 M169 81H300" stroke="#19769A"/>
      <path d="M199 26V81" stroke="#4F5D68" stroke-width="8"/>
      <path d="M104 81L117 120H156L169 81Z" fill="#DBF0F6" stroke="#19769A"/>
      <path d="M104 81H169" stroke="#14130F" stroke-width="3" stroke-dasharray="4 3"/>
      <path d="M30 52H82L74 46M82 52L74 58" stroke="#19769A" fill="none"/>
      <text x="90" y="56">Río</text><text x="210" y="56">Azud</text><text x="58" y="101">Reja</text><text x="164" y="116">Canal</text>`,
    datos: [['Q', 'Caudal Q', 'm³/s'], ['H', 'Carga H', 'm'], ['Z', 'Desnivel Z', 'm'],
      ['M', 'Coeficiente M'], ['K', 'Contracción K'], ['separacion', 'Luz máxima', 'm'],
      ['barrote', 'Ancho de barrote', 'm'], ['Vr', 'Velocidad del río', 'm/s'],
      ['Vc', 'Velocidad de entrada', 'm/s'], ['anchoCanal', 'Ancho del canal', 'm']],
    resultados: [['hsH', 'Relación hs/H'], ['s', 'Corrección por sumergencia s'],
      ['b', 'Ancho libre b', 'm'], ['n', 'Espacios'], ['barrotes', 'Barrotes'],
      ['B', 'Ancho total B', 'm'], ['alfa', 'Ángulo de la toma α', '°']],
    metodo: [
      'Q = K·s·M·b·H³ᐟ². Krochin, Ejemplo 5.1 (VERIFICADO para b). Para (H − Z)/H se interpola la tabla 5.3 de Komov (SELECCIONADO, verificar). En descarga libre se usa s = 1.',
      'n = ⌈b/separación⌉, B = b + (n − 1)·barrote. Criterio de dimensionamiento (SELECCIONADO, verificar). α = acos(Vr/Vc), Krochin, ec. 5.1 (VERIFICADO).',
    ],
    validacion: 'En el Ejemplo 5.1, Krochin adopta b = 2,8 m, 14 espacios y B = 4,1 m. El cálculo con b sin redondear (2,81 m) y redondeo hacia arriba del número de espacios da 15 espacios y B = 4,21 m.',
  },
  tirolesa: {
    nombre: 'Toma tirolesa de rejilla de fondo',
    dibujo: `<path d="M22 28H293V73H198L116 54H22Z" fill="#DBF0F6"/>
      <path d="M22 54H116 M198 73H293 M107 54V116H207V73" stroke="#4F5D68" stroke-width="4" fill="none"/>
      <path d="M116 54L198 73" stroke="#14130F" stroke-width="4" stroke-dasharray="4 2"/>
      <path d="M148 66V89L143 83M148 89L153 83" stroke="#19769A" fill="none"/>
      <text x="129" y="45">Rejilla</text><text x="111" y="108">Galería</text><text x="52" y="44">Río</text>`,
    datos: [['Qdis', 'Caudal de diseño', 'm³/s'], ['Qmax', 'Caudal de crecida', 'm³/s'],
      ['Brio', 'Ancho del río', 'm'], ['a', 'Luz entre barrotes', 'm'], ['t', 'Ancho de barrote', 'm'],
      ['alfa', 'Inclinación α', '°'], ['mu', 'Coeficiente μ'], ['b', 'Ancho de rejilla', 'm'],
      ['L', 'Largo adoptado', 'm'], ['obstruccion', 'Obstrucción (fracción)'],
      ['anchoGaleria', 'Ancho de la galería', 'm'], ['V0', 'Velocidad inicial', 'm/s'],
      ['V1', 'Velocidad final', 'm/s'], ['n', 'Rugosidad de Manning']],
    resultados: [['c', 'Coeficiente c'], ['k', 'Coeficiente k'], ['hcr', 'Tirante crítico de diseño', 'm'],
      ['h', 'Tirante de diseño sobre rejilla', 'm'], ['Lnec', 'Largo necesario con rejilla limpia', 'm'],
      ['Ldiseno', 'Largo de diseño', 'm'], ['Hcrecida', 'Carga en crecida', 'm'],
      ['hcrCrecida', 'Tirante crítico en crecida', 'm'], ['hCrecida', 'Tirante sobre rejilla en crecida', 'm'],
      ['Qcap', 'Captación en crecida', 'm³/s'], ['L_FC', 'Largo de contraste (French)', 'm'],
      ['Fr', 'Froude al final de la galería']],
    metodo: [
      'Planilla Bocatoma Cargachi (GTZ, 1989, y Krochin), VERIFICADO para c, k y Qcap. ε = a/(a + t), c = 0,6·ε·cos(α)³ᐟ² y k = 0,88·cos(α).',
      'hcr = [Qdis²/(g·b²)]¹ᐟ³, h = k·hcr, Lnec = Qdis/[(2/3)·c·μ·b·√(2g·h)] y Ldiseño = Lnec/(1 − obstrucción).',
      'En crecida H = [Qmax/(1,7·Brio)]²ᐟ³, h = k·(2/3)·H y Qcap = (2/3)·c·μ·b·L·√(2g·h). La corrección por obstrucción se aplica solo al largo de diseño. Qcap se verifica con rejilla limpia, como en la planilla.',
      'Contraste de French, ec. 6.4.28 (SELECCIONADO, verificar). L_FC = [E/(ε·CD)]·(hcr/E)·√(1 − hcr/E), con E = 1,5·hcr de diseño. Se usa para comparar longitudes.',
      'Galería colectora según la planilla (SELECCIONADO, verificar). Q(x) = Qdis·x/b, V(x) varía linealmente, d = Q/(V·ancho), S = (V·n/R²ᐟ³)² y Fr = V/√(g·d) a la salida.',
    ],
    validacion: 'La planilla Bocatoma Cargachi da c = 0,24077, k = 0,82693 y Qcap = 0,1278 m³/s para la crecida del caso de prueba.',
  },
  galeria: {
    nombre: 'Galería filtrante',
    dibujo: `<path d="M22 42Q111 43 160 90Q211 43 298 42V115H22Z" fill="#DBF0F6"/>
      <path d="M22 42Q111 43 160 90Q211 43 298 42" stroke="#19769A" fill="none"/>
      <path d="M22 115H298" stroke="#4F5D68" stroke-width="4"/>
      <rect x="149" y="79" width="22" height="34" fill="#D9D4C7" stroke="#4F5D68"/>
      <path d="M84 91H134L128 85M134 91L128 97 M237 91H187L193 85M187 91L193 97" stroke="#19769A" fill="none"/>
      <text x="90" y="32">Curva de Dupuit</text><text x="175" y="107">Dren</text>`,
    datos: [['K', 'Conductividad K', 'm/s'], ['H', 'Espesor saturado H', 'm'],
      ['h', 'Nivel dinámico sobre el impermeable h', 'm'], ['R', 'Radio de influencia', 'm'],
      ['s', 'Abatimiento', 'm'], ['i', 'Gradiente del acuífero', 'm/m'], ['D', 'Distancia a la recarga', 'm'],
      ['r', 'Radio del dren del modelo hidrogeológico', 'm'], ['Dd', 'Separación entre drenes', 'm'],
      ['z', 'Profundidad bajo el lecho', 'm'], ['a', 'Tirante sobre el lecho', 'm'],
      ['b', 'Espesor bajo el dren', 'm'], ['pd', 'Carga sobre el dren', 'm'], ['t', 'Tiempo de extracción', 's'],
      ['porosidad', 'Porosidad efectiva'], ['tEquilibrio', 'Tiempo de equilibrio', 's'],
      ['NEestiaje', 'Profundidad freática en estiaje', 'm'], ['D85acuifero', 'D85 del acuífero', 'mm'],
      ['Qdis', 'Caudal de diseño solicitado', 'm³/s']],
    resultados: [['q', 'Aporte unitario por longitud', 'm³/s/m'], ['Q', 'Caudal captado', 'm³/s'],
      ['qPrima', 'Aporte unitario por área', 'm³/s/m²'], ['qTeorico', 'Aporte teórico', 'm³/s/m'],
      ['Hd', 'Hd usado', 'm'], ['d', 'Profundidad equivalente', 'm'], ['Fh', 'Factor Fh'], ['Fr', 'Factor Fr'],
      ['bSobreZ', 'Relación b/z'], ['Ldis', 'Longitud adoptada', 'm'], ['Lnecesaria', 'Longitud para Qdis', 'm'],
      ['Qu', 'Caudal de entrada por metro', 'm³/s/m']],
    metodo: ['Q = q·Ldis; Lnecesaria = Qdis/q y Qu = Q/Ldis.'],
    validacion: 'Comprobación directa de la ecuación bilateral de Dupuit. Con K = 0,001 m/s, H = 4 m, h = 1 m, R = 50 m y L = 20 m, se obtiene q = 0,0003 m³/s/m y Q = 0,006 m³/s.',
  },
};

const formato = (v, u) => {
  if (v && Math.abs(v) < 0.001 && u !== 'm') return num(v, Math.max(4, 2 - Math.floor(Math.log10(Math.abs(v)))));
  return num(v, u === 'm' ? 3 : u === '°' ? 2 : 4);
};
const valorTabla = (v, titulo) => typeof v === 'string' ? esc(v)
  : titulo === 'Pasada' ? num(v, 0) : formato(v, titulo.endsWith('(m)') ? 'm' : '');

function filas(objeto, campos, entrada = false) {
  return campos.filter(([clave]) => Number.isFinite(objeto[clave]))
    .map(([clave, etiqueta, unidad]) => fila(etiqueta, entrada ? num(objeto[clave], 'dato') : ['nPorMetro','nRanurasPorMetro','barrotes'].includes(clave) || (clave === 'n' && objeto.barrotes != null) ? num(objeto[clave], 0) : formato(objeto[clave], unidad), unidad)).join('');
}

function tabla(caption, encabezados, datos) {
  const titulos = encabezados.map((titulo) => `<th scope="col">${esc(titulo)}</th>`).join('');
  const cuerpo = datos.map((row) => `<tr>${row.map((valor, i) => `<td>${valorTabla(valor, encabezados[i])}</td>`).join('')}</tr>`).join('');
  return `<table><caption>${esc(caption)}</caption><thead><tr>${titulos}</tr></thead><tbody>${cuerpo}</tbody></table>`;
}

function componentesGaleria(r) {
  const { conducto, orificios, forro, zanja, camaras, pozo } = r;
  const dimensiones = [
    ['Conducto colector · Manning, M1 pp. 41–43; M2 pp. 12–13', conducto, [
      ['Q', 'Caudal final', 'm³/s'], ['D', 'Diámetro comercial', 'm'], ['y', 'Tirante normal', 'm'],
      ['ySobreD', 'Llenado y/D'], ['V', 'Velocidad', 'm/s'], ['S', 'Pendiente', 'm/m'], ['n', 'Manning n']]],
    ['Orificios · M1 pp. 43–45; M2 pp. 13–14', orificios, [
      ['A', 'Área abierta', 'm²/m'], ['porcentaje', 'Área abierta', '%'], ['Ve', 'Velocidad de entrada', 'm/s'],
      ['diametroAgujero', 'Diámetro del agujero', 'm'], ['nPorMetro', 'Agujeros por metro'],
      ['anchoRanura', 'Ancho de ranura', 'm'], ['largoRanura', 'Largo de ranura', 'm'],
      ['nRanurasPorMetro', 'Ranuras por metro'], ['D85gravaMin', 'D85 mínimo con agujeros', 'm'],
      ['D85gravaMinRanuras', 'D85 mínimo con ranuras', 'm']]],
    ['Zanja y sello · M1 §9.3; M2 §§5.2–5.5', zanja, [
      ['anchoZanja', 'Ancho de zanja', 'm'], ['anchoMin', 'Ancho mínimo tabulado', 'm'],
      ['claveInicio', 'Profundidad de clave inicial', 'm'], ['fondoDrenInicio', 'Fondo inicial del dren', 'm'],
      ['fondoInicio', 'Fondo inicial de zanja', 'm'], ['fondoFinal', 'Fondo final de zanja', 'm'],
      ['rellenoHasta', 'Relleno hasta profundidad', 'm'], ['selloArcilla', 'Sello de arcilla', 'm'],
      ['anchoGeomembranaMin', 'Ancho mínimo de geomembrana', 'm'], ['camellonMin', 'Altura mínima del camellón', 'm']]],
    ['Cámaras · M1 p. 51; M2 §5.6', camaras, [
      ['separacion', 'Separación', 'm'], ['dimensionInterior', 'Dimensión interior', 'm'],
      ['abertura', 'Abertura', 'm'], ['bajoDren', 'Fondo bajo el dren', 'm'], ['fuste', 'Fuste', 'm']]],
    ['Pozo colector · M1 §§9.4 y 9.6; M2 §5.6', pozo, [
      ['dimensionInterior', 'Dimensión interior adoptada', 'm'], ['bajoDren', 'Fondo bajo el dren', 'm'],
      ['profundidad', 'Profundidad', 'm'], ['fuste', 'Fuste', 'm'], ['cargaMinima', 'Carga mínima regulada por válvula', 'm']]],
  ];
  return dimensiones.map(([leyenda, objeto, campos]) => {
    let extra = '';
    if (objeto === orificios) {
      extra = '<p>A = Qu/(Ve·Cc), Cc = 0,55. Área abierta porcentual = 100·A/(π·D). Cantidad = área requerida dividida por área de una abertura, redondeada hacia arriba.</p>';
      extra += tabla(`Forro filtrante · ${forro.fuente}`,
        ['Capa', 'Intervalo de mínimos (mm)', 'Intervalo de máximos (mm)', 'Espesor mínimo (m)'],
        forro.capas.map(({ nombre, minimo, maximo, espesorMin }) =>
          [nombre, minimo.map(formato).join('–'), maximo.map(formato).join('–'), espesorMin]));
      extra += `<table>${filas(forro, [['espesorTotalMin', 'Espesor total mínimo', 'm'],
        ['D15exteriorMax', 'D15 exterior máximo', 'mm']])}</table>`;
    }
    if (objeto === camaras) {
      if (camaras.tapónInicial) extra = '<p>Tapón permitido al inicio (M2 §5.6).</p>';
      extra += tabla('Cámaras de inspección', ['Progresiva (m)', 'Profundidad (m)', 'Escalines'],
        camaras.inspeccion.map(({ progresiva, profundidad, escalines }) => [progresiva, profundidad ?? 'Pendiente de NEestiaje',
          escalines ? 'Fierro galvanizado, Ø 0,015 m, ancho 0,25 m' : profundidad === null ? 'Por determinar' : 'No requeridos']));
    }
    return `<table><caption>${esc(leyenda)}</caption>${filas(objeto, campos)}</table>${extra}`;
  }).join('') + tabla('Alturas de muros (M2 §5.6)', ['Elemento', 'Altura (m)', 'Estado'],
    r.muros.map(({ nombre, altura, estado }) => [nombre, altura, estado]));
}

function contenido(r, estructura, otraApp) {
  const metodo = [...estructura.metodo];
  let datos = filas(r.entrada, estructura.datos, true);
  let resultados = `<table>${filas(r, estructura.resultados)}</table>`;
  if (r.tipo === 'galeria') {
    const { nombre, formula, fuente } = r.metodo;
    datos = fila('Tipo de captación', nombre) + datos;
    metodo.unshift(`${nombre}. ${formula} (${fuente}).`);
    if (r.weber) metodo.push('R = 3·√(K·tEquilibrio·s/porosidad), Weber (M1 p. 24).');
    if (r.caso === 'lecho') metodo.push(r.bSobreZ !== null && r.bSobreZ < 10
      ? 'Acuífero de poco espesor: f = z·(z + b)/(r·b) (M2 p. 10).'
      : 'Acuífero de gran espesor: f = z/r (M2 p. 9).');
    resultados += componentesGaleria(r);
  }
  if (r.transicion) {
    metodo.push('Transición de dos arcos tangentes según Krochin, Ejemplo 5.3 (SELECCIONADO, verificar). L = |B − ancho del canal|/(2·tan 12,5°) y radio = L/[2·sen(25°)].');
    resultados += `<table>${filas(r.transicion, [['L', 'Longitud de transición', 'm'], ['radio', 'Radio de los arcos', 'm']])}</table>`;
    resultados += tabla('Anchos de transición', ['x (m)', 'Ancho (m)'],
      r.transicion.puntos.map(({ x, ancho }) => [x, ancho]));
  }
  if (r.azud) {
    datos += filas(r.entrada.azud, [['L', 'Longitud neta del azud', 'm'], ['P', 'Altura del azud', 'm'],
      ['Qcrecida', 'Crecida del azud', 'm³/s'], ['dn', 'Tirante aguas abajo', 'm']], true);
    metodo.push('Creager para longitud neta, Krochin, Ejemplos 5.4 y 5.5 (VERIFICADO). Q = C·L·H₀³ᐟ² y H₀ incluye la carga de velocidad de llegada.');
    resultados += `<table>${filas(r.azud, [['H0', 'Carga de energía de crecida H₀', 'm'], ['h', 'Carga sobre la cresta', 'm']])}</table>`;
    if (r.azud.colchon) {
      metodo.push('Colchón de Krochin, ec. 5.16 y Ejemplo 5.5 (VERIFICADO para los tirantes de referencia). Se itera d₁ = q/[k·√(2g·(T₀ − d₁))]. Con d₂ del resalto rectangular se calcula Y = Kc·d₂ − dn. Se repite con T₀ + Y y se usa L = 6,9·(d₂ − d₁), Rocha, ec. 7-95.');
      resultados += tabla('Colchón disipador', ['Pasada', 'T₀ (m)', 'd₁ (m)', 'd₂ (m)', 'Y (m)', 'Longitud (m)'],
        Object.values(r.azud.colchon).map(({ T0, d1, d2, Y, longitud }, i) => [i + 1, T0, d1, d2, Y, longitud]));
    }
  }
  if (r.tipo === 'tirolesa') {
    resultados += tabla('Galería colectora', ['x (m)', 'Q (m³/s)', 'V (m/s)', 'd (m)', 'R (m)', 'S (m/m)'],
      r.galeria.map(({ x, Q, V, d, R, S }) => [x, Q, V, d, R, S]));
    resultados += '<p>En el origen la sección está seca y la pendiente de Manning es indeterminada.</p>';
  }
  const nombre = esc(estructura.nombre);
  const mostrarEsquema = r.tipo !== 'galeria' || r.caso === 'dosCaras';
  return `<h2>Datos de entrada</h2><table>${datos}</table>
    <h2>Método y ecuaciones</h2><div class="eq">${metodo.map((texto) => `<p>${esc(texto)}</p>`).join('')}</div>
    ${r.tipo === 'tirolesa' || r.azud ? `<p>g = ${formato(G)} m/s²</p>` : ''}
    ${desarrolloToma(r)}
    <h2>Resultados</h2>${resultados}
    ${mostrarEsquema ? `<figure><svg xmlns="http://www.w3.org/2000/svg" width="320" height="130" viewBox="0 0 320 130"
      role="img" aria-label="${nombre}"><title>${nombre}</title>${estructura.dibujo}</svg>
      <figcaption>Esquema sin escala</figcaption></figure>
    ${otraApp ? figuraIsometrica(vista3dToma(r)) : ''}` : ''}`;
}

function controlesToma(r) {
  if (r.tipo === 'tirolesa') return [
    control('Longitud de rejilla · Krochin', r.entrada.L, r.Ldiseno, 'm', r.entrada.L >= r.Ldiseno ? 'Cumple' : 'Aviso', true, 3),
    control('Capacidad en crecida · Krochin', r.Qcap, r.entrada.Qdis, 'm³/s', r.Qcap >= r.entrada.Qdis ? 'Cumple' : 'Aviso', true, 3),
  ];
  if (r.zanja?.fondoFinal != null) return [
    deDetalle(control('Profundidad de zanja · M1 §6.3.1b', r.zanja.fondoFinal, 6, 'm', r.zanja.fondoFinal <= 6 ? 'Cumple' : 'Aviso')),
  ];
  return [];
}

function memoriaTomaHtml(r, meta = {}, opciones = {}) {
  const codigo = meta.codigo || codigoDocumento('TOM', { tipo: r.tipo, ...r.entrada });
  const estructura = r.ok && ESTRUCTURAS[r.tipo];
  const clima = r.cambioClimatico;
  const items = r.coeficientes.map(({ nombre, valor, fuente, estado }) => ({
    dato: nombre, valor: Number(formato(valor)), fuente: estado === 'SELECCIONADO' ? fuente + ' (verificar)' : fuente, estado,
  }));
  return documentoCanal('tomas', r, { titulo: 'Memoria de obra de toma', subtitulo: estructura ? estructura.nombre : 'Captación de agua',
      codigo, meta: { ...meta, proyecto: meta.proyecto || 'Captación de agua' },
    app: opciones.app,
    css: `figure{margin:12px 0 0;border:1px solid #C5D1CF;text-align:center}
    svg{display:block;margin:auto;max-width:100%}
    figcaption{font-size:9pt;padding-bottom:4px}
    caption{text-align:left;font-weight:700;margin-top:8px}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? estructura.resultados.filter(([k]) => Number.isFinite(r[k])).slice(-4).map(([k, nombre, u]) => [nombre, ['n','barrotes'].includes(k) ? num(r[k], 0) : formato(r[k], u), u]) : [],
    controles: r.ok ? opciones.controles ?? controlesToma(r) : [],
    adicionales: r.ok ? `${tablaTrazabilidad(items)}
      ${seccionValidacion('TOM')}
      <p>${esc(r.tipo === 'galeria' && r.caso !== 'dosCaras'
        ? `Método del caso: ${r.metodo.fuente}. Ejemplos de referencia en el Anexo II de M1.` : estructura.validacion)}</p>
      ${r.tipo === 'galeria' ? '<h3>Fuentes</h3><ul><li>M1 · OPS/CEPIS/02.61, Manual de diseño de galerías filtrantes, 2002.</li><li>M2 · OPS/CEPIS/03.78, Guía de diseño para galerías filtrantes para pequeñas localidades, 2003.</li></ul>' : ''}
      <h2>Alcance y limitaciones</h2>
      <p>El alcance comprende el cálculo hidráulico. Se excluyen el diseño estructural y la estabilidad del azud.</p>` : '',
    secciones: r.ok ? `${contenido(r, estructura, opciones.app)}
      ${clima ? `<h3>Consideración de cambio climático</h3>
        <p>Reducción adoptada (fcc): ${clima.fcc == null ? 'no considerado' : esc(clima.fcc) + ' %'}</p>
        <p>${esc(clima.referencia)}</p><p>${esc(clima.resultado)}</p>` : ''}
      ${opciones.extra ?? ''}` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  });
}

module.exports = { memoriaTomaHtml };
