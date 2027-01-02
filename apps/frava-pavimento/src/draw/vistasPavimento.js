const { svgGrupo, extruir, proyectarArmado } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { inicial, alabeo } = require('../ui/datos');
const { geometriaJuntas } = require('./planillaJuntas');
const { isometricaJuntas } = require('./planoJuntas');
const { capasPlano, paquete, seccion, losa, plantaJuntas, detalleJunta, figuraPavimento, FINO } = require('./planosPavimento');
const { posicionesPiso, plantaPiso, seccionPiso } = require('./graficosPiso');
const { seccionPca } = require('./memoriaPca');
const { leerCargas } = require('../calc/piso');
const { errorVia } = require('./civil3dPavimento');

const viaInicial = { carriles: '2', anchoCarril: '3.50', bombeo: '2', berma: '1.00' };

function plantaVia({ carriles, anchoCarril, berma }) {
  const ancho = carriles * anchoCarril;
  const k = 88 / (ancho + 2 * berma);
  const v = grupo([0, 0], 1 / k, 'PLANTA · TRAMO TÍPICO', 124);
  v.ancho = 190;
  losa(v, -78, -ancho * k / 2, 156, ancho * k);
  if (berma) for (const y of [-44, 44]) v.linea([[-78, y], [78, y]], 'C-TOPO-EXST');
  // A escala de pantalla, no se distinguen separadores a menos de una unidad.
  for (let i = 1; i < carriles && anchoCarril * k >= 1; i++) {
    const y = (i - carriles / 2) * anchoCarril * k;
    v.linea([[-78, y], [78, y]], FINO, [5, 2]);
  }
  dimension(v, [-ancho * k / 2, 84], [ancho * k / 2, 84], ancho.toFixed(2) + ' m', true, 4);
  v.texto(0, -53, carriles + (carriles === 1 ? ' carril de ' : ' carriles de ') + anchoCarril.toFixed(2) + ' m');
  return v;
}

function juntasEsquema(tipo, d) {
  const via = { carriles: 2, anchoCarril: d.ancho ?? d.W ?? alabeo.W };
  const L = d.L ?? alabeo.L;
  const pasadores = { ...inicial.pasadores, ancho: via.anchoCarril, h: d.h, k: d.k ?? inicial.pasadores.k,
    ...(tipo === 'pasadores' ? d : {}) };
  const amarre = { ...inicial.amarre, h: d.h, W: via.anchoCarril, ...(tipo === 'amarre' ? d : {}) };
  return geometriaJuntas({ via, L, pasadores, amarre });
}

function piso3d(cargas, h, camara) {
  const v = grupo([0, 0], 1, 'CARGAS · HIPÓTESIS INDEPENDIENTES', 115);
  v.ancho = 165;
  const caras = [], lineas = [];
  cargas.forEach(({ tipo, ubicacion, apoyos }, i) => {
    const a = i % 4 * 78, b = Math.floor(i / 4) * 50;
    const bloque = (x, y, w, l, z, alto, relleno) => caras.push(...extruir(
      [[b+y,z],[b+y+l,z],[b+y+l,z+alto],[b+y,z+alto]], a+x, a+x+w, { relleno }).map(cara => ({ ...cara, orden: z === 0 ? 1 : 0 })));
    bloque(7, 8, 66, 36, -h / 30, h / 30, '#CAD6DF');
    const { y, puntos } = posicionesPiso(ubicacion, apoyos);
    if (ubicacion === 'junta') lineas.push([[a+7,b+26,0],[a+73,b+26,0]]);
    if (tipo === 'uniforme') bloque(13, 13, 54, 26, 0, 4, '#447489');
    else if (tipo === 'lineal') bloque(15, y-2, 50, 4, 0, 9, '#447489');
    else for (const [x, z] of puntos) bloque(x-3, z-3, 6, 6, 0, 12, '#A8571B');
  });
  return proyectarArmado(v, caras, lineas, camara);
}

function idsVistas(tipo, r) {
  if (tipo === 'transito' || tipo === 'costos') return [];
  if (tipo === 'pca') return r?.h == null ? [] : ['3d', 'perfil'];
  if (tipo === 'piso' && r?.h == null) return ['planta'];
  return ['3d', 'planta', 'perfil'];
}

function vistaPavimento(tipo, caso, id, camara) {
  const { entrada: d, resultado: r } = caso;
  const svg = v => svgGrupo(v, figuraPavimento);
  if (tipo === 'piso') {
    const cargas = r.cargas ?? leerCargas(d.cargas);
    if (id === 'planta') return { xml: plantaPiso(cargas), nota: 'Cada paño representa una hipótesis de carga.' };
    if (id === 'perfil') return { xml: seccionPiso(d, r) };
    return { xml: svg(piso3d(cargas, r.h, camara)), nota: 'Hipótesis independientes · h = ' + r.h.toFixed(2) + ' mm' };
  }
  if (tipo === 'pca' && id === 'perfil') return { xml: seccionPca(d, r) };
  if (['flexible', 'mecanicista', 'rigido', 'pca'].includes(tipo)) {
    const via = caso.via ?? Object.fromEntries(Object.entries(viaInicial).map(([k, v]) => [k, Number(v)]));
    if (id !== '3d' && errorVia(via)) return null;
    if (id === 'planta') return { xml: svg(plantaVia(via)) };
    const { capas, espesor } = capasPlano({ ...caso, tipo });
    if (id === 'perfil') return { xml: svg(seccion(via, capas, espesor)) };
    return { xml: svg(paquete(capas, espesor, false, camara)),
      nota: capas.map(c => c.nombre + ' ' + c.cm.toFixed(2) + ' cm').join(' · ') };
  }
  const j = tipo === 'lamina' ? r : juntasEsquema(tipo, d);
  const longitudinal = tipo === 'amarre';
  const nota = tipo === 'lamina' ? '' : 'Dimensiones y barras no ingresadas según el ejemplo de juntas, solo para ilustrar.';
  if (id === 'perfil') return { nota, xml: svg(detalleJunta(0, j.pasadores.h,
    longitudinal ? 'JUNTA LONGITUDINAL' : 'JUNTA TRANSVERSAL', longitudinal ? 'Amarre' : 'Pasador',
    (longitudinal ? j.barra : j.pasador) ?? {})) };
  const planta = plantaJuntas(j);
  return { nota, xml: svg(id === '3d' ? isometricaJuntas(j, planta, camara) : planta) };
}

module.exports = { viaInicial, idsVistas, vistaPavimento };
