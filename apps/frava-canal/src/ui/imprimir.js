import * as Print from 'expo-print';
import { compartir } from '../data/compartir';

// Nativo: vista previa con el diálogo de impresión, o PDF por printToFileAsync y hoja de compartir.
export async function abrirDocumento(html, { vistaPrevia, titulo, apaisado }) {
  const opciones = { html, width: apaisado ? 1191 : 595, height: 842 };
  if (vistaPrevia) {
    return Print.printAsync(apaisado ? { ...opciones, orientation: Print.Orientation.landscape } : opciones);
  }
  const { uri } = await Print.printToFileAsync(opciones);
  await compartir(uri, { mimeType: 'application/pdf', titulo });
}
