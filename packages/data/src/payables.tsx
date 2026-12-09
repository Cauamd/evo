import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

export interface Payable {
  id: string;
  description: string;
  supplier: string | null;
  amountCents: number;
  dueOn: string;
  paidAt: string | null;
  note: string | null;
}

/** Contas a pagar (plano Completo, só o dono). */
export function usePayables() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['payables', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Payable[]> => {
      const { data, error } = await client
        .from('payables')
        .select('id, description, supplier, amount_cents, due_on, paid_at, note')
        .eq('company_id', companyId!)
        .order('due_on', { ascending: true });
      if (error) fail(error);
      return (data ?? []).map((p) => ({
        id: p.id,
        description: p.description,
        supplier: p.supplier,
        amountCents: Number(p.amount_cents),
        dueOn: p.due_on,
        paidAt: p.paid_at,
        note: p.note,
      }));
    },
  });
}

export function useAddPayable() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { description: string; supplier: string; amountCents: number; dueOn: string; note: string }) => {
      const { error } = await client.rpc('add_payable', {
        p_company: companyId!,
        p_description: v.description,
        p_supplier: v.supplier,
        p_amount_cents: v.amountCents,
        p_due_on: v.dueOn,
        p_note: v.note,
      });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payables', companyId] }),
  });
}

export function useMarkPayablePaid() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { id: string; paid: boolean }) => {
      const { error } = await client.rpc('mark_payable_paid', { p_id: v.id, p_paid: v.paid });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payables', companyId] }),
  });
}

export function useDeletePayable() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.rpc('delete_payable', { p_id: id });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payables', companyId] }),
  });
}
