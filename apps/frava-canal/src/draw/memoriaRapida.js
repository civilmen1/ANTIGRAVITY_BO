// Memoria hidráulica A4 (HTML para expo-print).
const { vista3dRapida, figuraIsometrica } = require('./vista3d');
const { G } = require('../calc/canal');
const {
  esc, num, fila, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, seccionValidacion, cuadroFirmas, pie,
} = require('./controlDocumento');

const MODELOS = {
  rapida: {
    nombre: 'Rápida lisa rectangular',
    entradas: [
      ['n', 'Manning n'], ['S0', 'Pendiente S₀', 'm/m'], ['longitud', 'Longitud horizontal', 'm'],
      ['cotaInicio', 'Cota de inicio', 'm'], ['dx', 'Paso horizontal dx', 'm'], ['alfa', 'α'],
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
    entradas: [['dz', 'Desnivel dz', 'm']],
    ecuaciones: [
      'D = q²/(g·dz³) = (y꜀/dz)³',
      'y₁ = 0.54·dz·D^0.425, y₂ = 1.66·dz·D^0.27',
      'Ld = 4.30·dz·D^0.27, yp = dz·D^0.22',
    ],
    salidas: [
      ['D', 'Número de caída D'], ['y1', 'Tirante antes del resalto y₁', 'm'],
      ['y2', 'Tirante conjugado y₂', 'm'], ['Ld', 'Longitud de caída Ld', 'm'],
      ['yp', 'Tirante del colchón bajo la lámina yp', 'm'], ['Lj', 'Longitud del resalto Lj', 'm'],
      ['Lt', 'Longitud total de la poza Lt', 'm'], ['escalonFinal', 'Altura del escalón final', 'm'],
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
    return fila(prefijo + nombre, typeof valor === 'number' ? num(valor, 'significativos') : valor, unidad);
  }).join('');
}

function tablaPerfil(perfil) {
  const columnas = [
    ['x', 'x (m)'], ['d', 'd (m)'], ['A', 'A (m²)'], ['P', 'P (m)'], ['R', 'R (m)'],
    ['V', 'V (m/s)'], ['E', 'E (m)'], ['Sf', 'Sf'], ['F', 'F'], ['B%', 'B (%)'],
    ['da', 'da (m)'], ['muro', 'Muro (m)'], ['muroAire', 'Muro aire (m)'],
  ];
  if ('cota' in perfil[0]) columnas.splice(1, 0, ['cota', 'Cota (m)']);
  const encabezados = columnas.map(([, etiqueta]) => `<th scope="col">${etiqueta}</th>`).join('');
  const seleccion = perfil.filter((_, i) => i % 5 === 0 || i === perfil.length - 1);
  const filasPerfil = seleccion.map((f) => `<tr>${columnas.map(([clave]) =>
    `<td class="n">${num(f[clave], clave === 'Sf' ? 4 : 3)}</td>`).join('')}</tr>`).join('');
  return `<table class="perfil"><caption>Perfil hidráulico</caption>
    <thead><tr>${encabezados}</tr></thead><tbody>${filasPerfil}</tbody></table>`;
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

function esquema(r, modelo) {
  const dibujo = r.tipo === 'rapida' && !r.poza
    ? '<path d="M18 37H62L195 101H304" stroke="#14130F"/><path d="M18 24H62Q110 53 195 92H304" stroke="#19769A"/>'
    : modelo.dibujo;
  return `<figure><svg xmlns="http://www.w3.org/2000/svg" width="320" height="130" viewBox="0 0 320 130"
    role="img" aria-label="${esc(modelo.nombre)}"><title>${esc(modelo.nombre)}</title>
    <g fill="none" stroke-width="2">${dibujo}</g></svg><figcaption>Esquema sin escala</figcaption></figure>`;
}

function memoriaRapidaHtml(r, meta = {}) {
  const modelo = MODELOS[r.tipo];
  const ecuacionResalto = r.criterioResalto === 'rocha' ? '6.9·(y₂ − y₁) (Rocha)' : '5·(y₂ − y₁) (Sieñchin)';
  const codigo = meta.codigo || codigoDocumento('RAP', { tipo: r.tipo, ...r.entrada });
  const mensajes = (r.ok ? r.avisos : r.errores).map((mensaje) => `<li>${esc(mensaje)}</li>`).join('');
  const trazabilidad = r.coeficientes.map(({ nombre, valor, fuente, estado }) => ({
    dato: nombre, valor: typeof valor === 'number' ? num(valor, 'significativos') : valor, fuente, estado,
  }));
  const contenido = r.ok ? `
    <h2>1. Datos</h2><table>${filas(r.entrada, [...ENTRADAS, ...modelo.entradas])}</table>
    <h2>2. Método y ecuaciones</h2>
    <div class="eq">q = Q/b, y꜀ = (q²/g)^(1/3), g = ${num(G, 2)} m/s²<br>${modelo.ecuaciones.join('<br>')}
    ${r.tipo === 'caida' ? `<br>Lj = ${ecuacionResalto}, Lt = Ld + Lj, escalón final = y₂/6` : ''}
    ${r.poza ? `<br>${ECUACIONES_POZA[r.poza.tipo]}` : ''}</div>
    <h2>3. Resultados</h2><table>${filas(r, [...SALIDAS, ...modelo.salidas])}</table>
    ${r.tipo === 'rapida' ? tablaPerfil(r.perfil) + tablaPoza(r) : ''}
    ${esquema(r, modelo)}
    ${figuraIsometrica(vista3dRapida(r))}
    <h2>4. Verificaciones</h2>${mensajes ? `<ul>${mensajes}</ul>` : '<p>Cálculo completado.</p>'}
    ${tablaTrazabilidad(trazabilidad)}
    ${seccionValidacion('RAP')}
    <h2>7. Alcance y limitaciones</h2>
    <p>El alcance se limita al cálculo hidráulico. El diseño estructural, la subpresión y la socavación quedan fuera del cálculo.
      El disipador de impacto (VI) queda pendiente de fuente.</p>
    ${cuadroFirmas(meta)}` : `<h2>Errores</h2><ul>${mensajes}</ul>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Memoria de rápida y caída</title><style>
    ${CSS_BASE}
    figure{margin:12px 0;text-align:center}
    svg{display:block;width:100%;height:130px}
    figure[style] svg{height:auto;width:auto;max-width:100%;margin:auto}
    .perfil{font-size:8pt}
    .perfil th,.perfil td{padding:2px}
    caption{font-weight:700;text-align:left;margin-top:8px}
  </style></head><body>
    ${cabecera({ titulo: 'Memoria de rápida y caída', subtitulo: modelo?.nombre ?? '', codigo, meta })}
    ${contenido}
    ${pie(codigo, meta)}
  </body></html>`;
}

module.exports = { memoriaRapidaHtml };
