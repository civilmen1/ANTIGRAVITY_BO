import { File, Paths } from 'expo-file-system';
import { escribirTexto } from '../../../frava-canal/src/data/almacen';

export function escribirBytes(nombre, bytes) {
  return escribirTexto(nombre, bytes);
}

export function leerBytes(uri) {
  return new File(uri).bytes();
}
