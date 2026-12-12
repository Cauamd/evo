import { toCsv } from '@evo/core';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

/** "R$" sem o símbolo, com vírgula: 1234,56 (o Excel em português abre direto). */
export const reais = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');

/** Grava a planilha no cache do aparelho e abre o "Compartilhar" (WhatsApp, e-mail, Drive...). Nunca lança erro para a tela. */
export async function compartilharCsv(nomeArquivo: string, linhas: string[][]): Promise<void> {
  try {
    // BOM no começo: sem ele o Excel mostra os acentos errados.
    const texto = `\uFEFF${toCsv(linhas)}`;
    const arquivo = new File(Paths.cache, nomeArquivo);
    if (arquivo.exists) arquivo.delete();
    arquivo.create();
    arquivo.write(texto);
    if (!(await Sharing.isAvailableAsync())) return Alert.alert('Compartilhar indisponível', 'Este aparelho não tem como compartilhar arquivos.');
    await Sharing.shareAsync(arquivo.uri, { mimeType: 'text/csv', dialogTitle: 'Planilha', UTI: 'public.comma-separated-values-text' });
  } catch {
    Alert.alert('Não deu para exportar', 'Tente de novo em instantes.');
  }
}
