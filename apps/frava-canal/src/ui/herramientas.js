const { pendienteAmm } = require('../calc/canal');
const { calcularResalto } = require('../calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../calc/remanso');
const { calcularAforo, disenarParshall, resolverCarga, resolverAbertura, resolverLongitud } = require('../calc/aforos');
const { calcularToma, CASOS_GALERIA } = require('../calc/tomas');
const { calcularRapida, calcularEscalonada, calcularCaidaVertical } = require('../calc/rapidas');
const { camposVisibles } = require('./formulario');

const { OBRAS } = require('./menu');

const HERRAMIENTAS = OBRAS.map(({ id, titulo }) => [id, titulo]);
const INICIAL_RESALTO = {
  seccion: 'rectangular', b: '2', z: '1.5', D: '3', p: '1', Q: '5',
  conocido: 'y1', y1: '0.40', y2: '1.60',
};
const INICIAL_REMANSO = {
  seccion: 'trapezoidal', b: '2', z: '1.5', D: '3', Q: '5', n: '0.015',
  S0: '0.001', unidadPendiente: 'm/m', metodo: 'directo', y1: '2.5', y2: '1.3',
  dx: '-25', tramos: '20',
};
const INICIAL_AFORO = {
  tipo: 'francis', modo: 'Q', L: '1', N: '0', h: '0.20', Q: '0.16457',
  forma: 'circular', diametro: '0.20', ancho: '0.20', alto: '0.20', Cd: '0.61',
  b: '1', y1: '1', a: '0.20', Cc: '0.61', W: "1'", Ha: '0.20', Hb: '',
  Qmin: '', z: '1.5', S: '0.0005', n: '0.013', H: '1.20', St: '', E1: '100.00',
  Lc: '1', B: '2', Q1: '2', P: '', Hd: '', h2: '', C: '', Kp: '', Ka: '', Cm: '',
};
const INICIAL_POR_TIPO = {
  creager: { ...INICIAL_AFORO, tipo: 'creager', L: '10', h: '1' },
  crestaAncha: { ...INICIAL_AFORO, tipo: 'crestaAncha', b: '2', h: '0.30', Cd: '' },
  lateral: { ...INICIAL_AFORO, tipo: 'lateral', P: '0.5' },
  lateralVillon: {
    tipo: 'lateralVillon', modo: 'Q', regimen: 'subcritico', b: '2', z: '1', n: '0.015', S: '0.001',
    a: '0.85', Q0: '', y0: '', y1: '1.05', Q1: '', L: '6', Qv: '0.755400',
    coeficienteM: 'teorica', mUsuario: '', taludCresta: '', dL: '',
  },
};

const TIPOS_TOMA = [
  ['lateral', 'Lateral con azud'], ['tirolesa', 'Tirolesa'], ['galeria', 'Galería filtrante'],
];
const TIPOS_CAPTACION = Object.entries(CASOS_GALERIA).map(([caso, [nombre]]) => [caso, nombre]);
const DIAMETROS_MINIMOS_GALERIA = [['0.15', '0,15 m'], ['0.20', '0,20 m']];
const CAMPOS_COMUNES_GALERIA = ['K', 'Lgaleria', 'Qdis', 'S', 'n', 'Dmin', 'Ve', 'NEestiaje', 'anchoZanja', 'D85acuifero'];
const CAMPOS_ADICIONALES_GALERIA = {
  dosCaras: ['R'], unaCara: ['R'], lecho: ['b'], moodyRibbens: ['pd', 't', 'porosidad'],
};
const TIPOS_RAPIDA = [
  ['rapida', 'Rápida lisa'], ['escalonada', 'Escalonada'], ['caida', 'Caída vertical'],
];
const CRITERIOS_BL_POZA = [['canal', 'Criterio de canal'], ['presa', 'USBR presas (1.5 m)']];
const CRITERIOS_RESALTO = [['sienchin', 'Sieñchin 5(y₂ − y₁)'], ['rocha', 'Rocha 6.9(y₂ − y₁)']];
const CRITERIOS_COLCHON = [['sienchin', 'Sieñchin 5(y₂ − y₁)'], ['usbr', 'USBR / SAF']];
const TIPOS_POZA = [['', 'Automática'], ['SAF', 'SAF'], ['USBR II', 'USBR II'], ['USBR III', 'USBR III'], ['USBR IV', 'USBR IV']];
const INICIAL_TOMA_POR_TIPO = {
  lateral: {
    tipo: 'lateral', Q: '2.8', H: '1', Z: '0.10', M: '2.037', K: '0.85',
    Vr: '0.218', Vc: '1', anchoCanal: '1.3', fcc: '', L: '40', P: '3', Qcrecida: '400', dn: '2.5',
  },
  tirolesa: {
    tipo: 'tirolesa', a: '0.02', t: '0.0254', alfa: '20', mu: '0.62',
    b: '5', L: '0.30', Qmax: '0.15', Brio: '5', Qdis: '0.20', fcc: '',
  },
  galeria: { tipo: 'galeria', caso: 'dosCaras', K: '0.001', H: '4', h: '1', R: '50', Lgaleria: '20', fcc: '' },
};
const INICIAL_RAPIDA_POR_TIPO = {
  rapida: {
    tipo: 'rapida', Q: '4.46', b: '2.5', z: '', n: '0.015', S0: '0.27', y0: '0.69',
    dx: '0.7164', longitud: '15.7608', tipoPoza: '', criterioBLPoza: 'canal', dn: '',
    bCanal: '', zCanal: '', nCanal: '', SCanal: '',
    cotaInicio: '', cotaFinRapida: '', cotaCanalAbajo: '', criterioColchon: 'sienchin',
  },
  escalonada: { tipo: 'escalonada', Q: '0.20583255', b: '0.6', h: '0.5', l: '0.6667', alturaTotal: '' },
  caida: {
    tipo: 'caida', Q: '1', b: '1', dz: '2', criterioResalto: 'sienchin',
    bCanal: '', zCanal: '', nCanal: '', SCanal: '', obstaculos: 'no', tiranteAbajo: '',
  },
};
const CAMPOS_AZUD = ['L', 'P', 'Qcrecida', 'dn'];
const OPCIONALES_TOMA = {
  lateral: ['K', 'Vr', 'Vc', 'anchoCanal'],
  tirolesa: ['alfa', 'mu'],
  galeria: [...CAMPOS_COMUNES_GALERIA.slice(1), 'R', 'b', 'pd', 'z', 'a', 't', 's', 'tEquilibrio', 'porosidad'],
};
const CAMPOS_CANAL_RAPIDA = { b: 'bCanal', z: 'zCanal', n: 'nCanal', S: 'SCanal' };
const OPCIONES_RAPIDA = ['tipoPoza', 'criterioBLPoza', 'criterioColchon'];
const OPCIONALES_RAPIDA = {
  rapida: ['b', 'z', 'y0', 'dx', 'dn', 'cotaInicio', 'cotaFinRapida', 'cotaCanalAbajo'],
  escalonada: ['alturaTotal'],
  caida: ['b'],
};

const GARGANTAS = ['3"', '6"', '9"', "1'", "1.5'", "2'", "3'", "4'", "5'", "6'", "7'", "8'"];
const TIPOS_AFORO = [
  ['orificio', 'Orificio'], ['compuerta', 'Compuerta'], ['francis', 'Vertedero Francis'],
  ['thomson', 'Vertedero triangular Thomson'], ['parshall', 'Parshall'],
  ['creager', 'Vertedero Creager'], ['crestaAncha', 'Vertedero de cresta ancha'],
  ['lateral', 'Vertedero lateral'], ['lateralVillon', 'Vertedero lateral (Villón)'],
];
const COEFICIENTES_M_VILLON = [['teorica', 'Teórica'], ['bazin', 'Bazin'], ['usuario', 'Valor propio']];
const OPCIONALES_VILLON = ['a', 'y0', 'y1', 'Q1', 'taludCresta', 'dL'];
const CAMPOS_AFORO = {
  orificio: ['Cd'], compuerta: ['b', 'y1', 'Cc'], francis: ['L', 'N'], thomson: [], parshall: ['W', 'Hb'],
  creager: ['L', 'P', 'Hd', 'N', 'Kp', 'Ka', 'C'],
  crestaAncha: ['b', 'Lc', 'P', 'h2', 'Cd'],
  lateral: ['B', 'P', 'Q1', 'y1', 'Cm'],
};
const OPCIONALES_AFORO = ['Qmin', 'St', 'E1', 'Hb', 'P', 'Hd', 'h2', 'Cd', 'Cm', 'C', 'Kp', 'Ka'];
const VARIABLES_AFORO = { compuerta: 'a', parshall: 'Ha', lateral: 'L' };
const num = (texto) => String(texto ?? '').trim() === '' ? NaN : Number(String(texto).replace(',', '.'));
const numeros = (datos, claves) => Object.fromEntries(claves.map((clave) => [clave, num(datos[clave])]));
const dimensiones = (seccion) => camposVisibles({ seccion, modo: 'fijo', revestimiento: 'geomembrana' });

function camposResalto(d) {
  return ['Q', ...dimensiones(d.seccion), d.conocido];
}

function camposRemanso(d) {
  return ['Q', 'n', 'S0', ...dimensiones(d.seccion).filter((campo) => campo !== 'p'),
    'y1', d.metodo === 'directo' ? 'y2' : 'dx', 'tramos'];
}

function camposAforo(d) {
  if (d.tipo === 'lateralVillon') {
    const control = d.regimen === 'supercritico' ? ['Q0', 'y0'] : ['y1', 'Q1'];
    return ['regimen', 'b', 'z', 'n', 'S', 'a', ...control, 'taludCresta', 'dL', 'coeficienteM',
      ...(d.coeficienteM === 'usuario' ? ['mUsuario'] : []), d.modo === 'Q' ? 'L' : 'Qv'];
  }
  if (d.tipo === 'parshall' && d.modo === 'diseno') return ['Q', 'Qmin', 'b', 'z', 'S', 'n', 'H', 'St', 'E1'];
  if (!Object.hasOwn(CAMPOS_AFORO, d.tipo)) return [];
  const forma = d.tipo === 'orificio'
    ? ['forma', ...(d.forma === 'circular' ? ['diametro'] : ['ancho', 'alto'])]
    : [];
  const variable = VARIABLES_AFORO[d.tipo] ?? 'h';
  return [...forma, ...CAMPOS_AFORO[d.tipo], d.modo === 'Q' ? variable : 'Q'];
}

function entradaResalto(d) {
  return {
    seccion: d.seccion, dims: numeros(d, dimensiones(d.seccion)),
    ...numeros(d, ['Q', d.conocido]),
  };
}

function entradaRemanso(d) {
  return {
    seccion: d.seccion, dims: numeros(d, dimensiones(d.seccion).filter((campo) => campo !== 'p')),
    ...numeros(d, ['Q', 'n', 'y1', 'tramos', d.metodo === 'directo' ? 'y2' : 'dx']),
    S0: pendienteAmm(num(d.S0), d.unidadPendiente),
  };
}

function entradaAforo(d) {
  const entrada = { tipo: d.tipo };
  for (const campo of camposAforo(d)) {
    const opcional = d.tipo === 'lateralVillon' ? OPCIONALES_VILLON.includes(campo)
      : OPCIONALES_AFORO.includes(campo) && !(d.tipo === 'lateral' && campo === 'P');
    if (opcional && !String(d[campo] ?? '').trim()) continue;
    if (campo === 'forma') entrada.forma = d.forma;
    else if (campo === 'regimen') entrada.regimen = d.regimen ?? 'subcritico';
    else if (campo === 'coeficienteM') {
      if (d.coeficienteM !== 'usuario') entrada.coeficienteM = d.coeficienteM;
    } else if (campo === 'mUsuario') entrada.coeficienteM = num(d.mUsuario);
    else if (campo === 'W') {
      const rotulo = String(d.W);
      entrada.W = GARGANTAS.includes(rotulo)
        ? num(rotulo.slice(0, -1)) * 0.3048 / (rotulo.endsWith('"') ? 12 : 1)
        : NaN;
    } else {
      entrada[campo] = num(d[campo]);
    }
  }
  return entrada;
}

function calcularResaltoUI(d) {
  return calcularResalto(entradaResalto(d));
}

function calcularRemansoUI(d) {
  if (d.seccion === 'parabolica') {
    return { ok: false, errores: ['El método de remanso no admite la sección parabólica.'] };
  }
  try {
    const metodo = d.metodo === 'directo' ? metodoDirecto : metodoTramosFijos;
    return { ok: true, errores: [], ...metodo(entradaRemanso(d)) };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ok: false, errores: [error.message] };
  }
}

function calcularAforoUI(d) {
  const entrada = entradaAforo(d);
  if (d.tipo === 'parshall' && d.modo === 'diseno') return disenarParshall(entrada);
  if (d.modo === 'Q') return calcularAforo(entrada);
  if (['lateral', 'lateralVillon'].includes(d.tipo) && d.modo === 'L') return resolverLongitud(entrada);
  if (d.tipo === 'compuerta') return resolverAbertura(entrada);
  return resolverCarga(entrada);
}

const camposPorTipo = (d, iniciales) => Object.hasOwn(iniciales, d.tipo)
  ? Object.keys(iniciales[d.tipo]).filter((clave) => clave !== 'tipo') : [];
// Tomas.js aún presenta los campos del ejemplo bilateral.
const camposToma = (d) => camposPorTipo(d, INICIAL_TOMA_POR_TIPO).filter((clave) => clave !== 'caso');

function camposGaleria(d) {
  const caso = d.caso ?? 'dosCaras';
  const campos = [...(CASOS_GALERIA[caso]?.[3] ?? []), ...(CAMPOS_ADICIONALES_GALERIA[caso] ?? [])];
  if (campos.includes('R') && !tieneDato(d.R)) campos.push('s', 'tEquilibrio', 'porosidad');
  if (caso === 'moodyRibbens' && !tieneDato(d.pd)) campos.push('z', 'a');
  return ['K', ...campos, ...CAMPOS_COMUNES_GALERIA.slice(1), 'fcc'];
}
// La pantalla mantiene su propio catálogo de etiquetas para los campos visibles.
const camposRapida = (d) => camposPorTipo(d, INICIAL_RAPIDA_POR_TIPO)
  .filter((clave) => !['criterioResalto', 'obstaculos', 'tiranteAbajo', 'z'].includes(clave));
const tieneDato = (texto) => String(texto ?? '').trim() !== '';

function numerosConOpcionales(d, campos, opcionales) {
  return numeros(d, campos.filter((clave) => !opcionales.includes(clave) || tieneDato(d[clave])));
}

function entradaToma(d) {
  const esLateral = d.tipo === 'lateral';
  const camposPorCaptacion = d.tipo === 'galeria' ? camposGaleria(d) : camposToma(d);
  const campos = camposPorCaptacion.filter((clave) => !esLateral || !CAMPOS_AZUD.includes(clave));
  const entrada = { tipo: d.tipo, ...numerosConOpcionales(d, campos, [...(OPCIONALES_TOMA[d.tipo] ?? []), 'fcc']) };
  if (d.tipo === 'galeria') entrada.caso = d.caso ?? 'dosCaras';
  if (esLateral && tieneDato(d.L)) {
    entrada.azud = numerosConOpcionales(d, CAMPOS_AZUD, ['dn']);
  }
  return entrada;
}

function entradaRapida(d) {
  const clavesCanal = Object.values(CAMPOS_CANAL_RAPIDA);
  const campos = camposRapida(d).filter((clave) => !OPCIONES_RAPIDA.includes(clave) && !clavesCanal.includes(clave));
  if (d.tipo === 'rapida') campos.push('z');
  const entrada = numerosConOpcionales(d, campos, OPCIONALES_RAPIDA[d.tipo] ?? []);
  if (d.tipo === 'rapida') {
    for (const clave of ['tipoPoza', 'criterioBLPoza']) {
      if (tieneDato(d[clave])) entrada[clave] = d[clave].trim();
    }
    if (tieneDato(d.criterioColchon) && tieneDato(d.cotaFinRapida) && tieneDato(d.cotaCanalAbajo)) {
      entrada.criterioColchon = d.criterioColchon;
    }
  }
  if (['rapida', 'caida'].includes(d.tipo) && clavesCanal.some((clave) => tieneDato(d[clave]))) {
    entrada.canal = Object.fromEntries(Object.entries(CAMPOS_CANAL_RAPIDA)
      .map(([clave, campo]) => [clave, tieneDato(d[campo]) ? num(d[campo]) : undefined]));
  }
  if (d.tipo === 'caida') {
    entrada.criterioResalto = d.criterioResalto;
    entrada.obstaculos = d.obstaculos === 'sí' || d.obstaculos === true;
    if (tieneDato(d.tiranteAbajo)) entrada.tiranteAbajo = num(d.tiranteAbajo);
  }
  return entrada;
}

function calcularTomaUI(d) {
  return calcularToma(entradaToma(d));
}

function calcularRapidaUI(d) {
  const entrada = entradaRapida(d);
  if (d.tipo === 'escalonada') return calcularEscalonada(entrada);
  if (d.tipo === 'caida') return calcularCaidaVertical(entrada);
  return calcularRapida(entrada);
}

module.exports = {
  HERRAMIENTAS, INICIAL_RESALTO, INICIAL_REMANSO, INICIAL_AFORO, INICIAL_POR_TIPO, GARGANTAS, TIPOS_AFORO,
  entradaResalto, entradaRemanso, entradaAforo, camposResalto, camposRemanso, camposAforo,
  calcularResaltoUI, calcularRemansoUI, calcularAforoUI, COEFICIENTES_M_VILLON,
  TIPOS_TOMA, TIPOS_RAPIDA, TIPOS_POZA, CRITERIOS_BL_POZA, INICIAL_TOMA_POR_TIPO, INICIAL_RAPIDA_POR_TIPO,
  CRITERIOS_RESALTO, CRITERIOS_COLCHON,
  TIPOS_CAPTACION, DIAMETROS_MINIMOS_GALERIA, camposGaleria, camposToma, camposRapida, entradaToma, entradaRapida, calcularTomaUI, calcularRapidaUI,
};
