/** Detalhe de vendas e compras por período (RPCs `sales_breakdown` e `purchases_breakdown`). Valores em centavos. */
type Raw = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const opt = (v: unknown) => (v == null ? null : Number(v));
const list = (v: unknown) => (Array.isArray(v) ? (v as Raw[]) : []);

export interface SalesBreakdownItem {
  id: string;
  saleId: string;
  number: number;
  soldAt: string;
  customerName: string | null;
  productName: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
  /** Já com a parte do desconto ou acréscimo dado na venda inteira. */
  totalCents: number;
  /** null quando a pessoa não pode ver custo. */
  costCents: number | null;
}

export interface SalesBreakdown {
  totalCents: number;
  costCents: number | null;
  count: number;
  quantity: number;
  itemsCount: number;
  byPeriod: { period: string; totalCents: number; costCents: number | null }[];
  topProducts: { productId: string; name: string; quantity: number; totalCents: number; costCents: number | null }[];
  byCategory: { name: string; totalCents: number }[];
  byCustomer: { customerId: string | null; name: string; totalCents: number }[];
  items: SalesBreakdownItem[];
}

export function parseSalesBreakdown(raw: unknown): SalesBreakdown {
  const r = (raw ?? {}) as Raw;
  return {
    totalCents: num(r.total_cents),
    costCents: opt(r.cost_cents),
    count: num(r.count),
    quantity: num(r.quantity),
    itemsCount: num(r.items_count),
    byPeriod: list(r.by_period).map((p) => ({ period: String(p.period), totalCents: num(p.total_cents), costCents: opt(p.cost_cents) })),
    topProducts: list(r.top_products).map((p) => ({
      productId: String(p.product_id),
      name: String(p.name),
      quantity: num(p.quantity),
      totalCents: num(p.total_cents),
      costCents: opt(p.cost_cents),
    })),
    byCategory: list(r.by_category).map((p) => ({ name: String(p.name), totalCents: num(p.total_cents) })),
    byCustomer: list(r.by_customer).map((p) => ({
      customerId: (p.customer_id as string | null) ?? null,
      name: String(p.name),
      totalCents: num(p.total_cents),
    })),
    items: list(r.items).map((i) => ({
      id: String(i.id),
      saleId: String(i.sale_id),
      number: num(i.number),
      soldAt: String(i.sold_at),
      customerName: (i.customer_name as string | null) ?? null,
      productName: String(i.product_name),
      unit: String(i.unit ?? 'un'),
      quantity: num(i.quantity),
      unitPriceCents: num(i.unit_price_cents),
      totalCents: num(i.total_cents),
      costCents: opt(i.cost_cents),
    })),
  };
}

export interface PurchasesBreakdownRow {
  id: string;
  number: number;
  purchasedAt: string;
  dueDate: string | null;
  paid: boolean;
  method: string | null;
  installments: number;
  supplierName: string;
  totalCents: number;
  items: { description: string; quantity: number }[];
}

export interface PurchasesBreakdown {
  totalCents: number;
  paidCents: number;
  count: number;
  byPeriod: { period: string; totalCents: number }[];
  bySupplier: { supplierId: string | null; name: string; totalCents: number }[];
  byMethod: { method: string | null; totalCents: number }[];
  rows: PurchasesBreakdownRow[];
}

export function parsePurchasesBreakdown(raw: unknown): PurchasesBreakdown {
  const r = (raw ?? {}) as Raw;
  return {
    totalCents: num(r.total_cents),
    paidCents: num(r.paid_cents),
    count: num(r.count),
    byPeriod: list(r.by_period).map((p) => ({ period: String(p.period), totalCents: num(p.total_cents) })),
    bySupplier: list(r.by_supplier).map((p) => ({
      supplierId: (p.supplier_id as string | null) ?? null,
      name: String(p.name),
      totalCents: num(p.total_cents),
    })),
    byMethod: list(r.by_method).map((p) => ({ method: (p.method as string | null) ?? null, totalCents: num(p.total_cents) })),
    rows: list(r.rows).map((p) => ({
      id: String(p.id),
      number: num(p.number),
      purchasedAt: String(p.purchased_at),
      dueDate: (p.due_date as string | null) ?? null,
      paid: p.paid === true,
      method: (p.method as string | null) ?? null,
      installments: num(p.installments) || 1,
      supplierName: String(p.supplier_name),
      totalCents: num(p.total_cents),
      items: list(p.items).map((i) => ({ description: String(i.description), quantity: num(i.quantity) })),
    })),
  };
}

/** Todos os dias (ou meses, AAAA-MM-01) do intervalo, para o gráfico não pular período sem movimento. */
export function periodKeys(from: string, to: string, group: 'day' | 'month'): string[] {
  const out: string[] = [];
  const end = group === 'month' ? `${to.slice(0, 7)}-01` : to;
  const cur = new Date(`${group === 'month' ? `${from.slice(0, 7)}-01` : from}T12:00:00Z`);
  for (let i = 0; i < 2000; i++) {
    const k = cur.toISOString().slice(0, 10);
    if (k > end) break;
    out.push(k);
    if (group === 'month') cur.setUTCMonth(cur.getUTCMonth() + 1);
    else cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
