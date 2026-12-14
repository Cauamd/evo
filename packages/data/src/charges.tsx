import { DEFAULT_GATEWAY_FEES, type ChargeForm, type ChargeMethod, type ChargeStoredStatus, type GatewayFees } from '@evo/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';

/** Conta Asaas ligada (F4 T7). A chave nunca chega aqui: só os 4 últimos caracteres. */
export interface GatewayAccount {
  environment: 'sandbox' | 'production';
  keyHint: string;
  fees: GatewayFees;
  connectedAt: string;
}

export interface Charge {
  id: string;
  number: number;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  salePaymentId: string | null;
  amountCents: number;
  method: ChargeMethod;
  dueOn: string;
  description: string;
  status: ChargeStoredStatus;
  environment: 'sandbox' | 'production';
  pixCode: string | null;
  boletoLine: string | null;
  link: string | null;
  paidAt: string | null;
  paidCents: number | null;
  createdAt: string;
}

/** Erro da Edge Function: a mensagem em português vem no corpo. */
async function invocar<T>(client: SupabaseClient, nome: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.functions.invoke<T>(nome, { body });
  if (error) {
    const resposta = (error as { context?: Response }).context;
    const corpo = resposta ? ((await resposta.json().catch(() => null)) as { error?: string; code?: string; hint?: string } | null) : null;
    throw new DataError(corpo?.error ?? 'Não deu para falar com o Asaas agora. Tente de novo em instantes.', corpo?.code, corpo?.hint ?? undefined);
  }
  return data as T;
}

export function useGatewayAccount() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['gateway', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<GatewayAccount | null> => {
      const { data, error } = await client
        .from('gateway_accounts')
        .select('environment, key_hint, fees, connected_at')
        .eq('company_id', companyId!)
        .maybeSingle();
      if (error) fail(error);
      if (!data) return null;
      const f = (data.fees ?? {}) as Partial<GatewayFees>;
      return {
        environment: data.environment === 'production' ? 'production' : 'sandbox',
        keyHint: data.key_hint,
        fees: { pix: Number(f.pix ?? DEFAULT_GATEWAY_FEES.pix), boleto: Number(f.boleto ?? DEFAULT_GATEWAY_FEES.boleto), card: Number(f.card ?? DEFAULT_GATEWAY_FEES.card) },
        connectedAt: data.connected_at,
      };
    },
  });
}

export function useConnectGateway() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: (v: { apiKey: string; environment: 'sandbox' | 'production' }) =>
      invocar<{ key_hint: string }>(client, 'asaas-connect', { company_id: companyId, api_key: v.apiKey.trim(), environment: v.environment }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gateway', companyId] }),
  });
}

export function useDisconnectGateway() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: () => invocar<{ ok: boolean }>(client, 'asaas-connect', { company_id: companyId, action: 'disconnect' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gateway', companyId] }),
  });
}

export function useSetGatewayFees() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (fees: GatewayFees) => {
      const { error } = await client.rpc('set_gateway_fees', { p_company: companyId!, p_fees: { ...fees } });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gateway', companyId] }),
  });
}

export function useCharges(opts: { customerId?: string } = {}) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['charges', companyId, opts.customerId ?? null],
    enabled: !!companyId,
    queryFn: async (): Promise<Charge[]> => {
      let q = client
        .from('charges')
        .select('id, number, customer_id, sale_payment_id, amount_cents, method, due_on, description, status, environment, pix_code, boleto_line, link, paid_at, paid_cents, created_at, customers(name, phone)')
        .eq('company_id', companyId!)
        .order('created_at', { ascending: false })
        .limit(500);
      if (opts.customerId) q = q.eq('customer_id', opts.customerId);
      const { data, error } = await q;
      if (error) fail(error);
      return (data ?? []).map((c) => {
        const cli = c.customers as unknown as { name: string; phone: string | null } | null;
        return {
          id: c.id,
          number: c.number,
          customerId: c.customer_id,
          customerName: cli?.name ?? 'Cliente',
          customerPhone: cli?.phone ?? null,
          salePaymentId: c.sale_payment_id,
          amountCents: Number(c.amount_cents),
          method: c.method as ChargeMethod,
          dueOn: c.due_on,
          description: c.description,
          status: c.status as ChargeStoredStatus,
          environment: c.environment === 'production' ? 'production' : 'sandbox',
          pixCode: c.pix_code,
          boletoLine: c.boleto_line,
          link: c.link,
          paidAt: c.paid_at,
          paidCents: c.paid_cents == null ? null : Number(c.paid_cents),
          createdAt: c.created_at,
        };
      });
    },
  });
}

function useInvalidarCobrancas() {
  const { active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return () => Promise.all(['charges', 'cash-flow', 'sales', 'receivables'].map((k) => qc.invalidateQueries({ queryKey: [k, companyId] })));
}

export function useCreateCharge() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  const invalidar = useInvalidarCobrancas();
  return useMutation({
    mutationFn: (f: ChargeForm) =>
      invocar<{ id: string; number: number }>(client, 'charge-create', {
        company_id: companyId,
        customer_id: f.customerId,
        sale_payment_id: f.salePaymentId,
        amount_cents: f.amountCents,
        method: f.method,
        due_on: f.dueOn,
        description: f.description.trim(),
      }),
    onSuccess: () => invalidar(),
  });
}

export function useCancelCharge() {
  const { client } = useCompany();
  const invalidar = useInvalidarCobrancas();
  return useMutation({
    mutationFn: (chargeId: string) => invocar<{ ok: boolean }>(client, 'charge-cancel', { charge_id: chargeId }),
    onSuccess: () => invalidar(),
  });
}
