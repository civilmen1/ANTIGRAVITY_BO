const { leerXlsx } = require('../../../frava-agua/src/calc/xlsx');
const { filasTexto: filasNumericas } = require('../../../frava-agua/src/calc/tablaPuntos');
const { prensa } = require('../calc/asfaltoTablas');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');

// UN-06, diap. 17. Las lecturas originales permanecen en las unidades de la prensa.
const ejemploAsfalto = {
  criterio: 'ms2',
  transito: 'pesado',
  capa: 'rodadura',
  gb: '1.03',
  gse: '2.717',
  modo: 'gse',
  fuerza: 'lbf',
  recorrido: '0.01 pulg',
  aridos: [{ nombre: 'Combinado', proporcion: '100', gsb: '2.674' }],
  tamices: [
    [19, 100],
    [12.5, 87.5],
    [9.5, 79],
    [4.75, 57],
    [2.36, 41],
    [2, 37],
    [0.425, 19.5],
    [0.18, 12.5],
    [0.075, 6],
  ],
  briquetas: [
    [3.5, 1240.6, 726.4, 1246.3, 2440, 8],
    [3.5, 1238.7, 723.3, 1242.6, 2420, 7],
    [3.5, 1240.1, 724.1, 1245.9, 2510, 7],
    [4, 1244.3, 727.2, 1246.6, 2180, 9],
    [4, 1244.6, 727, 1247.6, 2260, 9],
    [4, 1242.6, 727.9, 1244, 2310, 8],
    [4.5, 1249.3, 735.8, 1250.2, 2420, 9],
    [4.5, 1250.8, 728.1, 1251.6, 2410, 9],
    [4.5, 1251.6, 735.3, 1253.1, 2340, 9],
    [5, 1256.7, 739.8, 1257.6, 2290, 9],
    [5, 1258.7, 742.7, 1259.3, 2190, 8],
    [5, 1258.4, 737.5, 1259.1, 2240, 9],
    [5.5, 1263.8, 742.6, 1264.3, 2210, 9],
    [5.5, 1258.8, 741.4, 1259.4, 2300, 10],
    [5.5, 1259, 742.5, 1259.5, 2210, 9],
  ],
  limites: {},
};
const numero = v => valoresNumericos({ v }, ['v']).v;
const columnas = ['pb', 'aire', 'agua', 'sss', 'estabilidad', 'flujo'];
function entradaAsfalto(f) {
  const { criterio, transito, capa, aridos, tamices } = f;
  const huso = {};
  for (const fila of tamices) {
    const [min, max] = fila.slice(aridos.length + 1).map(numero);
    if (min != null || max != null) huso[numero(fila[0])] = [min, max];
  }
  return {
    criterio,
    transito,
    capa,
    numeroTamices: tamices.length,
    ...(Object.keys(huso).length ? { huso } : {}),
    ...valoresNumericos(f, ['gb', 'gsa', 'F', 'area', 'espesor', 'desperdicio']),
    ...(f.modo === 'rice' ? { rice: { pb: numero(f.pbRice), gmm: numero(f.gmm) } } : { gse: numero(f.gse) }),
    limites: Object.fromEntries(
      Object.entries(f.limites)
        .filter(([k, v]) => numero(v) != null && (criterio === 'invias' || !k.startsWith('relacion')))
        .map(([k, v]) => [k, numero(v)]),
    ),
    aridos: aridos.map((a, i) => ({
      nombre: a.nombre,
      ...valoresNumericos(a, ['proporcion', 'gsb']),
      pasa: Object.fromEntries(tamices.map(fila => [numero(fila[0]), numero(fila[i + 1])])),
    })),
    briquetas: f.briquetas.map(fila =>
      Object.fromEntries(
        columnas.map((k, i) => [
          k,
          numero(fila[i]) * (i === 4 ? prensa[f.fuerza] : i === 5 ? prensa[f.recorrido] : 1),
        ]),
      ),
    ),
  };
}
function cambiarUnidad(f, k, unidad) {
  const i = k === 'fuerza' ? 4 : 5;
  return {
    ...f,
    [k]: unidad,
    briquetas: f.briquetas.map(fila =>
      fila.map((x, j) =>
        j === i && Number.isFinite(numero(x))
          ? Number(((numero(x) * prensa[f[k]]) / prensa[unidad]).toPrecision(12))
          : x,
      ),
    ),
  };
}
function leerFilas(filas, n, huso = false) {
  const datos = filas.filter(f => f.some(v => String(v ?? '').trim()));
  if (/^(pb|abertura|tamiz)/i.test(datos[0]?.[0])) datos.shift();
  if (!datos.length) throw new Error('Faltan filas de ensayo.');
  return datos.map((fila, i) => {
    const valores = Array.from({ length: n }, (_, j) => numero(fila[j]));
    if (
      fila.length > n ||
      !valores.slice(0, huso ? n - 2 : n).every(Number.isFinite) ||
      (huso && valores.slice(-2).some(x => x != null) && !valores.slice(-2).every(Number.isFinite))
    )
      throw new Error('Fila ' + (i + 1) + ' · Revise el orden y los valores de las columnas de la plantilla.');
    return valores.map(x => x ?? '');
  });
}
function hojaNumerica(bytes) {
  const { filas, avisos } = leerXlsx(bytes, '');
  if (avisos.length) throw new Error(avisos.join(' '));
  return filas;
}
module.exports = { hojaNumerica, filasNumericas, ejemploAsfalto, entradaAsfalto, cambiarUnidad, leerFilas };
