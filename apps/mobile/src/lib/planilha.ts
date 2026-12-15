import { decodeCsvBytes } from '@evo/core';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import Papa from 'papaparse';

export interface PlanilhaLida {
  nome: string;
  /** Primeira linha = cabeçalho. */
  matriz: string[][];
}

/**
 * Deixa a pessoa escolher um arquivo CSV no aparelho e devolve as linhas como texto.
 * `null` = cancelou. Lança Error com mensagem em português para o que não dá para ler.
 * Excel (.xlsx) fica só na web: a leitura dele não foi validada no motor do celular.
 */
export async function escolherPlanilha(): Promise<PlanilhaLida | null> {
  // Só arquivos de texto/CSV no seletor (D20). Alguns aparelhos marcam o .csv como "vnd.ms-excel" ou "csv" genérico.
  const r = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', 'application/csv', 'text/plain', 'application/vnd.ms-excel'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (r.canceled) return null;
  const arq = r.assets[0];
  if (!arq) return null;
  const nome = arq.name;
  const minusculo = nome.toLowerCase();
  if (minusculo.endsWith('.xlsx') || minusculo.endsWith('.xls'))
    throw new Error('No app, importe um arquivo .csv: no Excel use Arquivo, Salvar como, CSV. Para importar o .xlsx direto, use o Evo no navegador.');
  if (!minusculo.endsWith('.csv') && !minusculo.endsWith('.txt')) throw new Error('Use um arquivo .csv (planilha salva como CSV).');
  if ((arq.size ?? 0) > 5_000_000) throw new Error('O arquivo é grande demais. Divida a planilha em partes menores.');
  const bytes = await new File(arq.uri).bytes();
  const texto = decodeCsvBytes(bytes);
  const lido = Papa.parse<string[]>(texto, { skipEmptyLines: 'greedy', delimiter: '' });
  const matriz = lido.data.map((linha) => linha.map((c) => String(c ?? '')));
  if (matriz.length < 2) throw new Error('A planilha não tem linhas para importar. A primeira linha deve ter os nomes das colunas.');
  return { nome, matriz };
}
