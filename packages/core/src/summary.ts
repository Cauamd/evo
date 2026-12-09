import type { Cents } from './money';

/** Resumo de vendas de um período (vem da função sales_summary; o lucro só aparece para quem vê custo). */
export interface SalesSummary {
  from: string;
  to: string;
  totalCents: Cents;
  count: number;
  canceledCount: number;
  averageCents: Cents;
  receivedCents: Cents;
  upfrontCents: Cents;
  fiadoReceivedCents: Cents;
  fiadoOpenCents: Cents;
  costCents: Cents | null;
  profitCents: Cents | null;
  byMethod: { method: string; amountCents: Cents }[];
  byPeriod: { period: string; totalCents: Cents; count: number }[];
  topProducts: { productId: string; name: string; quantity: number; totalCents: Cents }[];
}

export interface PurchasesSummary {
  from: string;
  to: string;
  totalCents: Cents;
  count: number;
  canceledCount: number;
  paidCents: Cents;
  openCents: Cents;
  bySupplier: { supplierId: string | null; name: string; totalCents: Cents; count: number }[];
  byPeriod: { period: string; totalCents: Cents; count: number }[];
}

export interface DashboardMetrics {
  year: number;
  month: number;
  monthTotalCents: Cents;
  monthCount: number;
  monthProfitCents: Cents | null;
  monthByDay: { period: string; totalCents: Cents; count: number }[];
  prevTotalCents: Cents;
  yearTotalCents: Cents;
  yearProfitCents: Cents | null;
  /** 12 totais, de janeiro a dezembro. */
  yearByMonth: Cents[];
  topProducts: { productId: string; name: string; quantity: number; totalCents: Cents }[];
  lowStockCount: number | null;
  payableCents: Cents | null;
  receivableCents: Cents;
  customersCount: number | null;
}

type Raw = Record<string, unknown>;
const n = (v: unknown): number => (v == null ? 0 : Number(v));
const nn = (v: unknown): number | null => (v == null ? null : Number(v));
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? (v as Raw[]) : []);
const period = (r: Raw) => ({ period: String(r.period), totalCents: n(r.total_cents), count: n(r.count) });
const top = (r: Raw) => ({ productId: String(r.product_id), name: String(r.name), quantity: n(r.quantity), totalCents: n(r.total_cents) });

export function parseSalesSummary(raw: unknown): SalesSummary {
  const r = raw as Raw;
  return {
    from: String(r.from),
    to: String(r.to),
    totalCents: n(r.total_cents),
    count: n(r.count),
    canceledCount: n(r.canceled_count),
    averageCents: n(r.average_cents),
    receivedCents: n(r.received_cents),
    upfrontCents: n(r.upfront_cents),
    fiadoReceivedCents: n(r.fiado_received_cents),
    fiadoOpenCents: n(r.fiado_open_cents),
    costCents: nn(r.cost_cents),
    profitCents: nn(r.profit_cents),
    byMethod: arr(r.by_method).map((m) => ({ method: String(m.method), amountCents: n(m.amount_cents) })),
    byPeriod: arr(r.by_period).map(period),
    topProducts: arr(r.top_products).map(top),
  };
}

export function parsePurchasesSummary(raw: unknown): PurchasesSummary {
  const r = raw as Raw;
  return {
    from: String(r.from),
    to: String(r.to),
    totalCents: n(r.total_cents),
    count: n(r.count),
    canceledCount: n(r.canceled_count),
    paidCents: n(r.paid_cents),
    openCents: n(r.open_cents),
    bySupplier: arr(r.by_supplier).map((s) => ({ supplierId: s.supplier_id == null ? null : String(s.supplier_id), name: String(s.name), totalCents: n(s.total_cents), count: n(s.count) })),
    byPeriod: arr(r.by_period).map(period),
  };
}

export function parseDashboardMetrics(raw: unknown): DashboardMetrics {
  const r = raw as Raw;
  return {
    year: n(r.year),
    month: n(r.month),
    monthTotalCents: n(r.month_total_cents),
    monthCount: n(r.month_count),
    monthProfitCents: nn(r.month_profit_cents),
    monthByDay: arr(r.month_by_day).map(period),
    prevTotalCents: n(r.prev_total_cents),
    yearTotalCents: n(r.year_total_cents),
    yearProfitCents: nn(r.year_profit_cents),
    yearByMonth: Array.isArray(r.year_by_month) ? (r.year_by_month as unknown[]).map(n) : [],
    topProducts: arr(r.top_products).map(top).slice(0, 5),
    lowStockCount: nn(r.low_stock_count),
    payableCents: nn(r.payable_cents),
    receivableCents: n(r.receivable_cents),
    customersCount: nn(r.customers_count),
  };
}

export type PeriodPreset = 'today' | 'month' | '3m' | 'year';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Intervalo (yyyy-mm-dd) de um atalho de período, contando de `today`. */
export function periodRange(preset: PeriodPreset, today: Date = new Date()): { from: string; to: string } {
  const to = iso(today);
  if (preset === 'today') return { from: to, to };
  if (preset === 'month') return { from: iso(new Date(today.getFullYear(), today.getMonth(), 1)), to };
  if (preset === '3m') return { from: iso(new Date(today.getFullYear(), today.getMonth() - 2, 1)), to };
  return { from: iso(new Date(today.getFullYear(), 0, 1)), to };
}

/** Agrupa por dia até ~2 meses; acima disso, por mês. */
export function groupFor(from: string, to: string): 'day' | 'month' {
  const dias = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  return dias <= 62 ? 'day' : 'month';
}

/** Variação percentual em relação ao período anterior; null se não há base para comparar. */
export function deltaPercent(current: Cents, previous: Cents): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  card: 'Cartão',
  store_credit: 'Fiado',
};
