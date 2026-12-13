/** Ajudas de texto para as telas (pt-BR). */

import type { ExportKind } from './subscription';

/** Termina a frase com ponto sem dobrar: "Agora: 9 un." não vira "9 un..". */
export function fimDeFrase(texto: string): string {
  const t = texto.trimEnd();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** "1 pronta", "2 prontas", "0 prontas". */
export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

const NOME_ARQUIVO: Record<ExportKind, string> = {
  customers: 'clientes',
  products: 'produtos',
  sales: 'vendas',
  purchases: 'compras',
};

/** Nome da planilha exportada, em português: "evo-vendas.csv". */
export function exportFileName(kind: ExportKind): string {
  return `evo-${NOME_ARQUIVO[kind]}.csv`;
}
