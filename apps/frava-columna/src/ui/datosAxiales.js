const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularAcero } = require('../calc/compresionAcero');
const { calcularMadera } = require('../calc/madera');

const ejemplos = {
  'cuatro-angulares': { forma: 'cuatro-angulares', Pu: 600, L: 6000, ala: 100, espesor: 10, ancho: 350, alto: 350,
    celosia: 'simple', angulo: 60, anchoBarra: 50, espesorBarra: 10, Fy: 250 },
  'dos-canales': { forma: 'dos-canales', Pu: 700, L: 5000, altura: 200, ala: 75, espesorAlma: 8.5, espesorAla: 11.5,
    area: 3220, inerciaMayor: 1.91e7, inerciaMenor: 1.48e6, centroide: 20.1, ancho: 240,
    orientacion: 'alas-adentro', celosia: 'simple', angulo: 60, anchoBarra: 50, espesorBarra: 10 },
  cajon: { forma: 'cajon', Pu: 1500, L: 5000, ancho: 250, alto: 250, espesor: 8 },
  'i-soldada': { forma: 'i-soldada', Pu: 1200, L: 4000, alto: 300, ancho: 250, espesorAla: 12, espesorAlma: 8 },
};
const inicialAxial = {
  'acero-armada': ejemplos['cuatro-angulares'],
  madera: { seccion: 'rectangular', grupo: 'B', b: 150, h: 150, N: 80, Lx: 3000, Ly: 3000 },
};
const formas = { 'cuatro-angulares': 'Cuatro angulares', 'dos-canales': 'Dos canales', cajon: 'Cajón', 'i-soldada': 'I soldada' };
const camposAxiales = {
  forma: ['Forma'], seccion: ['Sección'], grupo: ['Grupo'], provisional: ['Provisional'],
  diametro: ['Diámetro', 'mm'], b: ['Ancho', 'mm'], h: ['Altura', 'mm'], areaApoyo: ['Área de apoyo opcional', 'mm²'],
  densidad: ['Densidad', 'kg/m³'], longitudFisica: ['Longitud física', 'mm'],
  N: ['Carga de servicio N', 'kN'], Lx: ['Longitud libre X', 'mm'], Ly: ['Longitud libre Y', 'mm'],
  Kx: ['Factor Kx'], Ky: ['Factor Ky'], Kz: ['Factor torsional Kz'],
  Pu: ['Carga mayorada Pu', 'kN'], L: ['Longitud L', 'mm'], Fy: ['Fluencia Fy', 'MPa'],
  ala: ['Ancho de ala', 'mm'], espesor: ['Espesor', 'mm'], ancho: ['Ancho', 'mm'], alto: ['Alto', 'mm'],
  altura: ['Altura del canal', 'mm'], espesorAlma: ['Espesor del alma', 'mm'], espesorAla: ['Espesor del ala', 'mm'],
  area: ['Área de un canal', 'mm²'], inerciaMayor: ['Inercia mayor', 'mm⁴'], inerciaMenor: ['Inercia menor', 'mm⁴'],
  centroide: ['Centroide desde el dorso', 'mm'], orientacion: ['Orientación'], union: ['Unión'], celosia: ['Celosía'],
  angulo: ['Ángulo con el eje', '°'], anchoBarra: ['Ancho de barra', 'mm'], espesorBarra: ['Espesor de barra', 'mm'],
};

function calcularAxial(tipo, d) {
  const madera = tipo === 'madera';
  const base = madera ? { provisional: false } : { Fy: 250,
    ...(d.forma === 'i-soldada' ? { Kz: 1 } : {}),
    ...(ejemplos[d.forma]?.celosia ? { union: 'soldada', angulo: 60, celosia: 'simple' } : {}),
    ...(d.forma === 'dos-canales' ? { orientacion: 'alas-adentro' } : {}) };
  const datos = { Kx: 1, Ky: 1, ...base, ...d };
  const activos = madera ? ['grupo', 'seccion', 'N', 'Lx', 'Ly', 'areaApoyo', 'densidad', 'longitudFisica',
    ...(d.seccion === 'circular' ? ['diametro'] : ['b', 'h'])] : ['forma', ...Object.keys(ejemplos[d.forma] || {})];
  const entrada = {};
  for (const k of new Set(['Kx', 'Ky', ...Object.keys(base), ...activos])) {
    if (['densidad', 'longitudFisica', 'areaApoyo'].includes(k) && !String(datos[k] ?? '').trim()) continue;
    entrada[k] = ['forma', 'grupo', 'seccion', 'provisional', 'celosia', 'union', 'orientacion'].includes(k)
      ? datos[k] : valoresNumericos(datos, [k])[k] ?? NaN;
  }
  const salida = (madera ? calcularMadera : calcularAcero)(entrada);
  if (salida.ok) Object.assign(salida.resultado, { avisos: salida.avisos, notas: salida.notas });
  return { entrada, ...salida };
}

module.exports = { ejemplos, inicialAxial, formas, camposAxiales, calcularAxial };
