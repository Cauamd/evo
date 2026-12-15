import {
  buildSalePayload,
  type CreateSalePayload,
  type PaymentInput,
  type PaymentMethod,
  type SaleLineInput,
} from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';
import { useUnitScope } from './units';

export interface SaleItem {
  id: string;
  productId: string;
  description: string;
  quantity: number;
  /** Unidade do produto (un, kg...), para mostrar a quantidade certa. */
  unit: string;
  unitPriceCents: number;
  discountCents: number;
  surchargeCents: number;
  totalCents: number;
}

export interface SalePayment {
  id: string;
  method: PaymentMethod;
  amountCents: number;
  receivedCents: number | null;
  dueDate: string | null;
  paidAt: string | null;
  /** Recebimentos do fiado (parciais ou o total). Vazio nas outras formas. */
  receipts: { amountCents: number; method: string; paidAt: string }[];
}

export interface Sale {
  id: string;
  number: number;
  customerId: string | null;
  customerName: string | null;
  status: 'confirmed' | 'canceled';
  subtotalCents: number;
  discountCents: number;
  surchargeCents: number;
  totalCents: number;
  notes: string | null;
  soldAt: string;
  cancelReason: string | null;
  canceledAt: string | null;
  /** Código do link público do comprovante. */
  receiptToken: string;
  items: SaleItem[];
  payments: SalePayment[];
}

const COLUNAS = `id, number, customer_id, status, subtotal_cents, discount_cents, surcharge_cents, total_cents, notes, sold_at,
  cancel_reason, canceled_at, receipt_token, customers(name),
  sale_items(id, product_id, position, description, quantity, unit_price_cents, discount_cents, surcharge_cents, total_cents, products(unit)),
  sale_payments(id, method, amount_cents, received_cents, due_date, paid_at, receivable_payments(amount_cents, method, paid_at))`;

type Linha = {
  id: string;
  number: number;
  customer_id: string | null;
  status: string;
  subtotal_cents: number;
  discount_cents: number;
  surcharge_cents: number;
  total_cents: number;
  notes: string | null;
  sold_at: string;
  cancel_reason: string | null;
  canceled_at: string | null;
  receipt_token: string;
  customers: { name: string } | null;
  sale_items: {
    id: string;
    product_id: string;
    position: number;
    description: string;
    quantity: number;
    unit_price_cents: number;
    discount_cents: number;
    surcharge_cents: number;
    total_cents: number;
    products: { unit: string } | null;
  }[];
  sale_payments: {
    id: string;
    method: string;
    amount_cents: number;
    received_cents: number | null;
    due_date: string | null;
    paid_at: string | null;
    receivable_payments?: { amount_cents: number; method: string; paid_at: string }[];
  }[];
};

export function toSale(s: Linha): Sale {
  return {
    id: s.id,
    number: Number(s.number),
    customerId: s.customer_id,
    customerName: s.customers?.name ?? null,
    status: s.status === 'canceled' ? 'canceled' : 'confirmed',
    subtotalCents: Number(s.subtotal_cents),
    discountCents: Number(s.discount_cents),
    surchargeCents: Number(s.surcharge_cents),
    totalCents: Number(s.total_cents),
    notes: s.notes,
    soldAt: s.sold_at,
    cancelReason: s.cancel_reason,
    canceledAt: s.canceled_at,
    receiptToken: s.receipt_token,
    items: [...(s.sale_items ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((i) => ({
        id: i.id,
        productId: i.product_id,
        description: i.description,
        quantity: Number(i.quantity),
        unit: i.products?.unit ?? 'un',
        unitPriceCents: Number(i.unit_price_cents),
        discountCents: Number(i.discount_cents),
        surchargeCents: Number(i.surcharge_cents),
        totalCents: Number(i.total_cents),
      })),
    payments: (s.sale_payments ?? []).map((p) => ({
      id: p.id,
      method: p.method as PaymentMethod,
      amountCents: Number(p.amount_cents),
      receivedCents: p.received_cents == null ? null : Number(p.received_cents),
      dueDate: p.due_date,
      paidAt: p.paid_at,
      receipts: (p.receivable_payments ?? [])
        .map((r) => ({ amountCents: Number(r.amount_cents), method: r.method, paidAt: r.paid_at }))
        .sort((a, b) => a.paidAt.localeCompare(b.paidAt)),
    })),
  };
}

export interface SalesFilter {
  /** ISO (inclusive). */
  from?: string | null;
  /** ISO (exclusivo). */
  to?: string | null;
  customerId?: string | null;
  limit?: number;
}

/** Vendas da empresa, mais recentes primeiro. */
export function useSales(filter: SalesFilter = {}) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  // Com uma unidade escolhida no seletor, a lista mostra só as vendas dela (o histórico do cliente mostra todas).
  const escopo = useUnitScope();
  const unidade = filter.customerId ? null : escopo.unitId;
  return useQuery({
    queryKey: [
      'sales',
      companyId,
      filter.from ?? null,
      filter.to ?? null,
      filter.customerId ?? null,
      filter.limit ?? 1000,
      unidade,
    ],
    enabled: !!companyId && !escopo.loading,
    queryFn: async (): Promise<Sale[]> => {
      let q = client.from('sales').select(COLUNAS).eq('company_id', companyId!);
      if (unidade) q = q.eq('unit_id', unidade);
      if (filter.from) q = q.gte('sold_at', filter.from);
      if (filter.to) q = q.lt('sold_at', filter.to);
      if (filter.customerId) q = q.eq('customer_id', filter.customerId);
      const { data, error } = await q
        .order('sold_at', { ascending: false })
        .limit(filter.limit ?? 1000);
      if (error) fail(error);
      return ((data ?? []) as unknown as Linha[]).map(toSale);
    },
  });
}

export function useSale(id: string | null) {
  const { client, active } = useCompany();
  return useQuery({
    queryKey: ['sale', active?.id ?? null, id],
    enabled: !!active && !!id,
    queryFn: async (): Promise<Sale | null> => {
      const { data, error } = await client
        .from('sales')
        .select(COLUNAS)
        .eq('id', id!)
        .maybeSingle();
      if (error) fail(error);
      return data ? toSale(data as unknown as Linha) : null;
    },
  });
}

/** Custo de cada venda (só para quem pode ver custo; senão o mapa vem vazio). */
export function useSaleCosts(saleIds: string[]) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  const ids = [...saleIds].sort();
  return useQuery({
    queryKey: ['sale-costs', companyId, ids.join(',')],
    enabled: !!companyId && ids.length > 0,
    queryFn: async (): Promise<Map<string, number>> => {
      const mapa = new Map<string, number>();
      // Em blocos, para não estourar o tamanho da URL.
      for (let i = 0; i < ids.length; i += 150) {
        const { data, error } = await client.rpc('sale_costs', {
          p_company: companyId!,
          p_sales: ids.slice(i, i + 150),
        });
        if (error) fail(error);
        for (const c of data ?? []) mapa.set(c.sale_id, Number(c.cost_cents));
      }
      return mapa;
    },
  });
}

export interface CreateSaleResult {
  id: string;
  number: number;
  totalCents: number;
  changeCents: number;
  duplicate: boolean;
  warnings: { productId: string; name: string; quantity: number }[];
}

export interface NewSale {
  /** Gerado no cliente: chave de idempotência (reenvio não duplica). */
  id: string;
  customerId?: string | null;
  discountCents?: number;
  surchargeCents?: number;
  notes?: string | null;
  /** Hora em que a venda foi feita (fila offline). */
  soldAt?: string;
  /** Unidade de quando a venda foi feita (fila offline do app). */
  unitId?: string | null;
  lines: (SaleLineInput & { productId: string })[];
  payments: PaymentInput[];
}

/** Envia uma venda já montada (usado também pela fila offline do app). */
export async function sendSale(
  client: ReturnType<typeof useCompany>['client'],
  companyId: string,
  payload: CreateSalePayload,
): Promise<CreateSaleResult> {
  const { data, error } = await client.rpc('create_sale', {
    p_company: companyId,
    p_sale: payload as never,
  });
  if (error) fail(error);
  const r = data as {
    id: string;
    number: number;
    total_cents: number;
    change_cents: number;
    duplicate: boolean;
    warnings: { product_id: string; name: string; quantity: number }[];
  };
  return {
    id: r.id,
    number: Number(r.number),
    totalCents: Number(r.total_cents),
    changeCents: Number(r.change_cents),
    duplicate: r.duplicate,
    warnings: (r.warnings ?? []).map((w) => ({
      productId: w.product_id,
      name: w.name,
      quantity: Number(w.quantity),
    })),
  };
}

export function invalidateAfterSale(
  queryClient: ReturnType<typeof useQueryClient>,
  companyId: string | null,
) {
  return Promise.all(
    [
      'sales',
      'sale',
      'products',
      'stock-movements',
      'customer-stats',
      'receivables',
      'reports',
      'restock',
      'summary',
    ].map((k) => queryClient.invalidateQueries({ queryKey: [k, companyId] })),
  );
}

export function useCreateSale() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (sale: NewSale) => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      return sendSale(client, companyId, buildSalePayload(sale));
    },
    onSuccess: () => invalidateAfterSale(queryClient, companyId),
  });
}

export function useCancelSale() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { error } = await client.rpc('cancel_sale', { p_sale: id, p_reason: reason });
      if (error) fail(error);
    },
    onSuccess: () => invalidateAfterSale(queryClient, companyId),
  });
}
