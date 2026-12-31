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

function llevarDiseno(d, tipo, entrada, resultado, { vacio, origenes, transferir, clavePartida = 'clave', usarEspacioLibre }) {
  // Los precios del ejemplo publicado no se mezclan con los de un proyecto.
  if (esEjemplo(d)) d = vacio;
  const alternativas = [...d.alternativas];
  let nombre = origenes[tipo];
  let i = alternativas.findIndex(a => a.origen === tipo);
  if (i < 0) i = alternativas.findIndex(a => a.nombre === nombre && !a.origen && !a.partidas && (a.inversion == null || a.inversion === ''));
  if (i < 0 && usarEspacioLibre) i = alternativas.findIndex(a => vacio.alternativas.includes(a));
  if (i < 0) {
    i = alternativas.length;
    let sufijo = 2;
    while (alternativas.some(a => a.nombre === nombre)) nombre = origenes[tipo] + ' ' + sufijo++;
  }
  if (i >= 6) return null;
  const { inversion, partidas = [], ...previo } = alternativas[i] ?? {};
  const nueva = transferir(tipo, entrada, resultado);
  const recibidas = nueva.partidas.map(p => ({
    ...partidas.find(anterior => anterior[clavePartida] === p[clavePartida]), ...p,
  }));
  alternativas[i] = { ...previo, nombre: previo.origen ? previo.nombre : nombre, origen: tipo, ...nueva,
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
    textos: ['concepto', 'unidad', 'fuente', 'fecha', 'moneda', 'fuenteTasa', 'cumple', 'origen', 'nombre', config.clavePartida ?? 'clave'],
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

function conTransferencia(config, transferir, numero) {
  const opciones = { ...config, transferir };
  return {
    ...opciones,
    llevarDiseno: (d, tipo, entrada, r) => llevarDiseno(d, tipo, entrada, r, opciones),
    importarCostos: (filas, periodo, actuales = []) => importarCostos(filas, periodo, actuales, numero),
  };
}

module.exports = { conTransferencia, entradaMotor, configurarCostos, fhwa, esEjemplo, ejemplo };
