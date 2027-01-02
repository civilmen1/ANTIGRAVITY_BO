import * as Sharing from 'expo-sharing';

// Nativo: hoja de compartir del sistema, como antes.
export function compartir(uri, { mimeType, titulo } = {}) {
  return Sharing.shareAsync(uri, { mimeType, dialogTitle: titulo });
}
