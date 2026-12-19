import { decodeCsvBytes } from '@evo/core';
import * as DocumentPicker from 'expo-document-picker';

import { lerBytes } from './arquivo';

/** Escolhe o extrato (OFX ou CSV) no aparelho. `null` = cancelou. Bancos costumam salvar em Windows-1252, que o leitor reconhece. */
export async function escolherExtrato(): Promise<{ nome: string; texto: string } | null> {
  // O Android não conhece o tipo do .ofx: o seletor aceita qualquer arquivo e a conferência é pelo conteúdo.
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  const arq = r.canceled ? null : r.assets[0];
  if (!arq) return null;
  if (!/\.(ofx|csv|txt)$/i.test(arq.name)) throw new Error('Use o extrato em OFX ou CSV, baixado no app do banco.');
  if ((arq.size ?? 0) > 5_000_000) throw new Error('O arquivo passa de 5 MB. Exporte um período menor.');
  return { nome: arq.name, texto: decodeCsvBytes(await lerBytes(arq.uri)) };
}
