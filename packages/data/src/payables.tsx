import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isoDay, purchaseDebts } from '@evo/core';

import { useCompany } from './company';
import { fail } from './errors';
import { useModules } from './modules';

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

/** Item de Contas a pagar: conta lançada à mão ou compra ainda não paga (P2). */
export interface AccountPayable extends Payable {
  origin: 'payable' | 'purchase';
  /** Só nas compras: para abrir a compra. */
  purchaseId: string | null;
}

/**
 * Contas a pagar completas: as contas lançadas e, com o módulo Compras ligado, as compras em aberto (P2).
 * Marcar como paga aqui ou em Compras é o mesmo dado: compra usa `set_purchase_paid`, conta usa `mark_payable_paid`.
 */
export function useAccountsPayable() {
  const { client, active } = useCompany();
  const { has } = useModules();
  const companyId = active?.id ?? null;
  const contas = usePayables();
  const comCompras = has('purchases');
  const compras = useQuery({
    queryKey: ['purchases', companyId, 'a-pagar'],
    enabled: !!companyId && comCompras,
    queryFn: async () => {
      // Abertas: sem pagamento, ou pagas há pouco (dá para desfazer). O filtro fino fica em purchaseDebts.
      const desde = new Date(Date.now() - 31 * 86_400_000).toISOString();
      const { data, error } = await client
        .from('purchases')
        .select('id, number, status, total_cents, purchased_at, due_date, paid_at, suppliers(name)')
        .eq('company_id', companyId!)
        .eq('status', 'open')
        .or(`paid_at.is.null,paid_at.gte.${desde}`);
      if (error) fail(error);
      return purchaseDebts(
        (data ?? []).map((p) => ({
          id: p.id,
          number: Number(p.number),
          supplierName: (p.suppliers as { name: string } | null)?.name ?? null,
          status: p.status,
          totalCents: Number(p.total_cents),
          purchasedAt: p.purchased_at,
          dueDate: p.due_date,
          paidAt: p.paid_at,
        })),
        isoDay(),
      );
    },
  });
  const lista: AccountPayable[] = [
    ...(contas.data ?? []).map((c) => ({ ...c, origin: 'payable' as const, purchaseId: null })),
    ...(comCompras ? (compras.data ?? []) : []).map((d) => ({
      id: `compra:${d.purchaseId}`,
      description: d.description,
      supplier: d.supplier,
      amountCents: d.amountCents,
      dueOn: d.dueOn,
      paidAt: d.paidAt,
      note: null,
      origin: 'purchase' as const,
      purchaseId: d.purchaseId,
    })),
  ];
  return {
    data: lista,
    isLoading: contas.isLoading || (comCompras && compras.isLoading),
    isError: contas.isError || compras.isError,
    error: contas.error ?? compras.error,
    isRefetching: contas.isRefetching || compras.isRefetching,
    refetch: () => Promise.all([contas.refetch(), comCompras ? compras.refetch() : Promise.resolve()]),
  };
}

/** Marca como paga (ou desfaz) uma conta ou uma compra de Contas a pagar. */
export function useMarkAccountPaid() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { item: Pick<AccountPayable, 'id' | 'origin' | 'purchaseId'>; paid: boolean }) => {
      const { error } =
        v.item.origin === 'purchase' && v.item.purchaseId
          ? await client.rpc('set_purchase_paid', { p_purchase: v.item.purchaseId, p_paid: v.paid })
          : await client.rpc('mark_payable_paid', { p_id: v.item.id, p_paid: v.paid });
      if (error) fail(error);
    },
    onSuccess: () =>
      Promise.all(['payables', 'purchases', 'summary'].map((k) => qc.invalidateQueries({ queryKey: [k, companyId] }))),
  });
}
