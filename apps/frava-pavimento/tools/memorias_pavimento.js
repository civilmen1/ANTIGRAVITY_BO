const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial, alabeo, fatiga } = require('../src/ui/datos');
const { memoriaFlexibleHtml } = require('../src/draw/memoriaFlexible');
const { memoriaRigidoHtml } = require('../src/draw/memoriaRigido');
const { memoriaTransitoHtml } = require('../src/draw/memoriaTransito');
const { memoriaLosaHtml } = require('../src/draw/memoriaLosa');
const { memoriaJuntasHtml } = require('../src/draw/memoriaJuntas');
const { memoriaPasadoresHtml } = require('../src/draw/memoriaPasadores');
const { memoriaAmarreHtml } = require('../src/draw/memoriaAmarre');

const { memoriaPcaHtml } = require('../src/draw/memoriaPca');
const { csvEjes } = require('../src/draw/ejesPca');
const { KIP } = require('../src/calc/pca');

const { csvCargas } = require('../src/draw/cargasPiso');
const { fhwa } = require('../src/ui/datosCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');
const prueba = { periodo: 35, tasa: 4, fuenteTasa: 'Caso de prueba',
  precios: { moneda: 'unidades', fecha: '2026-01', fuente: 'Caso de prueba' } };
const memorias = {
  mecanicista: require('../src/draw/memoriaMecanicista').memoriaMecanicistaHtml,
  costos: require('../src/draw/memoriaCostos').memoriaCostosHtml,
  piso: require('../src/draw/memoriaPiso').memoriaPisoHtml,
  pca: memoriaPcaHtml,
  amarre: memoriaAmarreHtml,
  pasadores: memoriaPasadoresHtml,
  juntas: memoriaJuntasHtml,
  losa: memoriaLosaHtml,
  flexible: memoriaFlexibleHtml, rigido: memoriaRigidoHtml, transito: memoriaTransitoHtml,
};
const { Mr, ...flexible } = inicial.flexible;
// DAP-05, Diseño 1A. Frecuencias por cada mil de los 10,88 millones de camiones.
const espectro = (tipo, kip, cantidades) => cantidades.map((n, i) => ({
  tipo, carga: +((kip - i * (tipo === 'simple' ? 2 : 4)) * KIP).toFixed(3), por1000: +(n / 10880).toFixed(5),
}));
const autopista = {
  h: 241.3, k: 35.269, MR: 4.48159, LSF: 1.2, juntas: 'pasadores', berma: false, transito: { camiones: 10880000 },
  ejes: [...espectro('simple', 30, [6310, 14690, 30140, 64410, 106900, 235800, 307200, 422500]),
    ...espectro('tandem', 52, [21320, 42890, 124900, 372900, 885800, 930700, 1656000])],
};
const estaciones = [{ meses: 4, Mr: 20 }, { meses: 8, Mr: 60 }];
const { Mr: mrRigido, Sc, ...rigido } = inicial.rigido;
const { SN, ...flota } = inicial.transito;
const conTransito = transito => ({ transito, W18: calcular('transito', transito).resultado.W18 });
const casos = {
  'costos-fhwa': fhwa,
  'costos-partidas': { ...prueba, area: 100, alternativas: [
    { nombre: 'Flexible', cumple: true, mantenimiento: 5, partidas: [
      { concepto: 'Carpeta', espesor: 10, precio: 20 }, { concepto: 'Base', espesor: 20, precio: 10 }] },
    { nombre: 'Rígido', cumple: true, inversion: 500, mantenimiento: 2 },
    { nombre: 'Sección insuficiente', cumple: false, inversion: 200 },
  ] },
  'costos-cambio': { ...prueba, alternativas: [
    { nombre: 'Con refuerzo', cumple: true, inversion: 100, intervenciones: [{ concepto: 'Refuerzo', anio: 15, costo: 200 }] },
    { nombre: 'Sin refuerzo', cumple: true, inversion: 200 },
  ] },
  'flexible-cemento': { ...inicial.flexible, carpeta: { E: 3000, espesor: 10 }, base: { tratamiento: 'cemento', Qc: 4 } },
  'flexible-asfalto': { ...inicial.flexible, carpeta: { estabilidad: 9 }, base: { tratamiento: 'asfalto', estabilidad: 5 } },
  'flexible-estaciones': { ...flexible, estaciones, ...conTransito({ ...flota, SN: 2 }) },
  'flexible-contraste': { ...flexible, Mr: 50, ...conTransito({ ...flota, SN: 4 }) },
  'rigido-estaciones': { ...rigido, pt: 2.5, MR: 4.2, CV: 15, estaciones,
    ...conTransito({ ...flota, pavimento: 'rigido', D: 25 }) },
  'piso-almacen': inicial.piso,
  'piso-dimensionado': { ...inicial.piso, h: null, modo: 'dimensionar', k: 30,
    junta: { tipo: 'dilatacion', pasador: 20, separacion: 300, e: 10 } },
  'piso-cuatro-patas': { ...inicial.piso, h: 200, cargas: [
    { nombre: 'Cuatro patas', tipo: 'puntual', apoyos: 4, x: 1000, y: 2500, lado: 100, valor: 60, clase: 'estanteria' },
    { nombre: 'Esquina libre', tipo: 'puntual', lado: 150, valor: 25, clase: 'otra', ubicacion: 'esquina' },
  ] },
  'piso-no-cumple': { ...inicial.piso, h: 150, k: 20, fR1: 1, fR4: 0.8 },
  'pca-autopista': autopista,
  'pca-calle': inicial.pca,
  'pca-subbase': { ...inicial.pca, k: 27.13, subbase: { tipo: 'granular', espesor: 150 }, juntas: 'pasadores', berma: false },
  'pca-no-cumple': { ...autopista, h: 200 },
  'losa-westergaard': inicial.losa,
  'losa-alabeo': { ...inicial.losa, ...alabeo, h: 0.20, E: 27, k: 100, P: 40 },
  'losa-fatiga': { ...inicial.losa, ...fatiga },
  'losa-fatiga-ilimitada': { ...inicial.losa, Sc: 4.5 },
  'juntas-larga': { ...inicial.juntas, L: 4.5 },
  'juntas-corta': inicial.juntas,
  'pasadores-borde': inicial.pasadores,
  'pasadores-delgado': { ...inicial.pasadores, diametro: 19.1, P: 65 },
  'amarre-fhwa': inicial.amarre,
  'amarre-sin-tabla': { ...inicial.amarre, diametro: 12, fy: 420, factorFr: 0.67 },
  'flexible-guayara': inicial.flexible,
  'flexible-cbr': { ...flexible, CBR: 5, carpeta: { E: 2760 }, base: { CBR: 80, m: 1 }, subbase: { CBR: 30, m: 1 } },
  'rigido-dap04': inicial.rigido,
  'transito-flota': inicial.transito,
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_pavimento');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, datos] of Object.entries(casos)) {
    const tipo = id.split('-')[0];
    const { ok, errores, entrada, resultado } = calcular(tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    if (tipo === 'costos') writeFileSync(join(carpeta, id + '.csv'), csvCostos(entrada, resultado));
    if (tipo === 'piso') writeFileSync(join(carpeta, id + '-cargas.csv'), csvCargas(entrada.cargas));
    if (tipo === 'pca') writeFileSync(join(carpeta, id + '-ejes.csv'), csvEjes(entrada.ejes));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos, memorias };
