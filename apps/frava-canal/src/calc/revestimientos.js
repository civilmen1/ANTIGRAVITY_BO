const SECCIONES = ['trapezoidal', 'rectangular', 'triangular', 'circular'];
const CON_FONDO = ['trapezoidal', 'rectangular'];
const CON_TALUD = ['trapezoidal', 'triangular'];

const REVESTIMIENTOS = {
  concreto: {
    nombre: 'Concreto', n: 0.014, vMax: 3.0, vMin: 0.6, espesor: 0.075,
    unidad: 'm³', secciones: SECCIONES, revestido: true,
    fuente: 'Valores previos del repositorio', estado: 'SELECCIONADO',
  },
  mamposteria: {
    nombre: 'Mampostería de piedra', n: 0.025, vMax: 2.0, vMin: 0.6, espesor: 0.25,
    unidad: 'm³', secciones: CON_FONDO, revestido: true,
    fuente: 'Valores previos del repositorio', estado: 'SELECCIONADO',
  },
  ladrillo: {
    nombre: 'Ladrillo con mortero', n: 0.015, vMax: 2.5, vMin: 0.6, espesor: 0.12,
    unidad: 'm³', secciones: CON_FONDO, revestido: true,
    fuente: 'n: Chow (1959), tabla 5-6. vMax: práctica usual.',
    estado: 'SELECCIONADO', estadoN: 'VERIFICADO',
  },
  geomembrana: {
    nombre: 'Geomembrana HDPE', n: 0.011, vMax: 1.5, vMin: 0.4, espesor: 0.0015,
    unidad: 'm²', secciones: CON_TALUD, revestido: true,
    fuente: 'Valores usuales de fabricantes y de la práctica', estado: 'SELECCIONADO',
  },
  gaviones: {
    nombre: 'Colchón de gaviones', n: 0.027, vMax: 3.0, vMin: 0.6, espesor: 0.30,
    unidad: 'm³', secciones: CON_FONDO, revestido: true,
    fuente: 'Valores usuales de fabricantes y de la práctica', estado: 'SELECCIONADO',
  },
  tierra: {
    // Valores históricos para las llamadas sin sección ni suelo de la app anterior.
    nombre: 'Tierra (sin revestir)', n: 0.025, vMax: 0.7, vMin: 0.4, espesor: 0,
    unidad: null, secciones: CON_TALUD, revestido: false,
    fuente: 'Valores previos del repositorio. Para diseños nuevos, consultar SUELOS.',
    estado: 'SELECCIONADO',
  },
};

const procedenciaSuelo = {
  fuente: 'Fortier y Scobey (1926), en Chow (1959), tabla 7-3, agua clara',
  estado: 'VERIFICADO',
  fuenteTalud: 'Práctica usual de taludes estables en tierra',
  estadoTalud: 'SELECCIONADO',
};

const SUELOS = {
  arena_fina: { nombre: 'Arena fina coloidal', n: 0.020, vMax: 0.46, zMin: 3.0, ...procedenciaSuelo },
  franco_arenoso: { nombre: 'Franco arenoso', n: 0.020, vMax: 0.53, zMin: 2.0, ...procedenciaSuelo },
  franco_limoso: { nombre: 'Franco limoso', n: 0.020, vMax: 0.61, zMin: 1.5, ...procedenciaSuelo },
  franco_firme: { nombre: 'Franco firme', n: 0.020, vMax: 0.76, zMin: 1.5, ...procedenciaSuelo },
  grava_fina: { nombre: 'Grava fina', n: 0.020, vMax: 0.76, zMin: 1.5, ...procedenciaSuelo },
  arcilla_firme: { nombre: 'Arcilla firme muy coloidal', n: 0.025, vMax: 1.14, zMin: 1.0, ...procedenciaSuelo },
  grava_gruesa: { nombre: 'Grava gruesa no coloidal', n: 0.025, vMax: 1.22, zMin: 1.5, ...procedenciaSuelo },
};

function compatible(tipoSeccion, revestimiento) {
  return Object.hasOwn(REVESTIMIENTOS, revestimiento)
    && REVESTIMIENTOS[revestimiento].secciones.includes(tipoSeccion);
}

module.exports = { REVESTIMIENTOS, SUELOS, SECCIONES, compatible };
