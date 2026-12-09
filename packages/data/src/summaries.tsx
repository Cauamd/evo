import { parseDashboardMetrics, parsePurchasesSummary, parseSalesSummary, type DashboardMetrics, type PurchasesSummary, type SalesSummary } from '@evo/core';
import { useQuery } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

/** Resumo de vendas do período (números vindos do banco; os mesmos do Dashboard). */
export function useSalesSummary(from: string, to: string, group: 'day' | 'month', enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['summary', companyId, 'sales', from, to, group],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<SalesSummary> => {
      const { data, error } = await client.rpc('sales_summary', { p_company: companyId!, p_from: from, p_to: to, p_group: group });
      if (error) fail(error);
      return parseSalesSummary(data);
    },
  });
}

export function usePurchasesSummary(from: string, to: string, group: 'day' | 'month', enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['summary', companyId, 'purchases', from, to, group],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<PurchasesSummary> => {
      const { data, error } = await client.rpc('purchases_summary', { p_company: companyId!, p_from: from, p_to: to, p_group: group });
      if (error) fail(error);
      return parsePurchasesSummary(data);
    },
  });
}

/** Cards do Dashboard. `month` vai de 1 a 12. */
export function useDashboardMetrics(year: number, month: number, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['summary', companyId, 'dashboard', year, month],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<DashboardMetrics> => {
      const { data, error } = await client.rpc('dashboard_metrics', { p_company: companyId!, p_year: year, p_month: month });
      if (error) fail(error);
      return parseDashboardMetrics(data);
    },
  });
}

export interface BestCustomer {
  customerId: string;
  name: string;
  salesCount: number;
  totalCents: number;
  lastSaleAt: string;
}

/** Melhores clientes do período (por valor comprado). */
export function useBestCustomers(from: string, to: string, limit = 10) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['best-customers', companyId, from, to, limit],
    enabled: !!companyId,
    queryFn: async (): Promise<BestCustomer[]> => {
      const { data, error } = await client.rpc('best_customers', { p_company: companyId!, p_from: from, p_to: to, p_limit: limit });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        customerId: r.customer_id,
        name: r.name,
        salesCount: Number(r.sales_count),
        totalCents: Number(r.total_cents),
        lastSaleAt: r.last_sale_at,
      }));
    },
  });
}
