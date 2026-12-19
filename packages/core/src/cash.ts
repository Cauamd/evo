/** Caixa: resumo de uma sessão. Espelha `cash_expected` do banco (que é quem decide); aqui só mostra. */

import { formatBRL } from './money';

export type CashEntryKind = 'sale' | 'refund' | 'withdrawal' | 'deposit' | 'receivable';
export type CashMethod = 'cash' | 'pix' | 'card';

export interface CashEntryLike {
  kind: CashEntryKind;
  method: CashMethod;
  amountCents: number;
}

export const CASH_KIND_LABEL: Record<CashEntryKind, string> = {
  sale: 'Venda',
  refund: 'Estorno',
  withdrawal: 'Sangria',
  deposit: 'Suprimento',
  receivable: 'Fiado recebido',
};

/** Entra (+1) ou sai (-1) do caixa. */
export const cashSign = (k: CashEntryKind): 1 | -1 => (k === 'sale' || k === 'deposit' || k === 'receivable' ? 1 : -1);

export interface CashSummary {
  openingCents: number;
  /** Vendas, fiado recebido e estornos, por forma de pagamento. */
  byMethod: Record<CashMethod, number>;
  salesCents: number;
  /** Fiado recebido depois da venda. */
  receivablesCents: number;
  refundsCents: number;
  withdrawalsCents: number;
  depositsCents: number;
  /** Dinheiro que deveria estar na gaveta. */
  expectedCashCents: number;
  /** Tudo que entrou menos o que saiu, todas as formas. */
  netTotalCents: number;
}

export function cashSummary(openingCents: number, entries: CashEntryLike[]): CashSummary {
  const byMethod: Record<CashMethod, number> = { cash: 0, pix: 0, card: 0 };
  let salesCents = 0;
  let receivablesCents = 0;
  let refundsCents = 0;
  let withdrawalsCents = 0;
  let depositsCents = 0;
  let cashMoves = 0;
  let net = 0;
  for (const e of entries) {
    const signed = cashSign(e.kind) * e.amountCents;
    net += signed;
    if (e.kind === 'sale' || e.kind === 'refund' || e.kind === 'receivable') byMethod[e.method] += signed;
    if (e.kind === 'sale') salesCents += e.amountCents;
    if (e.kind === 'receivable') receivablesCents += e.amountCents;
    if (e.kind === 'refund') refundsCents += e.amountCents;
    if (e.kind === 'withdrawal') withdrawalsCents += e.amountCents;
    if (e.kind === 'deposit') depositsCents += e.amountCents;
    if (e.method === 'cash') cashMoves += signed;
  }
  return {
    openingCents,
    byMethod,
    salesCents,
    receivablesCents,
    refundsCents,
    withdrawalsCents,
    depositsCents,
    expectedCashCents: openingCents + cashMoves,
    netTotalCents: openingCents + net,
  };
}

/** contado − esperado. Negativo = falta dinheiro. */
export const cashDifference = (countedCents: number, expectedCents: number): number => countedCents - expectedCents;

/** Resultado do fechamento em palavras: "Faltaram R$ 5,00", "Sobraram R$ 2,00" ou "Bateu certinho". */
export function cashDifferenceText(differenceCents: number): string {
  if (differenceCents === 0) return 'Bateu certinho';
  return differenceCents < 0 ? `Faltaram ${formatBRL(-differenceCents)}` : `Sobraram ${formatBRL(differenceCents)}`;
}

/**
 * Sangria não passa do dinheiro que tem na gaveta (o banco recusa do mesmo jeito, com a mesma frase).
 * Devolve a mensagem em português ou `null` se pode tirar.
 */
export function withdrawalLimitMessage(drawerCents: number, amountCents: number): string | null {
  const tem = Math.max(0, drawerCents);
  if (amountCents <= tem) return null;
  return `Só tem ${formatBRL(tem)} na gaveta. Não dá para tirar mais do que isso.`;
}
