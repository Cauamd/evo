import { parseSubscription, type ExportData, type ExportKind, type SubscriptionInfo } from '@evo/core';
import { useMutation, useQuery } from '@tanstack/react-query';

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
