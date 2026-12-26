// Tres maneras de decir lo mismo, según de dónde seas.
const REGIONES = {
  oriente: {
    nombre: 'Oriente',
    slogan: 'NO LA FREGUES.',
    bajada: 'Calculá tu canal antes de echar cemento.',
    compartir: 'Mirá esta app gratis para calcular canales de riego. No la fregués:',
    color: '#0E7C4A',
  },
  occidente: {
    nombre: 'Occidente',
    slogan: 'NO LA JODAS.',
    bajada: 'Calcula tu canal antes de echar cemento, pues.',
    compartir: 'App gratis para calcular canales de riego, pues. No la jodas:',
    color: '#C8102E',
  },
  centro: {
    nombre: 'Valles',
    slogan: 'NO LA ARRUINES.',
    bajada: 'Calculá tu canal antes de echar cemento, ¿ya?',
    compartir: 'Esta app gratis te calcula el canal de riego, ¿ya? No la arruines:',
    color: '#B87503',
  },
};

const DEPARTAMENTOS = [
  ['Santa Cruz', 'oriente'], ['Beni', 'oriente'], ['Pando', 'oriente'],
  ['La Paz', 'occidente'], ['Oruro', 'occidente'], ['Potosí', 'occidente'],
  ['Cochabamba', 'centro'], ['Chuquisaca', 'centro'], ['Tarija', 'centro'],
];

const regionDe = (depto) => (DEPARTAMENTOS.find(([d]) => d === depto) || [null, 'centro'])[1];

module.exports = { REGIONES, DEPARTAMENTOS, regionDe };
