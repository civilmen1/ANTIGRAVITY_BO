import { File, Paths } from 'expo-file-system';

const archivo = (nombre) => new File(Paths.document, nombre);

export async function leer(nombre, porDefecto) {
  try {
    const f = archivo(nombre);
    if (!f.exists) return porDefecto;
    return JSON.parse(await f.text());
  } catch {
    return porDefecto;
  }
}

export function guardar(nombre, valor) {
  try {
    const f = archivo(nombre);
    if (!f.exists) f.create();
    f.write(JSON.stringify(valor));
  } catch (e) {
    console.warn('No se pudo guardar', nombre, e);
  }
}

// Guarda un archivo de texto para compartir (DXF) y devuelve su URI.
export function escribirTexto(nombre, texto) {
  const f = new File(Paths.cache, nombre);
  if (f.exists) f.delete();
  f.create();
  f.write(texto);
  return f.uri;
}
