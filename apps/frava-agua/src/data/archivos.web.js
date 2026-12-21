// Web: los bytes se escriben como Blob (almacen.web.js) y se leen desde la URL que da DocumentPicker.
const { escribirTexto } = require('../../../frava-canal/src/data/almacen.web');

function escribirBytes(nombre, bytes) {
  return escribirTexto(nombre, bytes);
}

async function leerBytes(origen) {
  if (origen && typeof origen.arrayBuffer === 'function') return new Uint8Array(await origen.arrayBuffer());
  const respuesta = await fetch(origen);
  if (!respuesta.ok) throw new Error(`No se pudo leer el archivo (${respuesta.status}).`);
  return new Uint8Array(await respuesta.arrayBuffer());
}

module.exports = { escribirBytes, leerBytes };
