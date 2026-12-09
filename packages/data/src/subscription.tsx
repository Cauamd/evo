import { hasFeature, hasModuleLevel, parseSubscription, planById, type BillingCycle, type LeveledModule, type ModuleLevel, type PlanId, type ExportData, type ExportKind, type SubscriptionInfo } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

/** Situação da assinatura da empresa ativa (teste, em dia, tolerância, só leitura). */
export function useSubscription() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['subscription', companyId],
    enabled: !!companyId,
    refetchInterval: 10 * 60_000,
    queryFn: async (): Promise<SubscriptionInfo> => {
      const { data, error } = await client.rpc('my_subscription', { p_company: companyId! });
      if (error) fail(error);
      return parseSubscription(data);
    },
  });
}

/** Só leitura? Enquanto carrega, não bloqueia nada. */
export function useWritable(): boolean {
  const { data } = useSubscription();
  return data ? data.writable : true;
}

/** Baixa um conjunto de dados da empresa (só o dono). */
export function useExportData() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (what: ExportKind): Promise<ExportData> => {
      const { data, error } = await client.rpc('export_company_data', { p_company: companyId!, p_what: what });
      if (error) fail(error);
      return data as unknown as ExportData;
    },
  });
}

/** Plano efetivo da empresa. Enquanto carrega, assume Deluxe para não piscar bloqueio (o banco decide de verdade). */
export function usePlan(): PlanId {
  const { data } = useSubscription();
  return data?.plan ?? 'deluxe';
}

/** Só mostra/esconde: o banco confere os recursos e os limites. */
export function useFeature(featureId: string): boolean {
  return hasFeature(usePlan(), featureId);
}

export function useModuleLevel(module: LeveledModule, need: ModuleLevel = 'basico'): boolean {
  return hasModuleLevel(usePlan(), module, need);
}

export function usePlanLimits() {
  return planById(usePlan()).limits;
}

/** Dono pede um plano; fica aguardando a confirmação do Evo. */
export function useRequestPlan() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { plan: Exclude<PlanId, 'essencial'>; cycle: BillingCycle }) => {
      const { error } = await client.rpc('request_plan', { p_company: companyId!, p_plan: v.plan, p_cycle: v.cycle });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subscription', companyId] }),
  });
}
