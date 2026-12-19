import type { AdjustStockValues } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

export interface StockMovement {
  id: string;
  productId: string;
  quantity: number;
  kind: string;
  reason: string | null;
  note: string | null;
  refType: string | null;
  refId: string | null;
  createdAt: string;
}

/** Histórico de movimentos de um item (mais recentes primeiro). Exige o módulo Estoque. */
export function useStockMovements(productId: string | null, limit = 100) {
  const { client, active } = useCompany();
  return useQuery({
    queryKey: ['stock-movements', active?.id ?? null, productId, limit],
    enabled: !!active && !!productId,
    queryFn: async (): Promise<StockMovement[]> => {
      const { data, error } = await client
        .from('stock_movements')
        .select('id, product_id, quantity, kind, reason, note, ref_type, ref_id, created_at')
        .eq('product_id', productId!)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) fail(error);
      return (data ?? []).map((m) => ({
        id: m.id,
        productId: m.product_id,
        quantity: Number(m.quantity),
        kind: m.kind,
        reason: m.reason,
        note: m.note,
        refType: m.ref_type,
        refId: m.ref_id,
        createdAt: m.created_at,
      }));
    },
  });
}

/** Últimos movimentos da empresa inteira (mais recentes primeiro). */
export function useRecentMovements(limit = 12, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['stock-movements', companyId, 'recent', limit],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<StockMovement[]> => {
      const { data, error } = await client
        .from('stock_movements')
        .select('id, product_id, quantity, kind, reason, note, ref_type, ref_id, created_at')
        .eq('company_id', companyId!)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) fail(error);
      return (data ?? []).map((m) => ({
        id: m.id,
        productId: m.product_id,
        quantity: Number(m.quantity),
        kind: m.kind,
        reason: m.reason,
        note: m.note,
        refType: m.ref_type,
        refId: m.ref_id,
        createdAt: m.created_at,
      }));
    },
  });
}

/** Entrada manual ou ajuste com motivo. Devolve o saldo novo. */
export function useAdjustStock() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({
      productId,
      values,
    }: {
      productId: string;
      values: AdjustStockValues;
    }): Promise<number> => {
      const { data, error } = await client.rpc('adjust_stock', {
        p_product: productId,
        p_quantity: values.quantity,
        p_kind: values.mode,
        ...(values.mode === 'adjustment' && values.reason ? { p_reason: values.reason } : {}),
        ...(values.note.trim() ? { p_note: values.note.trim() } : {}),
      });
      if (error) fail(error);
      return Number(data);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['products', companyId] }),
        queryClient.invalidateQueries({ queryKey: ['stock-movements', companyId] }),
        queryClient.invalidateQueries({ queryKey: ['restock', companyId] }),
      ]),
  });
}

export interface CountItem {
  productId: string;
  counted: number;
}

export interface CountResult {
  productId: string;
  before: number;
  counted: number;
  diff: number;
}

/** Contagem de inventário em lote (nível Avançado). Só o que difere do saldo vira ajuste. */
export function useStockCount() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (items: CountItem[]): Promise<CountResult[]> => {
      const { data, error } = await client.rpc('stock_count', {
        p_company: companyId!,
        p_items: items.map((i) => ({ product_id: i.productId, counted: i.counted })),
      });
      if (error) fail(error);
      return ((data ?? []) as unknown as { product_id: string; before: number; counted: number; diff: number }[]).map((r) => ({
        productId: r.product_id,
        before: Number(r.before),
        counted: Number(r.counted),
        diff: Number(r.diff),
      }));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['products', companyId] });
      void qc.invalidateQueries({ queryKey: ['stock', companyId] });
    },
  });
}
