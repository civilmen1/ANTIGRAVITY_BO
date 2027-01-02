const { num } = require('../draw/numero');
const { calcularCostos } = require('./motor');
const { importarCostos } = require('./tablaCostos');

const obra = (anio, costo, usuario, vida) => ({ concepto: 'Rehabilitación', anio, costo, usuario, vida });
const fhwa = {
  periodo: 35, tasa: 4, tasaMin: 2, tasaMax: 6, fuenteTasa: 'FHWA-SA-98-079 p. 7',
  precios: { moneda: 'miles de USD', fecha: '1998-09', fuente: 'FHWA-SA-98-079 tablas 2.18 a 2.20' },
  alternativas: [
    { nombre: 'Alternativa 1', cumple: true, inversion: 975, usuarioInicial: 200,
      intervenciones: [obra(10, 200, 269, 10), obra(20, 200, 361, 10), obra(30, 200, 485, 10)] },
    { nombre: 'Alternativa 2', cumple: true, inversion: 1100, usuarioInicial: 300,
      intervenciones: [obra(15, 325, 269, 15), obra(30, 325, 361, 15)] },
  ],
};

// La marca sobrevive a las ediciones del formulario y no se serializa en la memoria.
const ejemplo = Symbol('FHWA');
const esEjemplo = d => d === fhwa || !!d[ejemplo];

function llevarDiseno(d, tipo, entrada, resultado, { vacio, origenes, nombreDiseno, transferir, clavePartida = 'clave', usarEspacioLibre, conservarCantidad }) {
  // Los precios del ejemplo publicado no se mezclan con los de un proyecto.
  if (esEjemplo(d)) d = vacio;
  const alternativas = [...d.alternativas];
  let nombre = nombreDiseno ? nombreDiseno(entrada) : origenes[tipo];
  let i = alternativas.findIndex(a => a.origen === tipo);
  if (i < 0) i = alternativas.findIndex(a => a.nombre === nombre && !a.origen && !a.partidas && (a.inversion == null || a.inversion === ''));
  if (i < 0 && usarEspacioLibre) i = alternativas.findIndex(a => vacio.alternativas.includes(a));
  if (i < 0) i = alternativas.length;
  if (i >= 6) return null;
  const { inversion, partidas = [], ...previo } = alternativas[i] ?? {};
  if (previo.origen) nombre = previo.nombre;
  if (nombreDiseno || i === alternativas.length) {
    const base = nombre;
    let sufijo = 2;
    const clave = s => nombreDiseno ? s?.trim().toLowerCase() : s;
    while (alternativas.some((a, j) => j !== i && clave(a.nombre) === clave(nombre))) nombre = base + ' ' + sufijo++;
  }
  const nueva = transferir(tipo, entrada, resultado);
  const recibidas = nueva.partidas.map(p => {
    const anterior = partidas.find(x => x[clavePartida] === p[clavePartida]);
    const fila = { ...anterior, ...p };
    if (p.cantidad == null && anterior && conservarCantidad?.(anterior)) fila.cantidad = anterior.cantidad;
    return fila;
  });
  alternativas[i] = { ...previo, nombre, origen: tipo, ...nueva,
    partidas: [...recibidas, ...partidas.filter(p => !p[clavePartida])] };
  return { ...d, alternativas };
}

// Se conserva el texto durante la edición y solo se omiten los opcionales vacíos.
function entradaMotor(datos, reglas, grupo) {
  if (Array.isArray(datos)) return datos.map(f => entradaMotor(f, reglas, grupo));
  const entrada = {};
  for (const [k, valor] of Object.entries(datos)) {
    if (valor === null) entrada[k] = null;
    else if (typeof valor === 'object') entrada[k] = entradaMotor(valor, reglas, k);
    else if (reglas.textos.includes(k)) entrada[k] = valor;
    else {
      const n = reglas.valoresNumericos(datos, [k])[k];
      if (n == null && reglas.opcional(k, datos, grupo)) continue;
      entrada[k] = n ?? NaN;
    }
  }
  return entrada;
}

function configurarCostos(config) {
  const reglas = {
    valoresNumericos: config.valoresNumericos,
    textos: ['concepto', 'nota', 'unidad', 'fuente', 'fecha', 'moneda', 'fuenteTasa', 'cumple', 'origen', 'nombre', config.clavePartida ?? 'clave'],
    opcional: k => ['tasaMin', 'tasaMax', 'mantenimiento', 'usuarioInicial', 'usuario', 'vida', 'area'].includes(k),
  };
  return {
    ...config, fhwa,
    calcularCostos: d => calcularCostos(d, config),
    calcular(datos) {
      const entrada = entradaMotor(datos ?? {}, reglas);
      return { entrada, ...calcularCostos(entrada, config) };
    },
  };
}

function configurarPorCantidad({ origenes, campos, recomendacion, alcance, avisosExtra, ...config }) {
  function avisos({ alternativas }) {
    if (!Array.isArray(alternativas)) return [];
    const mensajes = [];
    const transferidas = alternativas.filter(a => a?.origen && a.partidas?.length);
    if (transferidas.length) mensajes.push(alcance, ...(avisosExtra?.(transferidas) ?? []));
    const conDatos = alternativas.filter(a => a?.condiciones);
    const diferencias = [];
    for (const k of Object.keys(campos)) {
      const [base, ...resto] = conDatos.filter(a => Number.isFinite(a.condiciones[k]));
      const distintas = resto.filter(a => Math.abs(a.condiciones[k] - base.condiciones[k]) > 1e-9);
      if (!distintas.length) continue;
      const [nombre, unidad] = campos[k];
      const valor = a => Number(num(a.condiciones[k])) + (unidad ? ' ' + unidad : '') + ' en «' + a.nombre + '»';
      diferencias.push(nombre + ': ' + [base, ...distintas].map(valor).join(', '));
    }
    if (diferencias.length) mensajes.push('Las condiciones de diseño no son iguales · ' + diferencias.join('; ') +
      '. ' + recomendacion);
    return mensajes;
  }
  return configurarCostos({
    ...config, origenes, avisos, espesores: false, usarEspacioLibre: true,
    vacio: { precios: {}, alternativas: Object.values(origenes).slice(0, 2).map(nombre => ({ nombre })) },
    faltan: 'Faltan período, tasa y fuente, moneda, fecha y fuente de precios, inversiones y nivel de servicio.',
  });
}

function conTransferencia(config, transferir, numero) {
  const opciones = { ...config, transferir };
  return {
    ...opciones,
    llevarDiseno: (d, tipo, entrada, r) => llevarDiseno(d, tipo, entrada, r, opciones),
    importarCostos: (filas, periodo, actuales = []) => importarCostos(filas, periodo, actuales, numero),
  };
}

module.exports = { configurarPorCantidad, conTransferencia, entradaMotor, configurarCostos, fhwa, esEjemplo, ejemplo };
