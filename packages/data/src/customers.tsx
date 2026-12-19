import { customerRow, isUuid, isoDay, pendingQuoteKind, type Address, type CustomerValues, type DuplicateCustomer, type FunnelStage } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';
import { useModules } from './modules';
import { useCustomerQuotes, type Quote } from './quotes';
import { useReceivables, type Receivable } from './receivables';

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  document: string | null;
  address: Address;
  birthday: string | null;
  notes: string | null;
  tags: string[];
  stage: FunnelStage;
  stageSince: string;
  active: boolean;
  /** Lembretes de cobrança pausados para este cliente (F4 T8). */
  remindersPaused: boolean;
  createdAt: string;
}

const COLUNAS =
  'id, name, phone, email, document, address, birthday, notes, tags, stage, stage_since, active, reminders_paused, created_at';

type Linha = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  document: string | null;
  address: unknown;
  birthday: string | null;
  notes: string | null;
  tags: string[];
  stage: string;
  stage_since: string;
  active: boolean;
  reminders_paused: boolean;
  created_at: string;
};

function paraCliente(c: Linha): Customer {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    document: c.document,
    address: (c.address && typeof c.address === 'object' ? c.address : {}) as Address,
    birthday: c.birthday,
    notes: c.notes,
    tags: c.tags ?? [],
    stage: c.stage as FunnelStage,
    stageSince: c.stage_since,
    active: c.active,
    remindersPaused: c.reminders_paused ?? false,
    createdAt: c.created_at,
  };
}

export function useCustomers() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['customers', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Customer[]> => {
      const { data, error } = await client
        .from('customers')
        .select(COLUNAS)
        .eq('company_id', companyId!)
        .order('name');
      if (error) fail(error);
      return (data ?? []).map(paraCliente);
    },
  });
}

export function useCustomer(id: string | null) {
  const { client, active } = useCompany();
  return useQuery({
    queryKey: ['customer', active?.id ?? null, id],
    enabled: !!active && !!id,
    queryFn: async (): Promise<Customer | null> => {
      // Endereço com id inventado (ex.: /clientes/abc): é "não achei", não erro de conexão.
      if (!isUuid(id)) return null;
      const { data, error } = await client
        .from('customers')
        .select(COLUNAS)
        .eq('id', id)
        .maybeSingle();
      if (error) fail(error);
      return data ? paraCliente(data) : null;
    },
  });
}

function invalidar(queryClient: ReturnType<typeof useQueryClient>, companyId: string | null) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['customers', companyId] }),
    queryClient.invalidateQueries({ queryKey: ['customer', companyId] }),
  ]);
}

/** Cria ou edita. Devolve o cliente salvo (usado no cadastro rápido dentro da venda). */
export function useSaveCustomer() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id?: string;
      values: CustomerValues;
    }): Promise<Customer> => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const row = customerRow(values);
      const q = id
        ? client.from('customers').update(row).eq('id', id).select(COLUNAS).single()
        : client
            .from('customers')
            .insert({ ...row, company_id: companyId })
            .select(COLUNAS)
            .single();
      const { data, error } = await q;
      if (error) fail(error);
      return paraCliente(data);
    },
    onSuccess: () => invalidar(queryClient, companyId),
  });
}

/** Muda só a etapa do funil. */
export function useSetCustomerStage() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: FunnelStage }) => {
      const { error } = await client.from('customers').update({ stage }).eq('id', id);
      if (error) fail(error);
    },
    onSuccess: () => invalidar(queryClient, active?.id ?? null),
  });
}

export function useSetCustomerActive() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, active: ativo }: { id: string; active: boolean }) => {
      const { error } = await client.from('customers').update({ active: ativo }).eq('id', id);
      if (error) fail(error);
    },
    onSuccess: () => invalidar(queryClient, active?.id ?? null),
  });
}

/** Exclui cliente sem compras. Com venda, o banco recusa e a mensagem pede para inativar. */
export function useDeleteCustomer() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from('customers').delete().eq('id', id);
      if (error) fail(error, { inUse: 'Este cliente já tem compras. Inative em vez de excluir.' });
    },
    onSuccess: () => invalidar(queryClient, active?.id ?? null),
  });
}

export interface CustomerStats {
  purchases: number;
  totalCents: number;
  avgTicketCents: number;
  lastPurchaseAt: string | null;
}

/** Indicadores por cliente (módulo Histórico). Mapa id → indicadores. */
export function useCustomerStats() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['customer-stats', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Map<string, CustomerStats>> => {
      const { data, error } = await client.rpc('customer_stats', { p_company: companyId! });
      if (error) fail(error);
      return new Map(
        (data ?? []).map((s) => [
          s.customer_id,
          {
            purchases: s.purchases,
            totalCents: Number(s.total_cents),
            avgTicketCents: Number(s.avg_ticket_cents),
            lastPurchaseAt: s.last_purchase_at,
          },
        ]),
      );
    },
  });
}

/** Custo do que cada cliente comprou (para o lucro). Vazio para quem não vê custo. Mapa id → centavos. */
export function useCustomerCosts(enabled: boolean) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['customer-stats', companyId, 'costs'],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await client.rpc('customer_costs', { p_company: companyId! });
      if (error) fail(error);
      return new Map((data ?? []).map((c) => [c.customer_id, Number(c.cost_cents)]));
    },
  });
}

/** Cliente que já usa o mesmo telefone ou documento. Só consulta quando há algo digitado. */
export function useDuplicateCustomers(phone: string, document: string, excludeId?: string) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  const p = phone.replace(/\D/g, '');
  const d = document.replace(/\D/g, '');
  const pronto = p.length >= 10 || d.length === 11 || d.length === 14;
  return useQuery({
    queryKey: ['customer-duplicates', companyId, p, d, excludeId ?? null],
    enabled: !!companyId && pronto,
    staleTime: 15_000,
    queryFn: async (): Promise<DuplicateCustomer[]> => {
      const { data, error } = await client.rpc('find_duplicate_customers', {
        p_company: companyId!,
        p_phone: p.length >= 10 ? p : '',
        p_document: d.length === 11 || d.length === 14 ? d : '',
        p_exclude: excludeId,
      });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        customerId: r.customer_id,
        name: r.name,
        phone: r.phone,
        document: r.document,
        reason: r.reason as DuplicateCustomer['reason'],
      }));
    },
  });
}

export interface CustomerNote {
  id: string;
  body: string;
  createdAt: string;
  createdBy: string | null;
}

export function useCustomerNotes(customerId: string | null, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['customer-notes', companyId, customerId],
    enabled: !!companyId && !!customerId && enabled,
    queryFn: async (): Promise<CustomerNote[]> => {
      const { data, error } = await client
        .from('customer_notes')
        .select('id, body, created_at, created_by')
        .eq('customer_id', customerId!)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return (data ?? []).map((n) => ({ id: n.id, body: n.body, createdAt: n.created_at, createdBy: n.created_by }));
    },
  });
}

export function useAddCustomerNote() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ customerId, body }: { customerId: string; body: string }) => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const { error } = await client
        .from('customer_notes')
        .insert({ company_id: companyId, customer_id: customerId, body });
      if (error) fail(error);
    },
    onSuccess: (_d, v) => queryClient.invalidateQueries({ queryKey: ['customer-notes', companyId, v.customerId] }),
  });
}

export function useDeleteCustomerNote() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id }: { id: string; customerId: string }) => {
      const { error, count } = await client.from('customer_notes').delete({ count: 'exact' }).eq('id', id);
      if (error) fail(error);
      if (!count) throw new DataError('Só quem escreveu a anotação ou o dono pode apagar.');
    },
    onSuccess: (_d, v) => queryClient.invalidateQueries({ queryKey: ['customer-notes', companyId, v.customerId] }),
  });
}

export interface CustomerTopProduct {
  productId: string;
  name: string;
  quantity: number;
  totalCents: number;
  lastAt: string;
}

export function useCustomerTopProducts(customerId: string | null, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['customer-top-products', companyId, customerId],
    enabled: !!companyId && !!customerId && enabled,
    queryFn: async (): Promise<CustomerTopProduct[]> => {
      const { data, error } = await client.rpc('customer_top_products', { p_customer: customerId! });
      if (error) fail(error);
      return (data ?? []).map((r) => ({ productId: r.product_id, name: r.name, quantity: Number(r.quantity), totalCents: Number(r.total_cents), lastAt: r.last_at }));
    },
  });
}

/** Orçamentos em aberto/aprovados e fiados em aberto de um cliente (HIS-05). */
export interface CustomerPendencies {
  quotes: (Quote & { kind: 'open' | 'approved' })[];
  receivables: Receivable[];
  /** Total que o cliente ainda deve em fiado. */
  receivableCents: number;
  /** Algum dos dois módulos (Orçamentos ou Vendas) está ligado? Se não, a seção nem aparece. */
  available: boolean;
  loading: boolean;
  error: boolean;
}

export function useCustomerPendencies(customerId: string | null): CustomerPendencies {
  const { has } = useModules();
  const temOrcamentos = has('quotes');
  const temFiado = has('sales');
  const orcamentos = useCustomerQuotes(customerId, temOrcamentos);
  const fiados = useReceivables(temFiado && !!customerId);
  const hoje = isoDay();
  const quotes = (orcamentos.data ?? []).flatMap((q) => {
    const kind = pendingQuoteKind(q.status, q.validUntil, hoje);
    return kind ? [{ ...q, kind }] : [];
  });
  const receivables = (fiados.data ?? []).filter((r) => r.customerId === customerId && r.remainingCents > 0);
  return {
    quotes,
    receivables,
    receivableCents: receivables.reduce((s, r) => s + r.remainingCents, 0),
    available: temOrcamentos || temFiado,
    loading: (temOrcamentos && orcamentos.isLoading) || (temFiado && fiados.isLoading),
    error: (temOrcamentos && orcamentos.isError) || (temFiado && fiados.isError),
  };
}
