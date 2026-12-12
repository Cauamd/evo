import type { QuoteStatus } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

export interface QuoteItem {
  productId: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
}

export interface Quote {
  id: string;
  number: number;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  status: Exclude<QuoteStatus, 'expired'>;
  validUntil: string;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  notes: string | null;
  publicCode: string;
  saleId: string | null;
  decidedAt: string | null;
  createdAt: string;
  items: QuoteItem[];
}

type Linha = {
  id: string;
  number: number;
  customer_id: string | null;
  customer_name: string | null;
  status: string;
  valid_until: string;
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  notes: string | null;
  public_code: string;
  sale_id: string | null;
  decided_at: string | null;
  created_at: string;
  customers: { name: string; phone: string | null } | null;
  quote_items: {
    product_id: string;
    description: string;
    quantity: number;
    unit_price_cents: number;
    discount_cents: number;
    total_cents: number;
    position: number;
  }[];
};

const COLS =
  'id, number, customer_id, customer_name, status, valid_until, subtotal_cents, discount_cents, total_cents, notes, public_code, sale_id, decided_at, created_at, customers(name, phone), quote_items(product_id, description, quantity, unit_price_cents, discount_cents, total_cents, position)';

const paraQuote = (r: Linha): Quote => ({
  id: r.id,
  number: r.number,
  customerId: r.customer_id,
  customerName: r.customers?.name ?? r.customer_name,
  customerPhone: r.customers?.phone ?? null,
  status: r.status as Quote['status'],
  validUntil: r.valid_until,
  subtotalCents: r.subtotal_cents,
  discountCents: r.discount_cents,
  totalCents: r.total_cents,
  notes: r.notes,
  publicCode: r.public_code,
  saleId: r.sale_id,
  decidedAt: r.decided_at,
  createdAt: r.created_at,
  items: [...r.quote_items]
    .sort((a, b) => a.position - b.position)
    .map((i) => ({
      productId: i.product_id,
      description: i.description,
      quantity: Number(i.quantity),
      unitPriceCents: i.unit_price_cents,
      discountCents: i.discount_cents,
      totalCents: i.total_cents,
    })),
});

export function useQuotes() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['quotes', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Quote[]> => {
      const { data, error } = await client
        .from('quotes')
        .select(COLS)
        .eq('company_id', companyId!)
        .order('number', { ascending: false })
        .limit(300);
      if (error) fail(error);
      return ((data ?? []) as unknown as Linha[]).map(paraQuote);
    },
  });
}

/** Orçamentos de um cliente (da ficha dele). Os mais novos primeiro. */
export function useCustomerQuotes(customerId: string | null, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['quotes', companyId, 'customer', customerId],
    enabled: !!companyId && !!customerId && enabled,
    queryFn: async (): Promise<Quote[]> => {
      const { data, error } = await client
        .from('quotes')
        .select(COLS)
        .eq('company_id', companyId!)
        .eq('customer_id', customerId!)
        .order('number', { ascending: false })
        .limit(50);
      if (error) fail(error);
      return ((data ?? []) as unknown as Linha[]).map(paraQuote);
    },
  });
}

export interface SaveQuoteInput {
  id?: string;
  customerId?: string | null;
  customerName?: string | null;
  notes?: string | null;
  validUntil?: string | null;
  discountCents?: number;
  send?: boolean;
  items: { productId: string; description?: string; quantity: number; unitPriceCents: number; discountCents?: number }[];
}

export function useSaveQuote() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: SaveQuoteInput): Promise<{ id: string; number: number; status: string; publicCode: string }> => {
      const { data, error } = await client.rpc('save_quote', {
        p_company: companyId!,
        p_quote: {
          id: v.id ?? null,
          customer_id: v.customerId ?? null,
          customer_name: v.customerName ?? null,
          notes: v.notes ?? null,
          valid_until: v.validUntil ?? null,
          discount_cents: v.discountCents ?? 0,
          send: v.send ?? false,
          items: v.items.map((i) => ({
            product_id: i.productId,
            description: i.description ?? null,
            quantity: i.quantity,
            unit_price_cents: i.unitPriceCents,
            discount_cents: i.discountCents ?? 0,
          })),
        },
      });
      if (error) fail(error);
      const r = data as unknown as { id: string; number: number; status: string; public_code: string };
      return { id: r.id, number: r.number, status: r.status, publicCode: r.public_code };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quotes', companyId] }),
  });
}

export function useDeclineQuote() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.rpc('decline_quote_internal', { p_quote: id });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quotes', companyId] }),
  });
}

export interface ConvertPayment {
  method: 'cash' | 'pix' | 'card' | 'store_credit';
  amountCents: number;
  dueDate?: string;
}

export function useConvertQuote() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { quoteId: string; payments: ConvertPayment[] }): Promise<{ saleId: string; number: number | null }> => {
      const { data, error } = await client.rpc('convert_quote_to_sale', {
        p_quote: v.quoteId,
        p_payments: v.payments.map((p) => ({ method: p.method, amount_cents: p.amountCents, due_date: p.dueDate ?? null })),
      });
      if (error) fail(error);
      const r = data as unknown as { id: string; number?: number };
      return { saleId: r.id, number: r.number ?? null };
    },
    onSuccess: () => {
      for (const k of ['quotes', 'sales', 'products', 'stock', 'summary', 'receivables'])
        void qc.invalidateQueries({ queryKey: [k] });
    },
  });
}
