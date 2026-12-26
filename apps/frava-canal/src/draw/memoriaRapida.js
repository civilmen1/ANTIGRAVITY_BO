const { desarrolloRapida } = require('./desarrolloRapida');
// Memoria hidráulica A4 (HTML para expo-print).
const { vista3dRapida, figuraIsometrica } = require('./vista3d');
const { G } = require('../calc/canal');
const { control,
  esc, num, fila, documentoHtml, codigoDocumento, tablaTrazabilidad, seccionValidacion,
} = require('./controlDocumento');

const MODELOS = {
  rapida: {
    nombre: 'Rápida lisa rectangular',
    entradas: [
      ['n', 'Manning n'], ['S0', 'Pendiente S₀', 'm/m'], ['longitud', 'Longitud horizontal', 'm'],
      ['cotaInicio', 'Cota de inicio', 'm'], ['cotaFinRapida', 'Cota al final de la rápida', 'm'],
      ['cotaCanalAbajo', 'Cota del canal aguas abajo', 'm'], ['criterioColchon', 'Criterio de longitud del colchón'], ['dx', 'Paso horizontal dx', 'm'], ['alfa', 'α'],
      ['y0', 'Tirante inicial y₀', 'm'], ['tipoPoza', 'Poza solicitada'], ['criterioBLPoza', 'Criterio de bordo libre de poza'], ['dn', 'Tirante aguas abajo dn', 'm'],
    ],
    ecuaciones: [
      'θ = atan(S₀)',
      'E = d·cosθ + α·V²/(2g), Sf = (n·V/R^(2/3))²',
      'E₁ + S₀·Δx = E₂ + (Sf₁ + Sf₂)·Δx/2 (paso estándar por bisección)',
      'B% = 10·√max(0, 0.2·V²/(g·R) − 1), da = d·(1 + B%/100)',
      'Muro(t) = t + 0.60 + 0.037·V·t^(1/3), con t = d o da',
      'y₂/y₁ = (√(1 + 8·F₁²) − 1)/2 (Bélanger)',
    ],
    salidas: [
      ['caida', 'Caída de la solera', 'm'], ['y1', 'Tirante al pie y₁', 'm'],
      ['V1', 'Velocidad al pie V₁', 'm/s'], ['F1', 'Froude al pie F₁'],
      ['y2', 'Tirante conjugado y₂', 'm'], ['deltaZ', 'Profundización ΔZ', 'm'],
    ],
    dibujo: '<path d="M18 37H62L195 101H283V92H304" stroke="#14130F"/><path d="M18 24H62Q110 53 195 92Q219 67 247 70H304" stroke="#19769A"/>',
  },
  escalonada: {
    nombre: 'Rápida escalonada',
    entradas: [
      ['h', 'Altura del escalón h', 'm'], ['l', 'Huella del escalón l', 'm'], ['alturaTotal', 'Altura total', 'm'],
      ['ce', 'Concentración de aire ce'], ['fe', 'Factor de fricción fe'], ['factorMuro', 'Factor de muro'],
    ],
    ecuaciones: [
      'θ = atan(h/l), ks = h·cosθ, dc,onset = h·(1.057 − 0.465·h/l)',
      'F* = q/√(g·sinθ·ks³)',
      'LI = 9.719·sinθ^0.0796·F*^0.713·ks, di = 0.4034·sinθ^(−0.04)·F*^0.592·ks',
      'do = (fe·q²/(8·g·sinθ))^(1/3), y₉₀ = do/(1 − ce), V = q/do',
      'Muro = factorMuro·y₉₀, Hres = do·cosθ + V²/(2g)',
    ],
    salidas: [
      ['ks', 'Rugosidad del escalón ks', 'm'], ['dc_onset', 'Umbral del flujo rasante', 'm'], ['regimen', 'Régimen'],
      ['Fstar', 'Froude de rugosidad F*'], ['LI', 'Distancia al inicio de aireación LI', 'm'],
      ['di', 'Tirante al inicio de aireación di', 'm'], ['longitudInclinada', 'Longitud inclinada', 'm'],
      ['do', 'Tirante de agua clara do', 'm'], ['y90', 'Tirante aireado y₉₀', 'm'],
      ['V', 'Velocidad V', 'm/s'], ['muro', 'Altura de muro', 'm'], ['Hres', 'Energía residual Hres', 'm'],
    ],
    dibujo: '<path d="M18 37H72V52H108V67H144V82H180V97H216V112H304" stroke="#14130F"/><path d="M18 24H72L239 101H304" stroke="#19769A"/>',
  },
  caida: {
    nombre: 'Caída vertical',
    entradas: [['dz', 'Desnivel dz', 'm'], ['tiranteAbajo', 'Tirante aguas abajo', 'm']],
    ecuaciones: [
      'D = q²/(g·dz³) = (y꜀/dz)³',
      'y₁ = 0.54·dz·D^0.425, y₂ = 1.66·dz·D^0.27',
      'Ld = 4.30·dz·D^0.27, yp = dz·D^0.22',
    ],
    salidas: [
      ['D', 'Número de caída D'], ['y1', 'Tirante antes del resalto y₁', 'm'],
      ['y2', 'Tirante conjugado y₂', 'm'], ['Ld', 'Longitud de caída Ld', 'm'],
      ['yp', 'Tirante del colchón bajo la lámina yp', 'm'], ['Lj', 'Longitud del resalto Lj', 'm'],
      ['Lt', 'Longitud total de la poza Lt', 'm'], ['escalonFinal', 'Altura del escalón final (opcional según Villón, fig. 4.2)', 'm'],
    ],
    dibujo: '<path d="M18 42H104V108H268V99H304" stroke="#14130F"/><path d="M18 27H104Q153 27 188 98Q206 76 239 76H304" stroke="#19769A"/>',
  },
};

const ENTRADAS = [['Q', 'Caudal Q', 'm³/s'], ['b', 'Ancho b', 'm']];
const SALIDAS = [['q', 'Caudal unitario q', 'm³/s/m'], ['yc', 'Tirante crítico y꜀', 'm']];
const DIMENSIONES = [
  ['cantidad', 'Cantidad'], ['altura', 'Altura', 'm'], ['ancho', 'Ancho', 'm'],
  ['anchoMaximo', 'Ancho máximo', 'm'], ['separacion', 'Separación', 'm'], ['retiroPared', 'Retiro de la pared', 'm'],
  ['posicion', 'Distancia desde la entrada', 'm'], ['corona', 'Corona', 'm'], ['talud', 'Talud'],
];
const ECUACIONES_POZA = {
  SAF: 'LB = 4.5·y₂/F₁^0.76. El factor del tirante requerido es 1.10 − F₁²/120 hasta F₁ = 5.5, ' +
    '0.85 hasta F₁ = 11 y 1.00 − F₁²/800 para valores mayores.',
  'USBR II': 'LB = (LB/y₂)·y₂, con LB/y₂ interpolado de la tabla. Tirante requerido = 1.05·y₂.',
  'USBR III': 'L_III = (L_III/y₂)·y₂, interpolada en EM-25, fig. 12. Tirante requerido = y₂. ' +
    'Kamel propone como alternativa conservadora L = y₂·[2.4 + 0.073·(F₁ − 4.5)] y 2.8·y₂ para F₁ > 10.',
  'USBR IV': 'LB = 6.9·(y₂ − y₁). Tirante adoptado = 1.10·y₂ dentro del intervalo 1.05–1.10·y₂.',
};

function filas(datos, campos, prefijo = '') {
  return campos.filter(([clave]) => datos[clave] != null).map(([clave, nombre, unidad]) => {
    const valor = datos[clave];
    return fila(prefijo + nombre, typeof valor === 'number' ? num(valor, clave === 'cantidad' ? 0 : unidad === 'm' ? 3 : 4) : valor, unidad);
  }).join('');
}

function tablaPerfil(perfil) {
  const columnas = [
    ['x', 'x (m)'], ['d', 'd (m)'], ['A', 'A (m²)'], ['P', 'P (m)'], ['R', 'R (m)'],
    ['V', 'V (m/s)'], ['E', 'E (m)'], ['Sf', 'Sf'], ['F', 'F'], ['B%', 'B (%)'],
    ['da', 'da (m)'], ['muro', 'Muro (m)'], ['muroAire', 'Muro aire (m)'],
  ];
  if ('T' in perfil[0]) columnas.splice(3, 0, ['T', 'T (m)']);
  if ('cota' in perfil[0]) columnas.splice(1, 0, ['cota', 'Cota (m)']);
  const seleccion = perfil.filter((_, i) => i % 5 === 0 || i === perfil.length - 1);
  return tablaNumerica('Perfil hidráulico', seleccion, columnas);
}

function tablaNumerica(titulo, datos, columnas) {
  const encabezados = columnas.map(([, etiqueta]) => `<th scope="col">${etiqueta}</th>`).join('');
  const cuerpo = datos.map((f) => `<tr>${columnas.map(([clave]) =>
    `<td class="n">${num(f[clave], clave === 'Sf' ? 4 : 3)}</td>`).join('')}</tr>`).join('');
  return `<table class="perfil"><caption>${titulo}</caption>
    <thead><tr>${encabezados}</tr></thead><tbody>${cuerpo}</tbody></table>`;
}

function tablaTransiciones(r) {
  const { canalNormal, transiciones } = r;
  if (!canalNormal || !transiciones) return '';
  const paginas = r.tipo === 'caida' ? 'p. 68' : 'pp. 45 y 56';
  return `<table><caption>Canal aguas arriba y aguas abajo</caption>
    ${filas(r.entrada.canal, [['b', 'Ancho de solera', 'm'], ['z', 'Talud'], ['n', 'Manning n'], ['S', 'Pendiente', 'm/m']])}
    ${filas(canalNormal, [['yn', 'Tirante normal', 'm'], ['vn', 'Velocidad normal', 'm/s'],
    ['En', 'Energía específica', 'm'], ['Tn', 'Ancho del espejo', 'm']])}
    </table>
    <p>L = (Tn − b)/(2·tan 22.5°), Villón, ${paginas}.</p>
    <table><caption>Transiciones rectas</caption>
    ${filas({ entrada: transiciones.entrada.L, salida: transiciones.salida.L },
    [['entrada', 'Longitud de entrada', 'm'], ['salida', 'Longitud de salida', 'm']])}</table>`;
}

function seccionVillon(r) {
  const { colchon } = r;
  const resultados = colchon ? `
    <p>${r.entrada.z > 0 ? 'EGL₀ = cota al pie + E del perfil trapezoidal. En la poza rectangular, ' : ''}E(y) = y + (q/y)²/(2g). Curva I: cota = EGL₀ − E(y₁).
      Curva II: cota = EGLn − E(y₂). La intersección fija la elevación del colchón.</p>
    <table>${filas(colchon, [
      ['EGL0', 'Gradiente al fin de la rápida EGL₀', 'm'], ['EGLn', 'Gradiente aguas abajo EGLn', 'm'],
      ['y1', 'Tirante de entrada y₁', 'm'], ['y2', 'Tirante conjugado y₂', 'm'],
      ['elevColchon', 'Elevación del colchón', 'm'], ['h', 'Profundidad respecto al canal h', 'm'],
      ['longitudTrayectoria', 'Longitud horizontal de la trayectoria', 'm'],
      ['longitudSienchin', 'Longitud de Sieñchin, 5·(y₂ − y₁)', 'm'],
    ])}
    ${fila('Longitud USBR / SAF', colchon.longitudUSBR == null ? 'Sin poza aplicable' : num(colchon.longitudUSBR, 3), 'm')}
    ${fila('Criterio de longitud adoptado', colchon.criterioColchon === 'sienchin' ? 'Sieñchin' : 'USBR / SAF')}
    ${filas(colchon, [['longitud', 'Longitud adoptada del colchón', 'm']])}
    ${filas(r, [['deltaZ', 'ΔZ por criterio de tirantes USBR / SAF', 'm']])}</table>
    ${tablaNumerica('Curvas de energía', colchon.tablaCurvas,
    [['y1', 'y₁ (m)'], ['y2', 'y₂ (m)'], ['elevI', 'Curva I (m)'], ['elevII', 'Curva II (m)']])}
    <p>y(x) = −[x·S₀ + g·x²·(1 + S₀²)/(4.5·v²)]. Se usa la velocidad al final de la rápida.</p>
    ${tablaNumerica('Trayectoria parabólica', colchon.trayectoria, [['x', 'x (m)'], ['y', 'y (m)'], ['cota', 'Cota (m)']])}` : '';
  return `${tablaTransiciones(r)}
    ${colchon ? '<h3>Colchón según Villón (curvas I y II)</h3>' : ''}
    ${resultados}
    <h3>Notas de Villón, capítulo 3</h3>
    <p>El perfil por paso estándar usa d·cos θ. Las curvas de Villón emplean y vertical en la energía.
      ${r.entrada.z > 0 ? 'La energía al pie se toma del perfil trapezoidal.' : 'Con pendientes pequeñas la diferencia es despreciable.'}</p>
    <p>La p. 48 imprime √y en el bordo libre, probablemente por errata. Se conserva la raíz cúbica ∛d del criterio USBR.
      La p. 54 deja el talud de salida como «Z = ?», sin valor de diseño.</p>
    <p>Las figuras 3.2 y 3.7 están impresas giradas. Los valores de la fig. 3.7 son lecturas gráficas.
      El ejemplo de la p. 63 omite la rugosidad de la rápida y deja sin precisar si los 106 m se miden
      en horizontal o sobre la pendiente.</p>`;
}

function tablaPoza(r) {
  const seleccion = [
    fila('Pozas aplicables', r.pozasAplicables.join(', ') || '—'),
    fila('Recomendación', r.pozaRecomendada ?? '—'),
  ];
  const { poza } = r;
  if (poza) {
    seleccion.push(fila('Poza adoptada', poza.tipo), filas(poza, [
      poza.tipo === 'USBR III' ? ['longitud', 'Longitud L_III', 'm'] : ['LB', 'Longitud LB', 'm'],
      ['relacionLongitud', poza.tipo === 'USBR III' ? 'L_III/y₂' : 'LB/y₂'],
      ['tiranteRequerido', 'Tirante requerido aguas abajo', 'm'], ['bordo', 'Bordo libre', 'm'],
    ]));
    for (const [clave, nombre] of [['bloques', 'Bloques'], ['dentellones', 'Dentellones'], ['amortiguadores', 'Amortiguadores'], ['umbral', 'Umbral']]) {
      const dimensiones = clave === 'amortiguadores'
        ? DIMENSIONES.map((campo) => campo[0] === 'posicion' ? ['posicion', 'Distancia desde la cara aguas abajo de los bloques de entrada', 'm'] : campo)
        : DIMENSIONES;
      if (poza[clave]) seleccion.push(filas(poza[clave], dimensiones, `${nombre} · `));
    }
  }
  return `<table><caption>Poza al pie</caption>${seleccion.join('')}</table>`;
}

function tablaObstaculos(obstaculos) {
  if (!obstaculos) return '';
  return `<table><caption>Caída con obstáculos (USBR, Villón, p. 72)</caption>
    ${filas(obstaculos, [
      ['Lmin', 'Longitud mínima de la poza (Ld + 2.55·yc)', 'm'],
      ['Lob', 'Ubicación de los obstáculos (Ld + 0.8·yc)', 'm'],
      ['y2min', 'Tirante aguas abajo mínimo (2.15·yc)', 'm'],
      ['altura', 'Altura de los obstáculos (0.8·yc)', 'm'],
      ['ancho', 'Ancho de los obstáculos (0.4·yc)', 'm'],
      ['espaciamiento', 'Espaciamiento (0.4·yc)', 'm'],
      ['umbralFinal', 'Altura del umbral final USBR (0.4·yc)', 'm'],
    ])}</table>`;
}

function esquema(r, modelo) {
  const dibujo = r.tipo === 'rapida' && !r.poza
    ? '<path d="M18 37H62L195 101H304" stroke="#14130F"/><path d="M18 24H62Q110 53 195 92H304" stroke="#19769A"/>'
    : modelo.dibujo;
  return `<figure><svg xmlns="http://www.w3.org/2000/svg" width="320" height="130" viewBox="0 0 320 130"
    role="img" aria-label="${esc(modelo.nombre)}"><title>${esc(modelo.nombre)}</title>
    <g fill="none" stroke-width="2">${dibujo}</g></svg><figcaption>Esquema sin escala</figcaption></figure>`;
}

function memoriaRapidaHtml(r, meta = {}) {
  const trapezoidal = r.tipo === 'rapida' && r.entrada.z > 0;
  const modelo = MODELOS[r.tipo];
  const nombre = trapezoidal ? 'Rápida lisa trapezoidal' : modelo.nombre;
  const ecuacionResalto = r.criterioResalto === 'rocha' ? '6.9·(y₂ − y₁) (Rocha)' : '5·(y₂ − y₁) (Sieñchin)';
  const codigo = meta.codigo || codigoDocumento('RAP', { tipo: r.tipo, ...r.entrada });
  const mensajes = (r.ok ? r.avisos : r.errores).map((mensaje) => `<li>${esc(mensaje)}</li>`).join('');
  const trazabilidad = r.coeficientes.map(({ nombre, valor, fuente, estado }) => ({
    dato: nombre, valor: typeof valor === 'number' ? num(valor, 4) : valor, fuente, estado,
  }));
  const contenido = r.ok ? `
    <h2>Datos de entrada</h2><table>${filas(r.entrada, [...ENTRADAS, ...(trapezoidal ? [['z', 'Talud de la rápida (H:V)']] : []), ...modelo.entradas])}</table>
    <h2>Método y ecuaciones</h2>
    <div class="eq">q = Q/b, ${trapezoidal ? 'y꜀ por bisección de Q²·T/(g·A³) = 1, con A = d·(b + z·d), T = b + 2·z·d y P = b + 2·d·√(1 + z²),' : 'y꜀ = (q²/g)^(1/3),'} g = ${num(G, 2)} m/s²<br>${modelo.ecuaciones.join('<br>')}
    ${r.tipo === 'caida' ? `<br>Lj = ${ecuacionResalto}, Lt = Ld + Lj, escalón final = y₂/6` : ''}
    ${trapezoidal ? '<br>La poza y el colchón tienen sección rectangular de ancho b.' : ''}
    ${r.poza ? `<br>${ECUACIONES_POZA[r.poza.tipo]}` : ''}</div>
    ${desarrolloRapida(r)}
    <h2>Resultados</h2><table>${filas(r, [...SALIDAS, ...modelo.salidas])}</table>
    ${r.tipo === 'rapida' ? tablaPerfil(r.perfil) + tablaPoza(r) + seccionVillon(r) : ''}
    ${r.tipo === 'caida' ? tablaTransiciones(r) + tablaObstaculos(r.obstaculos) : ''}
    ${esquema(r, modelo)}
    ${figuraIsometrica(vista3dRapida(r))}` : `<h2>Errores</h2><ul>${mensajes}</ul>`;

  return documentoHtml({ titulo: 'Memoria de rápida y caída', subtitulo: nombre, codigo, meta,
    css: `figure{margin:12px 0;text-align:center}
    svg{display:block;width:100%;height:130px}
    figure[style] svg{height:auto;width:auto;max-width:100%;margin:auto}
    .perfil{font-size:8pt}
    .perfil th,.perfil td{padding:2px}
    caption{font-weight:700;text-align:left;margin-top:8px}`,
    avisos: r.avisos.map(a => a.replace('muroAire', 'El muro con aire')),
    valido: r.ok,
    controles: r.poza && r.entrada.dn != null ? [control('Tirante aguas abajo · ' + r.poza.tipo,
      r.entrada.dn, r.poza.tiranteRequerido, 'm', r.deltaZ > 0 ? 'Aviso' : 'Cumple', true, 3)] : [],
    resumen: r.ok ? [...SALIDAS, ...modelo.salidas].filter(([k]) => Number.isFinite(r[k])).slice(0, 4).map(([k, nombre, u]) => [nombre, num(r[k]), u]) : [],
    adicionales: r.ok ? `${tablaTrazabilidad(trazabilidad)}
    ${seccionValidacion('RAP')}
    <h2>Alcance y limitaciones</h2>
    <p>El alcance se limita al cálculo hidráulico. El diseño estructural, la subpresión y la socavación quedan fuera del cálculo.
      El disipador de impacto (VI) queda pendiente de fuente.</p>` : '',
    secciones: contenido,
  });
}

module.exports = { memoriaRapidaHtml };
