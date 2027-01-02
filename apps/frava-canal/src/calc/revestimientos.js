const { VILLON } = require('./criterios');

const variantesNMamposteria = {
  chow: { n: 0.025, fuente: 'Chow (1959), tabla 5-6, mampostería de piedra con mortero (normal)' },
  horton: { n: 0.020, fuente: 'Horton, en Villón (HCanales 3.0): superficie de mampostería con cemento' },
};

const SECCIONES = ['trapezoidal', 'rectangular', 'triangular', 'circular', 'parabolica'];
const CON_FONDO = ['trapezoidal', 'rectangular'];
const CON_TALUD = ['trapezoidal', 'triangular'];

const vMinFrench = {
  vMin: 0.61,
  fuenteVMin: 'French (1988), cap. 7: 0.61–0.91 m/s previene la sedimentación con pocos finos',
  estadoVMin: 'SELECCIONADO',
};
const vMinPrevio = {
  vMin: 0.4,
  fuenteVMin: 'Sin fuente: valor previo del repositorio; verificar',
  estadoVMin: 'SELECCIONADO',
};

const minimoNRCS = { fuente: 'NRCS CPS 428', estado: 'VERIFICADO-S' };
const minimoPendiente = { espesorMinimo: null, fuenteEspesorMinimo: null, estadoEspesorMinimo: 'PENDIENTE' };
const AVISO_ESPESOR_SIN_FUENTE = 'Espesor mínimo sin fuente verificada: definir según el pliego del proyecto';
const AVISO_COBERTURA_HDPE = `Cubrir la geomembrana con ≥ 0.15 m de suelo (0.23 m con tránsito de ganado), partículas ≤ 10 mm (${minimoNRCS.fuente})`;

const REVESTIMIENTOS = {
  concreto: {
    nombre: 'Concreto', n: 0.014, vMax: 3.0, ...vMinFrench, espesor: 0.075,
    unidad: 'm³', secciones: SECCIONES, revestido: true,
    espesorMinimo: [
      { seccion: 'rectangular', valor: 0.089 },
      { vMax: 2.7, exclusivo: true, valor: 0.051 }, // Clima frío, criterio conservador para los Andes.
      { vMax: 3.7, valor: 0.064 },
    ],
    fuenteEspesorMinimo: minimoNRCS.fuente, estadoEspesorMinimo: minimoNRCS.estado,
    vMaxRango: [3.0, 6.0],
    fuente: `n: Horton, en ${VILLON}. vMax: límite inferior de ${VILLON}.`,
    estado: 'VERIFICADO',
  },
  mamposteria: {
    ...minimoPendiente,
    nombre: 'Mampostería de piedra', ...variantesNMamposteria.chow, vMax: 2.0, ...vMinFrench, espesor: 0.25,
    unidad: 'm³', secciones: CON_FONDO, revestido: true,
    fuenteVMax: VILLON, estado: 'VERIFICADO',
    variantesN: variantesNMamposteria, varianteN: 'chow',
  },
  ladrillo: {
    ...minimoPendiente,
    nombre: 'Ladrillo con mortero', n: 0.015, vMax: 2.5, ...vMinFrench, espesor: 0.12,
    unidad: 'm³', secciones: CON_FONDO, revestido: true,
    vMaxRango: [2.5, 3.5],
    fuente: `n: Chow (1959), tabla 5-6. vMax: límite inferior de ${VILLON}.`,
    estado: 'VERIFICADO', estadoN: 'VERIFICADO',
  },
  geomembrana: {
    espesorMinimo: 0.00076, fuenteEspesorMinimo: minimoNRCS.fuente, estadoEspesorMinimo: minimoNRCS.estado,
    nombre: 'Geomembrana HDPE', n: 0.011, vMax: 1.5, ...vMinPrevio, espesor: 0.0015,
    unidad: 'm²', secciones: [...CON_TALUD, 'parabolica'], revestido: true,
    fuente: 'Valores usuales de fabricantes y de la práctica', estado: 'SELECCIONADO',
  },
  gaviones: {
    ...minimoPendiente,
    nombre: 'Colchón de gaviones', n: 0.027, vMax: 3.0, ...vMinFrench, espesor: 0.30,
    unidad: 'm³', secciones: CON_FONDO, revestido: true,
    fuente: 'Valores usuales de fabricantes y de la práctica', estado: 'SELECCIONADO',
  },
  tierra: {
    espesorMinimo: null, fuenteEspesorMinimo: null, estadoEspesorMinimo: 'NO APLICA',
    // Valores históricos para las llamadas sin sección ni suelo de la app anterior.
    nombre: 'Tierra (sin revestir)', n: 0.025, vMax: 0.7, ...vMinPrevio, espesor: 0,
    unidad: null, secciones: CON_TALUD, revestido: false,
    fuente: 'Valores previos del repositorio. Para diseños nuevos, consultar SUELOS.',
    estado: 'SELECCIONADO',
  },
};

const procedenciaSuelo = {
  fuente: 'Fortier y Scobey (1926), en French (1988), tabla 7.5; también Chow (1959), tabla 7-3',
  estado: 'VERIFICADO',
  fuenteTalud: VILLON,
  estadoTalud: 'DERIVADO',
};

const arenaFinaYLimo = { zMin: 3, materialTalud: 'arena fina y limo (no plástico)' };
const arenaYGrava = { zMin: 2, materialTalud: 'arena y grava, arena bien granulada' };

const SUELOS = {
  arena_fina: { nombre: 'Arena fina no coloidal', n: 0.020, vMax: 0.457, vMaxLimos: 0.762, ...arenaFinaYLimo, ...procedenciaSuelo },
  franco_arenoso: { nombre: 'Franco arenoso', n: 0.020, vMax: 0.533, vMaxLimos: 0.762, ...arenaYGrava, ...procedenciaSuelo },
  franco_limoso: { nombre: 'Franco limoso', n: 0.020, vMax: 0.610, vMaxLimos: 0.914, ...arenaFinaYLimo, ...procedenciaSuelo },
  franco_firme: { nombre: 'Franco firme', n: 0.020, vMax: 0.762, vMaxLimos: 1.07, zMin: 1, materialTalud: 'arcilla con grava, suelo franco', ...procedenciaSuelo },
  grava_fina: { nombre: 'Grava fina', n: 0.020, vMax: 0.762, vMaxLimos: 1.52, ...arenaYGrava, ...procedenciaSuelo },
  arcilla_firme: { nombre: 'Arcilla firme muy coloidal', n: 0.025, vMax: 1.14, vMaxLimos: 1.52, zMin: 0.75, materialTalud: 'arcillas compactas o conglomerados', ...procedenciaSuelo },
  grava_gruesa: { nombre: 'Grava gruesa no coloidal', n: 0.025, vMax: 1.22, vMaxLimos: 1.83, ...arenaYGrava, ...procedenciaSuelo },
};

function compatible(tipoSeccion, revestimiento) {
  return Object.hasOwn(REVESTIMIENTOS, revestimiento)
    && REVESTIMIENTOS[revestimiento].secciones.includes(tipoSeccion);
}

function espesorMinimoRevestimiento({ espesorMinimo }, seccion, velocidad) {
  return Array.isArray(espesorMinimo)
    ? espesorMinimo.find((regla) => regla.seccion
      ? seccion === regla.seccion
      : regla.exclusivo ? velocidad < regla.vMax : velocidad <= regla.vMax)?.valor
    : espesorMinimo;
}

function avisosEspesor(material, seccion, velocidad, espesor) {
  if (!material.revestido) return [];
  const { fuenteEspesorMinimo, nombre, unidad } = material;
  const minimo = espesorMinimoRevestimiento(material, seccion, velocidad);
  const avisos = [];
  if (minimo == null) avisos.push(AVISO_ESPESOR_SIN_FUENTE);
  else if (espesor < minimo) {
    avisos.push(`Espesor ${espesor} m menor que el mínimo ${minimo} m para ${nombre} (${fuenteEspesorMinimo})`);
  }
  if (unidad === 'm²') avisos.push(AVISO_COBERTURA_HDPE);
  return avisos;
}

module.exports = {
  REVESTIMIENTOS, SUELOS, SECCIONES, compatible, avisosEspesor, espesorMinimoRevestimiento,
  AVISO_ESPESOR_SIN_FUENTE, AVISO_COBERTURA_HDPE,
};
