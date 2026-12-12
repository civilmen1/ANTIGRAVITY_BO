const { DIAMETROS, ENTRADAS_SIFON } = require('../calc/sifon');
const { ENTRADAS_ALCANTARILLA } = require('../calc/alcantarilla');
const { TIPOS_PERDIDA } = require('../calc/transiciones');
const { ANCHO_MINIMO_MANTENIMIENTO } = require('../calc/criterios');
const { calcularInfiltracion, criterioRevestimientoInfiltracion } = require('../calc/infiltracion');
const {
  SUELOS, espesorMinimoRevestimiento, AVISO_ESPESOR_SIN_FUENTE, AVISO_COBERTURA_HDPE,
} = require('../calc/revestimientos');
const { camposVisibles, opcionesRevestimiento } = require('./formulario');
const { camposResalto, camposRemanso, camposAforo, DIAMETROS_MINIMOS_GALERIA, GARGANTAS, TIPOS_POZA } = require('./herramientas');

// Los límites genéricos acotan la búsqueda, no son criterios de aceptación hidráulica.
const medida = (campo, min, max, paso) => ({ campo, min, max, paso });
const ancho = (campo, max = 50) => medida(campo, 0.05, max, 0.05);
const anchoCanal = (campo) => medida(campo, ANCHO_MINIMO_MANTENIMIENTO, 50, 0.05);
const altura = (campo, max = 20) => medida(campo, 0.01, max, 0.01);
const talud = (campo, min = 0, max = 4) => medida(campo, min, max, 0.25);
const comercial = (campo) => discreta(campo, DIAMETROS.map((d) => String(Number(d.toFixed(6)))));
const discreta = (campo, opciones) => ({ campo, opciones });
const selector = (campo, opciones) => discreta(campo, opciones.map(([valor]) => String(valor)));
const perdida = (opcional = false) => discreta('tipoPerdida', [
  ...(opcional ? [''] : []), ...Object.keys(TIPOS_PERDIDA),
]);
const visibles = (campos, variables) => variables.filter(({ campo }) => campos.includes(campo));

function espesorInfiltracion(d) {
  const canal = Object.fromEntries(['Q0', 'b', 'Z', 'n', 'S'].map((campo) => [
    campo, String(d[campo] ?? '').trim() ? Number(String(d[campo]).replace(',', '.')) : NaN,
  ]));
  const { material, seccion } = criterioRevestimientoInfiltracion({ ...canal, revestimiento: d.revestimiento });
  if (!material) return medida('espesor', 0.05, 1, 0.01);
  const { v } = calcularInfiltracion({ ...canal, L: 0 });
  const minimo = espesorMinimoRevestimiento(material, seccion, v) ?? 0.05;
  // La malla del optimizador parte de cero y debe incluir el mínimo exacto.
  return medida('espesor', minimo, 1, minimo === 0.05 ? 0.01 : minimo);
}

const dimensiones = (d) => [
  anchoCanal('b'), talud('z', d.seccion === 'triangular' ? 0.25 : 0), comercial('D'), altura('p'),
];

const AFORO = {
  orificio: [comercial('diametro'), ancho('ancho'), altura('alto')],
  compuerta: [ancho('b'), altura('a')],
  francis: [ancho('L'), medida('N', 0, 2, 1)],
  // Thomson tiene ángulo fijo de 90° y solo recibe caudal o carga.
  thomson: [],
  parshall: [discreta('W', GARGANTAS)],
  creager: [ancho('L'), altura('P'), medida('N', 0, 20, 1)],
  crestaAncha: [ancho('b'), ancho('Lc'), altura('P')],
  lateral: [altura('P'), ancho('L')],
  lateralVillon: [altura('a'), ancho('L'), talud('taludCresta')],
};

const VARIABLES_DISENO = {
  canal: (d) => {
    const minTalud = d.revestimiento === 'tierra' ? SUELOS[d.suelo]?.zMin : undefined;
    const revestimientos = opcionesRevestimiento(d.seccion)
      .filter(([id]) => d.modo !== 'infiltracion' || id === 'tierra')
      .filter(([id]) => id !== 'tierra' || SUELOS[d.suelo]);
    return [
      ...visibles(camposVisibles(d), [
        ...dimensiones(d).filter(({ campo }) => campo !== 'z'),
        talud('z', minTalud ?? (d.seccion === 'triangular' ? 0.25 : 0)),
        ancho('T'), altura('H'),
      ]),
      selector('revestimiento', revestimientos),
    ];
  },
  remanso: (d) => visibles(camposRemanso(d), dimensiones(d)).map((variable) => ({
    ...variable, nota: 'Remanso: se ajusta la sección del canal; úsalo solo si el canal es de diseño nuevo',
  })),
  infiltracion: (d) => [
    ...(d.revestido === 'si' ? [{
      ...espesorInfiltracion(d),
      visible: (datos) => datos.revestido === 'si',
    }] : []),
    {
      ...discreta('revestido', ['no', 'si']),
      avisoInformativo: (aviso) => aviso === AVISO_ESPESOR_SIN_FUENTE || aviso === AVISO_COBERTURA_HDPE
        || aviso.startsWith('La fórmula impresa usa una sola pared inclinada'),
    },
  ],
  tomas: (d) => ({
    lateral: d.L?.trim() ? [altura('P')] : [],
    tirolesa: [
      ancho('b'), ancho('L'), medida('a', 0.005, 0.20, 0.005), medida('t', 0.005, 0.20, 0.005),
    ],
    galeria: [
      selector('Dmin', [[''], ...DIAMETROS_MINIMOS_GALERIA]), ancho('anchoZanja', 10),
      ...(d.caso === 'hooghoudt' ? [ancho('Dd')] : []),
    ],
  })[d.tipo] ?? [],
  rapidas: (d) => ({
    rapida: [anchoCanal('b'), selector('tipoPoza', TIPOS_POZA)],
    escalonada: [anchoCanal('b'), altura('h', 5), ancho('l', 10)],
    caida: [anchoCanal('b')],
  })[d.tipo] ?? [],
  resalto: (d) => visibles(camposResalto(d), dimensiones(d)),
  caudales: (d) => visibles(camposAforo(d), AFORO[d.tipo] ?? []),
  transiciones: (d) => [anchoCanal('bf'), anchoCanal('bc'), talud('Zc'), ...(d.K?.trim() ? [] : [perdida(true)])],
  // Talud transversal 5–8H:1V y pendiente longitudinal 2–6 %, Villón, cap. 6.
  desarenador: () => [altura('h'), talud('taludFondo', 5, 8), medida('S', 0.02, 0.06, 0.001)],
  puenteCanal: () => [anchoCanal('b'), altura('BL'), perdida()],
  sifon: () => [discreta('D', ['', ...comercial('D').opciones]), selector('Ke', ENTRADAS_SIFON)],
  alcantarilla: () => [
    discreta('transicion', ['tierra', 'concreto']), selector('Ke', ENTRADAS_ALCANTARILLA),
  ],
  // El perfil de salida del lateral se diseña a partir del tirante de esa sección.
  tomaCanal: () => [anchoCanal('lateral.b')],
};

module.exports = { VARIABLES_DISENO };
