import { z } from 'zod';

import type { Cents } from './money';

/** Formas de pagamento sugeridas na compra (a pessoa pode escrever outra). */
export const PURCHASE_PAYMENTS = [
  'Pix',
  'Boleto',
  'Dinheiro',
  'Cartão de crédito',
  'Cartão de débito',
  'Transferência',
] as const;

/** Onde o fornecedor vende (links do fornecedor). */
export const SUPPLIER_CHANNELS = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'site', label: 'Site' },
  { value: 'mercado-livre', label: 'Mercado Livre' },
  { value: 'shopee', label: 'Shopee' },
  { value: 'amazon', label: 'Amazon' },
  { value: 'outro', label: 'Outro' },
] as const;
export type SupplierChannel = (typeof SUPPLIER_CHANNELS)[number]['value'];

export interface SupplierLink {
  name: string;
  channel: SupplierChannel;
  url: string;
}

const digitos = (v: string) => v.replace(/\D/g, '');

export const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Digite o nome do fornecedor').max(120, 'Use até 120 letras'),
  phone: z.string().refine((v) => {
    const d = digitos(v);
    return d === '' || (d.length >= 10 && d.length <= 11);
  }, 'Telefone com DDD, ex.: (14) 99112-1573'),
  link: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || /^https?:\/\//i.test(v), 'Comece o link com http:// ou https://'),
  notes: z.string().trim().max(2000, 'Use até 2000 letras'),
});
export type SupplierValues = z.input<typeof supplierSchema>;
export const emptySupplier: SupplierValues = { name: '', phone: '', link: '', notes: '' };

export function supplierRow(v: SupplierValues) {
  return {
    name: v.name.trim(),
    phone: digitos(v.phone) || null,
    link: v.link.trim() || null,
    notes: v.notes.trim() || null,
  };
}

/**
 * Custo médio ponderado (decisão de 07/12/2026): o saldo que já existia entra com o custo antigo,
 * o que chegou entra com o custo pago. Saldo negativo conta como zero.
 */
export function weightedAverageCost(
  stockQty: number,
  currentCost: Cents,
  inQty: number,
  inCost: Cents,
): Cents {
  const antes = Math.max(stockQty, 0);
  if (antes + inQty <= 0) return inCost;
  return Math.round((antes * currentCost + inQty * inCost) / (antes + inQty));
}

const INTEIRAS = new Set(['un', 'cx', 'pct']);

/** Quanto repor: 2 × mínimo − saldo (decisão de 07/12/2026). Unidade inteira arredonda para cima. */
export function restockSuggestion(minStock: number, quantity: number, unit: string): number {
  if (minStock <= 0 || quantity >= minStock) return 0;
  const s = 2 * minStock - quantity;
  return INTEIRAS.has(unit) ? Math.ceil(s) : Math.round(s * 1000) / 1000;
}

export interface PurchaseLineInput {
  productId: string | null;
  description: string;
  quantity: number;
  unitCostCents: Cents;
}

export function purchaseTotal(lines: PurchaseLineInput[]): Cents {
  return lines.reduce((s, l) => s + Math.round((l.quantity || 0) * l.unitCostCents), 0);
}

export type PurchaseProblem = 'supplier' | 'lines' | 'due' | 'payment' | 'installments';

/** Confere a compra antes de enviar. Devolve os problemas (vazio = pode enviar). */
export function checkPurchase(input: {
  supplierId: string;
  lines: PurchaseLineInput[];
  purchasedAt: string;
  dueDate: string;
  payment: string;
  installments: number | null;
}): Partial<Record<PurchaseProblem, string>> {
  const e: Partial<Record<PurchaseProblem, string>> = {};
  if (!input.supplierId) e.supplier = 'Escolha o fornecedor';
  const validas = input.lines.filter(
    (l) => (l.productId || l.description.trim()) && l.quantity > 0 && l.unitCostCents > 0,
  );
  if (!validas.length) e.lines = 'Coloque pelo menos um item com quantidade e valor';
  if (input.dueDate && input.purchasedAt && input.dueDate < input.purchasedAt)
    e.due = 'O vencimento não pode ser antes da compra';
  if (!input.payment.trim()) e.payment = 'Escolha ou escreva a forma de pagamento';
  if (
    input.installments !== null &&
    (!Number.isInteger(input.installments) || input.installments < 1 || input.installments > 48)
  )
    e.installments = 'De 1 a 48 parcelas';
  return e;
}

export function buildPurchasePayload(input: {
  id: string;
  supplierId: string | null;
  purchasedAt: string;
  dueDate: string | null;
  payment: string;
  installments: number | null;
  notes?: string;
  paid: boolean;
  receive: boolean;
  updateCost: boolean;
  lines: PurchaseLineInput[];
}) {
  return {
    id: input.id,
    supplier_id: input.supplierId || null,
    purchased_at: input.purchasedAt,
    due_date: input.dueDate || null,
    payment_method: input.payment.trim() || null,
    installments: input.installments,
    notes: input.notes?.trim() || null,
    paid: input.paid,
    receive: input.receive,
    update_cost: input.updateCost,
    items: input.lines
      .filter((l) => (l.productId || l.description.trim()) && l.quantity > 0)
      .map((l) => ({
        product_id: l.productId || null,
        description: l.description.trim() || null,
        quantity: l.quantity,
        unit_cost_cents: l.unitCostCents,
      })),
  };
}
