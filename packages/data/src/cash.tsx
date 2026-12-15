import type { CashEntryKind, CashMethod } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';
import { useWorkingUnitId } from './units';

export interface CashEntry {
  id: string;
  kind: CashEntryKind;
  method: CashMethod;
  amountCents: number;
  note: string | null;
  saleId: string | null;
  createdAt: string;
}

export interface CashSession {
  id: string;
  openedAt: string;
  openingCents: number;
  closedAt: string | null;
  expectedCents: number | null;
  countedCents: number | null;
  entries: CashEntry[];
}

type Linha = {
  id: string;
  opened_at: string;
  opening_cents: number;
  closed_at: string | null;
  expected_cents: number | null;
  counted_cents: number | null;
  cash_entries: { id: string; kind: string; method: string; amount_cents: number; note: string | null; sale_id: string | null; created_at: string }[];
};

const COLS =
  'id, opened_at, opening_cents, closed_at, expected_cents, counted_cents, cash_entries(id, kind, method, amount_cents, note, sale_id, created_at)';

const paraSessao = (r: Linha): CashSession => ({
  id: r.id,
  openedAt: r.opened_at,
  openingCents: r.opening_cents,
  closedAt: r.closed_at,
  expectedCents: r.expected_cents,
  countedCents: r.counted_cents,
  entries: [...r.cash_entries]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((e) => ({
      id: e.id,
      kind: e.kind as CashEntryKind,
      method: e.method as CashMethod,
      amountCents: e.amount_cents,
      note: e.note,
      saleId: e.sale_id,
      createdAt: e.created_at,
    })),
});

/** Últimas sessões (a aberta, se houver, vem primeiro). */
export function useCashSessions() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  // Cada unidade tem o seu caixa (F4 T4): mostra o da unidade onde a pessoa está.
  const unidade = useWorkingUnitId();
  return useQuery({
    queryKey: ['cash', companyId, unidade.unitId],
    enabled: !!companyId && !unidade.loading,
    queryFn: async (): Promise<CashSession[]> => {
      let q = client.from('cash_sessions').select(COLS).eq('company_id', companyId!);
      if (unidade.unitId) q = q.eq('unit_id', unidade.unitId);
      const { data, error } = await q
        .order('opened_at', { ascending: false })
        .limit(30);
      if (error) fail(error);
      return ((data ?? []) as unknown as Linha[]).map(paraSessao);
    },
  });
}

function useCashMutation<V>(fn: (client: ReturnType<typeof useCompany>['client'], companyId: string, v: V) => Promise<unknown>) {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: (v: V) => fn(client, companyId!, v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cash', companyId] }),
  });
}

export const useOpenCash = () =>
  useCashMutation<number>(async (c, id, openingCents) => {
    const { error } = await c.rpc('open_cash_session', { p_company: id, p_opening_cents: openingCents });
    if (error) fail(error);
  });

export const useCashMove = () =>
  useCashMutation<{ kind: 'withdrawal' | 'deposit'; amountCents: number; note: string }>(async (c, id, v) => {
    const { error } = await c.rpc('cash_move', { p_company: id, p_kind: v.kind, p_amount_cents: v.amountCents, p_note: v.note });
    if (error) fail(error);
  });

export interface CloseResult {
  expectedCents: number;
  countedCents: number | null;
  differenceCents: number | null;
}

export function useCloseCash() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (countedCents: number | null): Promise<CloseResult> => {
      const { data, error } = await client.rpc('close_cash_session', { p_company: companyId!, p_counted_cents: countedCents ?? undefined });
      if (error) fail(error);
      const r = data as unknown as { expected_cents: number; counted_cents: number | null; difference_cents: number | null };
      return { expectedCents: r.expected_cents, countedCents: r.counted_cents, differenceCents: r.difference_cents };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cash', companyId] }),
  });
}
