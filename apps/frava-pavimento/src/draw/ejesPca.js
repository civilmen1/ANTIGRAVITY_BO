const { validarEjes } = require('../calc/pca');
const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');

const KN_T = 9.80665;
// Eliminar el ruido de punto flotante al alternar unidades, incluso en los límites de 5 y 900 kN.
const cargaKN = (valor, unidad) => unidad === 't' ? +(numero(valor) * KN_T).toPrecision(14) : numero(valor);
const filasEjes = ejes => [['Tipo', 'Carga_kN', 'Ejes_por_1000'], ...ejes.map(e => [e.tipo, e.carga, e.por1000])];
const csvEjes = ejes => filasEjes(ejes).map(fila => fila.join(',')).join('\r\n') + '\r\n';

function importarEjes(filas, unidad) {
  const datos = filas.filter(f => f.some(v => String(v).trim()));
  if (/^tipo$/i.test(datos[0]?.[0]?.trim())) {
    const carga = datos.shift()[1]?.trim();
    if (/^carga[ _(]*kn\)?$/i.test(carga)) unidad = 'kN';
    else if (/^carga[ _(]*t\)?$/i.test(carga)) unidad = 't';
    else throw new Error('Indica Carga_kN o Carga_t en el encabezado.');
  }
  if (datos.some(f => f.slice(3).some(v => String(v).trim()))) {
    throw new Error('Se esperan tres columnas. Usa punto decimal en CSV o separa las columnas con punto y coma.');
  }
  const ejes = datos.map(([tipo, carga, frecuencia]) => ({
    tipo: String(tipo).trim().toLowerCase().replace('á', 'a').replace('í', 'i'),
    carga: cargaKN(carga, unidad), por1000: numero(frecuencia),
  }));
  const errores = validarEjes(ejes);
  if (errores.length) throw new Error(errores[0]);
  return ejes;
}

module.exports = { filasEjes, csvEjes, importarEjes, cargaKN, KN_T };
