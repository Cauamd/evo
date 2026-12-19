import { parsePurchasesBreakdown, parseSalesBreakdown, type PurchasesBreakdown, type SalesBreakdown } from '@evo/core';
import { useQuery } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

export interface SalesBreakdownFilter {
  from: string;
  to: string;
  group: 'day' | 'month';
  customerId?: string | null;
  productId?: string | null;
  /** Quantos itens trazer no detalhe (0 = só os totais). */
  rows?: number;
}

/** Vendas por período, categoria, cliente e, se pedido, item a item. Custo só vem para quem pode ver. */
export function useSalesBreakdown(f: SalesBreakdownFilter, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['summary', companyId, 'sales-breakdown', f.from, f.to, f.group, f.customerId || null, f.productId || null, f.rows ?? 0],
    enabled: !!companyId && enabled,
    placeholderData: (prev, q) => (q?.queryKey[1] === companyId ? prev : undefined),
    queryFn: async (): Promise<SalesBreakdown> => {
      const { data, error } = await client.rpc('sales_breakdown', {
        p_company: companyId!,
        p_from: f.from,
        p_to: f.to,
        p_group: f.group,
        p_customer: f.customerId || undefined,
        p_product: f.productId || undefined,
        p_rows: f.rows ?? 0,
      });
      if (error) fail(error);
      return parseSalesBreakdown(data);
    },
  });
}

export interface PurchasesBreakdownFilter {
  from: string;
  to: string;
  group: 'day' | 'month';
  supplierId?: string | null;
  paid?: boolean | null;
  method?: string | null;
  rows?: number;
}

export function usePurchasesBreakdown(f: PurchasesBreakdownFilter, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['summary', companyId, 'purchases-breakdown', f.from, f.to, f.group, f.supplierId || null, f.paid ?? null, f.method || null, f.rows ?? 0],
    enabled: !!companyId && enabled,
    placeholderData: (prev, q) => (q?.queryKey[1] === companyId ? prev : undefined),
    queryFn: async (): Promise<PurchasesBreakdown> => {
      const { data, error } = await client.rpc('purchases_breakdown', {
        p_company: companyId!,
        p_from: f.from,
        p_to: f.to,
        p_group: f.group,
        p_supplier: f.supplierId || undefined,
        p_paid: f.paid ?? undefined,
        p_method: f.method || undefined,
        p_rows: f.rows ?? 0,
      });
      if (error) fail(error);
      return parsePurchasesBreakdown(data);
    },
  });
}
