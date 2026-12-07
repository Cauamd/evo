import { customerRow, type Address, type CustomerValues, type FunnelStage } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';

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
  createdAt: string;
}

const COLUNAS =
  'id, name, phone, email, document, address, birthday, notes, tags, stage, stage_since, active, created_at';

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
      const { data, error } = await client
        .from('customers')
        .select(COLUNAS)
        .eq('id', id!)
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
