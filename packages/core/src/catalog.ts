import { z } from 'zod';

import type { Cents } from './money';

/** Produtos, insumos e serviços; unidades; estoque. */

export const PRODUCT_KINDS = [
  { value: 'product', label: 'Produto', plural: 'Produtos' },
  { value: 'supply', label: 'Insumo', plural: 'Insumos' },
  { value: 'service', label: 'Serviço', plural: 'Serviços' },
] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number]['value'];

export function kindLabel(kind: string): string {
  return PRODUCT_KINDS.find((k) => k.value === kind)?.label ?? kind;
}

export const UNITS = [
  { value: 'un', label: 'Unidade', short: 'un.', decimals: 0 },
  { value: 'kg', label: 'Quilo', short: 'kg', decimals: 3 },
  { value: 'g', label: 'Grama', short: 'g', decimals: 0 },
  { value: 'l', label: 'Litro', short: 'L', decimals: 3 },
  { value: 'ml', label: 'Mililitro', short: 'ml', decimals: 0 },
  { value: 'm', label: 'Metro', short: 'm', decimals: 2 },
  { value: 'cx', label: 'Caixa', short: 'cx.', decimals: 0 },
  { value: 'pct', label: 'Pacote', short: 'pct.', decimals: 0 },
] as const;
export type Unit = (typeof UNITS)[number]['value'];

export function unitInfo(unit: string) {
  return UNITS.find((u) => u.value === unit) ?? UNITS[0];
}

/** Unidade inteira (un, cx...) aceita só número inteiro. */
export function unitAllowsFraction(unit: string): boolean {
  return unitInfo(unit).decimals > 0;
}

/** Mensagem quando a quantidade não serve para a unidade (un. só aceita inteiro). */
export const WHOLE_QUANTITY_MESSAGE = 'Este produto é contado em unidades inteiras. Use um número sem vírgula.';

/** Erro de quantidade para a unidade, ou null quando está certa. */
export function quantityUnitError(quantity: number, unit: string): string | null {
  if (!unitAllowsFraction(unit) && !Number.isInteger(quantity)) return WHOLE_QUANTITY_MESSAGE;
  return null;
}

/** 2.5 kg -> "2,5 kg"; 3 un -> "3 un.". Saldo fracionado em un. (dado antigo) aparece com a fração, nunca arredondado. */
export function formatQuantity(quantity: number, unit = 'un'): string {
  const info = unitInfo(unit);
  const casas = Number.isInteger(quantity) ? info.decimals : Math.max(info.decimals, 3);
  const n = quantity.toLocaleString('pt-BR', { maximumFractionDigits: casas });
  return `${n} ${info.short}`;
}

/** Item da contagem que muda o saldo (o que vai aparecer na confirmação). */
export interface StockCountDiff {
  productId: string;
  name: string;
  unit: string;
  before: number;
  counted: number;
  diff: number;
}

/** Diferenças da contagem: só os itens contados cujo número difere do sistema. */
export function stockCountDiffs(
  products: { id: string; name: string; unit: string; stock: number }[],
  counted: Record<string, number>,
): StockCountDiff[] {
  const out: StockCountDiff[] = [];
  for (const p of products) {
    const c = counted[p.id];
    if (c === undefined || !Number.isFinite(c) || c < 0) continue;
    const diff = Math.round((c - p.stock) * 1000) / 1000;
    if (diff !== 0) out.push({ productId: p.id, name: p.name, unit: p.unit, before: p.stock, counted: c, diff });
  }
  return out;
}

/** "Camiseta: 11 un. → 10 un. (−1 un.)" */
export function stockCountDiffText(d: StockCountDiff): string {
  const sinal = d.diff > 0 ? '+' : '−';
  return `${d.name}: ${formatQuantity(d.before, d.unit)} → ${formatQuantity(d.counted, d.unit)} (${sinal}${formatQuantity(Math.abs(d.diff), d.unit)})`;
}

export type StockStatus = 'out' | 'low' | 'ok';

/** Regra 11: saldo igual ou abaixo do mínimo entra em "está acabando". Zero ou menos: "sem estoque". */
export function stockStatus(quantity: number, minStock: number): StockStatus {
  if (quantity <= 0) return 'out';
  if (quantity <= minStock) return 'low';
  return 'ok';
}

export const STOCK_STATUS_LABEL: Record<StockStatus, string> = {
  out: 'Sem estoque',
  low: 'Está acabando',
  ok: 'Em estoque',
};

export const ADJUSTMENT_REASONS = [
  { value: 'loss', label: 'Perda' },
  { value: 'breakage', label: 'Quebra' },
  { value: 'count', label: 'Contagem (inventário)' },
  { value: 'other', label: 'Outro' },
] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number]['value'];

export const MOVEMENT_LABEL: Record<string, string> = {
  initial: 'Saldo inicial',
  entry: 'Entrada',
  sale: 'Venda',
  purchase: 'Compra',
  adjustment: 'Ajuste',
  reversal: 'Estorno de venda',
  count: 'Inventário',
};

export function movementLabel(kind: string, reason?: string | null): string {
  const base = MOVEMENT_LABEL[kind] ?? kind;
  if (kind === 'adjustment' && reason) {
    const r = ADJUSTMENT_REASONS.find((a) => a.value === reason)?.label;
    return r ? `${base}: ${r.toLowerCase()}` : base;
  }
  return base;
}

/** Limites de digitação: bem abaixo do que o banco aguenta, para o erro aparecer no campo e nenhum dígito se perder. */
export const MAX_QUANTITY = 9_999_999;
export const MAX_QUANTITY_MESSAGE = 'No máximo 9.999.999';
export const MAX_CENTS = 9_999_999_999;
export const MAX_CENTS_MESSAGE = 'No máximo R$ 99.999.999,99';

const centsRule = (msg: string) =>
  z.number({ message: msg }).int().min(0, 'O valor não pode ser negativo').max(MAX_CENTS, MAX_CENTS_MESSAGE);

export const productSchema = z
  .object({
    kind: z.enum(['product', 'supply', 'service']),
    name: z.string().trim().min(2, 'Digite o nome').max(120, 'Use até 120 letras'),
    sku: z.string().trim().max(60, 'Use até 60 caracteres'),
    barcode: z
      .string()
      .trim()
      .regex(/^([0-9A-Za-z-]{4,40})?$/, 'Use de 4 a 40 letras ou números')
      .optional(),
    categoryName: z.string().trim().max(60, 'Use até 60 letras'),
    unit: z.enum(['un', 'kg', 'g', 'l', 'ml', 'm', 'cx', 'pct']),
    priceCents: centsRule('Digite o preço de venda'),
    costCents: centsRule('Digite o custo'),
    minStock: z.number({ message: 'Digite o mínimo' }).min(0, 'O mínimo não pode ser negativo').max(MAX_QUANTITY, MAX_QUANTITY_MESSAGE),
    initialStock: z
      .number({ message: 'Digite a quantidade' })
      .min(0, 'O estoque não pode ser negativo')
      .max(MAX_QUANTITY, MAX_QUANTITY_MESSAGE),
    trackStock: z.boolean(),
    description: z.string().trim().max(1000, 'Use até 1000 letras'),
  })
  .superRefine((v, ctx) => {
    if (v.kind !== 'supply' && v.priceCents <= 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['priceCents'],
        message: 'O preço de venda precisa ser maior que zero',
      });
    }
    if (!unitAllowsFraction(v.unit) && !Number.isInteger(v.initialStock)) {
      ctx.addIssue({
        code: 'custom',
        path: ['initialStock'],
        message: 'Use um número inteiro para esta unidade',
      });
    }
  });
export type ProductValues = z.input<typeof productSchema>;

export const adjustStockSchema = z
  .object({
    mode: z.enum(['entry', 'adjustment']),
    /** Entrada: quantidade que chegou. Ajuste: quanto somar (+) ou tirar (−). */
    quantity: z
      .number({ message: 'Digite a quantidade' })
      .refine((n) => n !== 0, 'A quantidade não pode ser zero')
      .refine((n) => Math.abs(n) <= MAX_QUANTITY, MAX_QUANTITY_MESSAGE),
    reason: z.enum(['loss', 'breakage', 'count', 'other']).optional(),
    note: z.string().trim().max(300, 'Use até 300 letras'),
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'entry' && v.quantity < 0)
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Entrada precisa ser positiva' });
    if (v.mode === 'adjustment' && !v.reason)
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Escolha o motivo do ajuste' });
    if (v.mode === 'adjustment' && v.reason === 'other' && v.note.length < 3)
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'Explique o motivo do ajuste' });
  });
export type AdjustStockValues = z.input<typeof adjustStockSchema>;

/** Lucro potencial do estoque de um item. */
export function stockProfitPotential(quantity: number, priceCents: Cents, costCents: Cents): Cents {
  return Math.max(0, Math.round(Math.max(0, quantity) * (priceCents - costCents)));
}
