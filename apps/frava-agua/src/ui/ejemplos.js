const bombeo = require('./datosBombeo');
const { EJEMPLOS } = require('../calc/plantillas');
const { K1 } = require('../calc/poblacion');
const { SUPERFICIES } = require('../calc/pluvial');
const { INICIAL_SUMIDERO } = require('../calc/sumideros');

const VACIOS = {
  bombeo: bombeo.vacio,
  camarasPurga: { tipo: 'lodos', camara: 0, material: '' },
  aduccion: {
    filas: [], inicial: '', llegada: '', destino: 'tanque', residual: '', Q: '', Qmaxd: '', estiaje: '',
    material: 'pvc', metodo: 'hw', temperatura: '15', presionTrabajo: '90', recubrimiento: '0.6',
    Dmm: '', D2mm: '', L1: '', e: '', E: '', c: '', vMax: '',
  },
  captacion: {
    tipo: 'ladera', hayTanque: true, forma: 'rectangular', Dc: '50.8', dCriba: '5', E: '0.30',
    Srebose: '2', nRebose: '0.010', Drebose: '', dPantalla: '50.8', rhoSol: '2000',
    TrCrecida: '20', c: '2', va: '0.80', sGruesa: '0.020', tBarra: '0.0127', lBarra: '0.40',
    K: '0.85', separacion: '0.20', barrote: '0.10', alfa: '20', mu: '0.62',
    obstruccion: '0.20', V0: '1', V1: '2', n: '0.025',
  },
  pluvial: {
    filas: [], estacion: 'paz-baja', f: '5', factorClimatico: '1', clima: '', referenciaClima: '',
    c: '', m: '', nIDF: '', n: '0.013', yDmax: '0.85', metodo: 'FAA', L: '30', S: '0.02', mKerby: '0.1', aSCS: '2',
    urbano: 'no', zona: 'residencial', area_ha: '', tablaC: SUPERFICIES[0].fuente, superficie: '', C: '0.60', justificacion150: '',
  },
  poblacion: {
    Po: '', anioBase: '', P1: '', P2: '', t1: '', i: '', t: '', metodo: 'geometrico',
    Do: '', d: '1.0', k1: String(K1[0]), k2: '', incendio: 'auto', densidad: '', duracionIncendio: '',
  },
  red: { filas: [], Pf: '', Qdis: '', conexiones: '', C: '', material: 'pvc' },
  rompePresion: { Q: '', tiempo: '5', H: '0.60', B: '', Dentrada: '', Dsalida: '',
    cargaRebose: '0.10', tiempoLimpieza: '4', desnivel: '', camara: 0 },
  sanitario: {
    filas: [], P: '', Dot: '', C: '80', CE: '10', QDC: '', Dmin: '100',
    k1: '', k2: '', metodo: 'harmon', freatico: 'bajo', union: 'plasticoGoma', limpieza: 'manual',
  },
  sumidero: {
    ...Object.fromEntries(Object.keys(INICIAL_SUMIDERO).map(campo => [campo, ''])),
    ubicacion: 'pendiente', tipoBajo: 'ventana', barras: 'longitudinal',
  },
  tanque: {
    Qmaxd: '', alimentacion: 'gravedad', C: '25', t: '1', incendio: 'no', densidad: '', Qi: '',
    duracionIncendio: '', horasReserva: '4', forma: 'circular', H: '2.5', relacion: '1',
    revancha: '0.20', unidades: '', Dentrada: '', Dsalida: '', cargaRebose: '0.10', tiempoLimpieza: '4',
    pendienteFondo: '1', cotaFondo: '', nivelFreatico: '',
  },
};

const DATOS = {
  bombeo: bombeo.ejemplo,
  camarasPurga: { D: '0.1524', presionEstatica: '35', recubrimiento: '1.12', L1: '500', dz1: '30', L2: '400', dz2: '24' },
  captacion: { Qdis: '1.5', QminFuente: '2', QmaxFuente: '3', Dc: '63.5' },
  poblacion: { zona: 'altiplano', Po: '5000', anioBase: '2026', t: '20', i: '2.5', Do: '100', k2: '1.8' },
  aduccion: { filas: EJEMPLOS.aduccion, Q: '5' },
  tanque: { Qmaxd: '13.885', Dentrada: '0.1524', Dsalida: '0.1524' },
  rompePresion: { Q: '2', Dentrada: '0.0508', Dsalida: '0.0508', desnivel: '72' },
  red: { filas: EJEMPLOS.red, Pf: '2500' },
  sanitario: { filas: EJEMPLOS.sanitario, P: '1200', Dot: '122.019', limpieza: 'mecanica' },
  pluvial: { filas: EJEMPLOS.pluvial },
  sumidero: Object.fromEntries(Object.entries(INICIAL_SUMIDERO).map(([k, v]) => [k, String(v)])),
};

// Mantener controlados los campos de texto al retirar el ejemplo en React Native Web.
for (const [tipo, datos] of Object.entries(DATOS)) {
  for (const [campo, valor] of Object.entries(datos)) {
    if (typeof valor === 'string') VACIOS[tipo][campo] ??= '';
  }
}

function apertura(tipo, poblacion, vacio = VACIOS[tipo]) {
  return poblacion && tipo !== 'poblacion' ? vacio : { ...vacio, ...DATOS[tipo] };
}

function estadoEjemplo(tipo, datos, vacio, cargado) {
  const ejemplo = apertura(tipo, null, vacio);
  const quedan = Object.entries(DATOS[tipo]).some(([campo, valor]) => {
    if (campo === 'filas') return datos.filas.some(fila => valor.includes(fila));
    return cargado && valor !== vacio[campo] && datos[campo] === valor;
  });
  return { quedan, modificado: !iguales(datos, cargado ? ejemplo : vacio),
    siguiente: quedan ? vacio : ejemplo };
}

const iguales = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

function esEjemplo(tipo, d) {
  return Object.entries(apertura(tipo)).every(([k, valor]) => iguales(d[k], valor));
}

function publicable(d, r, tipo = 'poblacion') {
  return r.ok && !esEjemplo(tipo, d) && !iguales(d, VACIOS[tipo]) ? r : null;
}

module.exports = { VACIOS, DATOS, apertura, estadoEjemplo, esEjemplo, publicable };
