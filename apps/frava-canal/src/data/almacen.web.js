// Almacenamiento y archivos de FRAVA en el navegador (Metro elige este archivo en la web).
// Misma interfaz que almacen.js: leer/guardar en localStorage y escribirTexto devuelve una URL blob:.
const PREFIJO = 'frava:';
const nombres = new Map();

function nombreDe(uri) {
  return nombres.get(uri);
}

async function leer(nombre, porDefecto) {
  try {
    const valor = globalThis.localStorage?.getItem(PREFIJO + nombre);
    return valor == null ? porDefecto : JSON.parse(valor);
  } catch {
    return porDefecto;
  }
}

function guardar(nombre, valor) {
  try {
    globalThis.localStorage?.setItem(PREFIJO + nombre, JSON.stringify(valor));
  } catch (e) {
    console.warn('No se pudo guardar', nombre, e);
  }
}

const TIPOS = {
  dxf: 'application/dxf', csv: 'text/csv', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xml: 'application/xml', json: 'application/json', inp: 'text/plain', pcf: 'text/plain', txt: 'text/plain',
};

// Guarda un texto o bytes como Blob y devuelve su URL; el nombre queda asociado para la descarga.
function escribirTexto(nombre, contenido) {
  const extension = String(nombre).split('.').pop().toLowerCase();
  const blob = new Blob([contenido], { type: TIPOS[extension] || 'application/octet-stream' });
  const uri = URL.createObjectURL(blob);
  nombres.set(uri, nombre);
  return uri;
}

module.exports = { leer, guardar, escribirTexto, nombreDe, PREFIJO };
