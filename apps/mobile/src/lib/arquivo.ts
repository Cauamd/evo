import { File } from 'expo-file-system';
import { Platform } from 'react-native';

/** Bytes de um arquivo escolhido pela pessoa. No navegador o endereço é um blob, que o expo-file-system não lê. */
export async function lerBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS === 'web') return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  return new File(uri).bytes();
}
