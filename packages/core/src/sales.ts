import type { Cents } from './money';

/**
 * Regras puras de venda (espelham create_sale no banco, que é quem decide de verdade).
 * Valores em centavos; quantidades podem ter até 3 casas (kg, litro).
 */

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Dinheiro' },
  { value: 'pix', label: 'Pix' },
  { value: 'card', label: 'Cartão' },
  { value: 'store_credit', label: 'Fiado' },
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['value'];

export function paymentLabel(method: string): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;
}

export interface SaleLineInput {
  quantity: number;
  unitPriceCents: Cents;
  discountCents?: Cents;
  surchargeCents?: Cents;
}

/** Quantidade × preço, arredondado ao centavo (como o banco faz). */
export function lineGross(line: SaleLineInput): Cents {
  return Math.round(line.quantity * line.unitPriceCents);
}

/** Total da linha: bruto − desconto + acréscimo. */
export function lineTotal(line: SaleLineInput): Cents {
  return lineGross(line) - (line.discountCents ?? 0) + (line.surchargeCents ?? 0);
}

export interface SaleTotals {
  subtotalCents: Cents;
  totalCents: Cents;
}

export function saleTotals(
  lines: SaleLineInput[],
  discountCents = 0,
  surchargeCents = 0,
): SaleTotals {
  const subtotalCents = lines.reduce((s, l) => s + lineTotal(l), 0);
  return { subtotalCents, totalCents: subtotalCents - discountCents + surchargeCents };
}

/** Desconto em % sobre um valor, em centavos. */
export function discountFromPercent(baseCents: Cents, percent: number): Cents {
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.round((baseCents * Math.min(percent, 100)) / 100);
}

export interface PaymentInput {
  method: PaymentMethod;
  amountCents: Cents;
  /** Só dinheiro: quanto o cliente entregou. */
  receivedCents?: Cents | null;
  /** Só fiado: vencimento (aaaa-mm-dd). */
  dueDate?: string | null;
}

/** Quanto ainda falta pagar (negativo = pagou a mais). */
export function remainingToPay(
  totalCents: Cents,
  payments: Pick<PaymentInput, 'amountCents'>[],
): Cents {
  return totalCents - payments.reduce((s, p) => s + p.amountCents, 0);
}

/** Troco do dinheiro: recebido − valor (nunca negativo). */
export function changeFor(receivedCents: Cents | null | undefined, amountCents: Cents): Cents {
  if (receivedCents == null) return 0;
  return Math.max(0, receivedCents - amountCents);
}

export type SaleProblem =
  | { kind: 'no_items' }
  | { kind: 'bad_quantity'; index: number }
  | { kind: 'discount_too_big'; index: number }
  | { kind: 'total_negative' }
  | { kind: 'payments_mismatch'; remainingCents: Cents }
  | { kind: 'cash_short'; index: number }
  | { kind: 'credit_needs_customer' }
  | { kind: 'credit_needs_due_date'; index: number };

/** Confere a venda antes de enviar. Lista vazia = pode enviar. */
export function checkSale(input: {
  lines: SaleLineInput[];
  discountCents?: Cents;
  surchargeCents?: Cents;
  payments: PaymentInput[];
  customerId?: string | null;
}): SaleProblem[] {
  const problems: SaleProblem[] = [];
  if (input.lines.length === 0) problems.push({ kind: 'no_items' });
  input.lines.forEach((l, index) => {
    if (!(l.quantity > 0)) problems.push({ kind: 'bad_quantity', index });
    else if ((l.discountCents ?? 0) > lineGross(l) + (l.surchargeCents ?? 0))
      problems.push({ kind: 'discount_too_big', index });
  });
  const { totalCents } = saleTotals(input.lines, input.discountCents, input.surchargeCents);
  if (totalCents < 0) problems.push({ kind: 'total_negative' });
  const remaining = remainingToPay(totalCents, input.payments);
  if (remaining !== 0) problems.push({ kind: 'payments_mismatch', remainingCents: remaining });
  input.payments.forEach((p, index) => {
    if (p.method === 'cash' && p.receivedCents != null && p.receivedCents < p.amountCents)
      problems.push({ kind: 'cash_short', index });
    if (p.method === 'store_credit' && !p.dueDate)
      problems.push({ kind: 'credit_needs_due_date', index });
  });
  if (input.payments.some((p) => p.method === 'store_credit') && !input.customerId)
    problems.push({ kind: 'credit_needs_customer' });
  return problems;
}

/**
 * Aviso enquanto a pessoa monta a venda (antes de confirmar): desconto maior que o item ou que o total.
 * A frase é a mesma que a conferência final mostra; "item N" ajuda a achar a linha.
 */
export function saleDiscountWarning(input: { lines: SaleLineInput[]; discountCents?: Cents; surchargeCents?: Cents }): string | null {
  const index = input.lines.findIndex((l) => l.quantity > 0 && (l.discountCents ?? 0) > lineGross(l) + (l.surchargeCents ?? 0));
  if (index >= 0) return `Item ${index + 1}: ${saleProblemMessage({ kind: 'discount_too_big', index })}`;
  const { totalCents } = saleTotals(input.lines, input.discountCents, input.surchargeCents);
  return totalCents < 0 ? saleProblemMessage({ kind: 'total_negative' }) : null;
}

/** Mensagem em português para o primeiro problema. */
export function saleProblemMessage(p: SaleProblem): string {
  switch (p.kind) {
    case 'no_items':
      return 'Adicione pelo menos um item.';
    case 'bad_quantity':
      return 'A quantidade precisa ser maior que zero.';
    case 'discount_too_big':
      return 'O desconto do item é maior que o valor dele.';
    case 'total_negative':
      return 'O desconto é maior que o total da venda.';
    case 'payments_mismatch':
      return p.remainingCents > 0
        ? 'Ainda falta receber parte do valor.'
        : 'Os pagamentos passam do total da venda.';
    case 'cash_short':
      return 'O dinheiro recebido não cobre o valor.';
    case 'credit_needs_customer':
      return 'Venda fiado precisa de cliente.';
    case 'credit_needs_due_date':
      return 'Informe o vencimento do fiado.';
  }
}

/** Corpo da RPC create_sale. */
export interface CreateSalePayload {
  id: string;
  customer_id: string | null;
  discount_cents: number;
  surcharge_cents: number;
  notes: string | null;
  /** Hora da venda no aparelho (fila offline). Sem ela, vale a hora do servidor. */
  sold_at?: string;
  /** Unidade de quando a venda foi feita (F4 T4). Sem ela, vale a unidade em uso no servidor. */
  unit_id?: string;
  items: {
    product_id: string;
    quantity: number;
    unit_price_cents: number;
    discount_cents: number;
    surcharge_cents: number;
  }[];
  payments: {
    method: PaymentMethod;
    amount_cents: number;
    received_cents: number | null;
    due_date: string | null;
  }[];
}

export function buildSalePayload(input: {
  id: string;
  customerId?: string | null;
  discountCents?: Cents;
  surchargeCents?: Cents;
  notes?: string | null;
  soldAt?: string;
  unitId?: string | null;
  lines: (SaleLineInput & { productId: string })[];
  payments: PaymentInput[];
}): CreateSalePayload {
  return {
    id: input.id,
    ...(input.soldAt ? { sold_at: input.soldAt } : {}),
    ...(input.unitId ? { unit_id: input.unitId } : {}),
    customer_id: input.customerId || null,
    discount_cents: input.discountCents ?? 0,
    surcharge_cents: input.surchargeCents ?? 0,
    notes: input.notes?.trim() || null,
    items: input.lines.map((l) => ({
      product_id: l.productId,
      quantity: l.quantity,
      unit_price_cents: l.unitPriceCents,
      discount_cents: l.discountCents ?? 0,
      surcharge_cents: l.surchargeCents ?? 0,
    })),
    payments: input.payments.map((p) => ({
      method: p.method,
      amount_cents: p.amountCents,
      received_cents: p.method === 'cash' ? (p.receivedCents ?? null) : null,
      due_date: p.method === 'store_credit' ? (p.dueDate ?? null) : null,
    })),
  };
}

/**
 * Lucro e margem. O % é a margem sobre o preço: lucro ÷ preço de venda (ADR 0026, decisão P1).
 * Ex.: vende por R$ 45,90 com custo de R$ 19,05 → lucro R$ 26,85 e 58% de margem.
 * Sem custo informado, 0% (não dá para saber o lucro); sem preço, 0%.
 */
export function profitOf(
  revenueCents: Cents,
  costCents: Cents,
): { profitCents: Cents; percent: number } {
  const profitCents = revenueCents - costCents;
  return { profitCents, percent: costCents > 0 && revenueCents > 0 ? (profitCents / revenueCents) * 100 : 0 };
}

/** Indicadores de compras de um cliente (a partir das vendas confirmadas). */
export function customerIndicators(sales: { totalCents: Cents; soldAt: string; status: string }[]) {
  const ok = sales.filter((s) => s.status === 'confirmed');
  const totalCents = ok.reduce((s, x) => s + x.totalCents, 0);
  const last = ok.reduce<string | null>((m, s) => (!m || s.soldAt > m ? s.soldAt : m), null);
  return {
    purchases: ok.length,
    totalCents,
    avgTicketCents: ok.length ? Math.round(totalCents / ok.length) : 0,
    lastPurchaseAt: last,
  };
}
