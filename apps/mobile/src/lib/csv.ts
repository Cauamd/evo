import { toCsv } from '@evo/core';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { avisar } from '@/ui/evo';

/** "R$" sem o símbolo, com vírgula: 1234,56 (o Excel em português abre direto). */
export const reais = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');

/** Grava a planilha no cache do aparelho e abre o "Compartilhar" (WhatsApp, e-mail, Drive...). Nunca lança erro para a tela. */
export async function compartilharCsv(nomeArquivo: string, linhas: string[][]): Promise<void> {
  try {
    // BOM no começo: sem ele o Excel mostra os acentos errados.
    const texto = `\uFEFF${toCsv(linhas)}`;
    if (Platform.OS === 'web') {
      // O app aberto no navegador não tem cache nem folha de compartilhar: baixa o arquivo.
      const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
      const link = Object.assign(document.createElement('a'), { href: url, download: nomeArquivo });
      link.click();
      URL.revokeObjectURL(url);
      return avisar('Planilha baixada', { detalhe: nomeArquivo });
    }
    const arquivo = new File(Paths.cache, nomeArquivo);
    if (arquivo.exists) arquivo.delete();
    arquivo.create();
    arquivo.write(texto);
    if (!(await Sharing.isAvailableAsync())) return avisar('Compartilhar indisponível', { tom: 'erro', detalhe: 'Este aparelho não tem como compartilhar arquivos.' });
    await Sharing.shareAsync(arquivo.uri, { mimeType: 'text/csv', dialogTitle: 'Planilha', UTI: 'public.comma-separated-values-text' });
  } catch {
    avisar('Não deu para exportar', { tom: 'erro', detalhe: 'Tente de novo em instantes.' });
  }
}
