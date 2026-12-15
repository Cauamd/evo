/** Contas a pagar: situação, totais e agrupamento por vencimento. Valores em centavos. */
export type PayableStatus = 'paid' | 'overdue' | 'due_soon' | 'open';

export interface PayableLike {
  amountCents: number;
  dueOn: string; // YYYY-MM-DD
  paidAt: string | null;
}

export const PAYABLE_STATUS_LABEL: Record<PayableStatus, string> = {
  paid: 'Paga',
  overdue: 'Atrasada',
  due_soon: 'Vence em breve',
  open: 'A pagar',
};

const DAY = 86_400_000;
const dayNumber = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY);

/** Dias até o vencimento (negativo = atrasada). */
export function daysUntil(dueOn: string, today: string): number {
  return dayNumber(dueOn) - dayNumber(today);
}

/** "Vence em breve" = hoje até 3 dias à frente. */
export function payableStatus(p: PayableLike, today: string): PayableStatus {
  if (p.paidAt) return 'paid';
  const d = daysUntil(p.dueOn, today);
  if (d < 0) return 'overdue';
  return d <= 3 ? 'due_soon' : 'open';
}

export function payableTotals(list: PayableLike[], today: string) {
  const t = { openCents: 0, overdueCents: 0, dueSoonCents: 0, paidCents: 0 };
  for (const p of list) {
    const s = payableStatus(p, today);
    if (s === 'paid') t.paidCents += p.amountCents;
    else {
      t.openCents += p.amountCents;
      if (s === 'overdue') t.overdueCents += p.amountCents;
      if (s === 'due_soon') t.dueSoonCents += p.amountCents;
    }
  }
  return t;
}

export function payableDueText(dueOn: string, today: string): string {
  const d = daysUntil(dueOn, today);
  if (d === 0) return 'vence hoje';
  if (d === 1) return 'vence amanhã';
  if (d > 1) return `vence em ${d} dias`;
  return d === -1 ? 'venceu ontem' : `venceu há ${-d} dias`;
}

/** Compra como aparece em Contas a pagar (P2): só o necessário para a lista e os totais. */
export interface PurchaseDebtSource {
  id: string;
  number: number;
  supplierName: string | null;
  status: string;
  totalCents: number;
  /** aaaa-mm-dd, ou data e hora. */
  purchasedAt: string;
  dueDate: string | null;
  paidAt: string | null;
}

export interface PurchaseDebt extends PayableLike {
  purchaseId: string;
  description: string;
  supplier: string | null;
}

/**
 * Compras que entram em Contas a pagar: abertas (não canceladas) e ainda não pagas, mais as pagas nos últimos
 * 30 dias, para dar para desfazer. Sem vencimento, vale a data da compra (já está para pagar).
 */
export function purchaseDebts(purchases: readonly PurchaseDebtSource[], today: string): PurchaseDebt[] {
  return purchases
    .filter((p) => p.status === 'open' && p.totalCents > 0 && (!p.paidAt || daysUntil(p.paidAt.slice(0, 10), today) >= -30))
    .map((p) => ({
      purchaseId: p.id,
      description: `Compra #${p.number}`,
      supplier: p.supplierName,
      amountCents: p.totalCents,
      dueOn: p.dueDate ?? p.purchasedAt.slice(0, 10),
      paidAt: p.paidAt,
    }));
}
