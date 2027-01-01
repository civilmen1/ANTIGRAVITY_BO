import { File } from 'expo-file-system';
import { Clipboard } from 'react-native';

export async function getDocumentAsync({ type }) {
  const { canceled, result } = await File.pickFileAsync({ mimeTypes: type });
  if (canceled) return { canceled };
  // Android puede devolver una URI de contenido sin extensión.
  const name = result.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ? 'planilla.xlsx' : result.name;
  return { canceled, assets: [{ uri: result.uri, name }] };
}

export const getStringAsync = () => Clipboard.getString();
