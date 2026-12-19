import { buildDre, cashFlowDays, negativeCashAlert, type Dre, type ExpenseKind, type FlowDay, type FlowEvent, type NegativeCashAlert, type Recurrence } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

type Raw = Record<string, unknown>;

/** DRE do período (F4 T5). `unitId` filtra uma unidade. */
export function useDre(from: string, to: string, unitId?: string | null, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['dre', companyId, from, to, unitId ?? null],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<Dre> => {
      const { data, error } = await client.rpc('finance_dre', { p_company: companyId!, p_from: from, p_to: to, ...(unitId ? { p_unit: unitId } : {}) });
      if (error) fail(error);
      const d = (data ?? {}) as Raw;
      return buildDre({
        salesCount: Number(d.sales_count ?? 0),
        grossCents: Number(d.gross_cents ?? 0),
        netCents: Number(d.net_cents ?? 0),
        cogsCents: Number(d.cogs_cents ?? 0),
        expenses: ((d.expenses as Raw[] | undefined) ?? []).map((x) => ({ category: String(x.category), amountCents: Number(x.amount_cents) })),
      });
    },
  });
}

export interface CashFlowResult {
  openingCents: number;
  today: string;
  days: FlowDay[];
  firstNegative: NegativeCashAlert | null;
  events: FlowEvent[];
}

export function useCashFlow(from: string, to: string, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['cash-flow', companyId, from, to],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<CashFlowResult> => {
      const { data, error } = await client.rpc('cash_flow', { p_company: companyId!, p_from: from, p_to: to });
      if (error) fail(error);
      const d = (data ?? {}) as Raw;
      const events: FlowEvent[] = ((d.events as Raw[] | undefined) ?? []).map((e) => ({
        date: String(e.date),
        amountCents: Number(e.amount_cents),
        label: String(e.label),
        projected: Boolean(e.projected),
      }));
      const today = String(d.today ?? from);
      const openingCents = Number(d.opening_cents ?? 0);
      const days = cashFlowDays(events, from, to, openingCents, today);
      return { openingCents, today, days, firstNegative: negativeCashAlert(days, today), events };
    },
  });
}

export function useSetOpeningBalance() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (cents: number) => {
      const { error } = await client.rpc('set_opening_balance', { p_company: companyId!, p_cents: cents });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cash-flow', companyId] }),
  });
}

export interface Expense {
  id: string;
  description: string;
  category: string;
  kind: ExpenseKind;
  recurrence: Recurrence;
  amountCents: number;
  startsOn: string;
  endsOn: string | null;
  unitId: string | null;
  paid: boolean;
  active: boolean;
}

export function useExpenses(enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['expenses', companyId],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<Expense[]> => {
      const { data, error } = await client
        .from('expenses')
        .select('id, description, category, kind, recurrence, amount_cents, starts_on, ends_on, unit_id, paid, active')
        .eq('company_id', companyId!)
        .order('active', { ascending: false })
        .order('starts_on', { ascending: false });
      if (error) fail(error);
      return (data ?? []).map((e) => ({
        id: e.id,
        description: e.description,
        category: e.category,
        kind: e.kind as ExpenseKind,
        recurrence: e.recurrence as Recurrence,
        amountCents: e.amount_cents,
        startsOn: e.starts_on,
        endsOn: e.ends_on,
        unitId: e.unit_id,
        paid: e.paid,
        active: e.active,
      }));
    },
  });
}

export type ExpenseValues = Omit<Expense, 'id'>;

function useInvalidarFinanceiro() {
  const { active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return () =>
    Promise.all(['expenses', 'dre', 'cash-flow'].map((k) => qc.invalidateQueries({ queryKey: [k, companyId] })));
}

export function useSaveExpense() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  const invalidar = useInvalidarFinanceiro();
  return useMutation({
    mutationFn: async ({ id, values: v }: { id?: string; values: ExpenseValues }) => {
      const row = {
        description: v.description.trim(),
        category: v.category.trim(),
        kind: v.kind,
        recurrence: v.recurrence,
        amount_cents: v.amountCents,
        starts_on: v.startsOn,
        ends_on: v.recurrence === 'none' ? null : v.endsOn || null,
        unit_id: v.unitId || null,
        paid: v.recurrence === 'none' ? v.paid : false,
        active: v.active,
      };
      const { error } = id
        ? await client.from('expenses').update(row).eq('id', id)
        : await client.from('expenses').insert({ ...row, company_id: companyId! });
      if (error) fail(error);
    },
    onSuccess: () => invalidar(),
  });
}

export function useDeleteExpense() {
  const { client } = useCompany();
  const invalidar = useInvalidarFinanceiro();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from('expenses').delete().eq('id', id);
      if (error) fail(error);
    },
    onSuccess: () => invalidar(),
  });
}
