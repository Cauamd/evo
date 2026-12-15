import { EVO_BRAND, brandPayload, parseBrand, type Brand, type Json } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';
import { useFeature } from './subscription';

export interface CompanyBrand {
  /** Marca salva (vazio no banco = padrão Evo). */
  brand: Brand;
  /** O dono já salvou uma marca própria. */
  custom: boolean;
  logoUrl: string | null;
  companyName: string;
}

/** Marca salva da empresa em uso (F4 T9). Vale para todos da equipe. */
export function useCompanyBrand() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['company-brand', companyId],
    enabled: !!companyId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<CompanyBrand> => {
      const { data, error } = await client.from('companies').select('name, logo_url, brand').eq('id', companyId!).single();
      if (error) fail(error);
      const raw = (data?.brand ?? {}) as Record<string, unknown>;
      return { brand: parseBrand(raw), custom: typeof raw.primary === 'string', logoUrl: data?.logo_url ?? null, companyName: data?.name ?? '' };
    },
  });
}

/** Marca em uso: só vale com o recurso "marca-propria" no plano; fora dele, padrão Evo. */
export function useActiveBrand(): { brand: Brand; logoUrl: string | null; name: string; custom: boolean } {
  const allowed = useFeature('marca-propria');
  const { data } = useCompanyBrand();
  const custom = allowed && !!data?.custom;
  return {
    brand: custom && data ? data.brand : EVO_BRAND,
    logoUrl: data?.logoUrl ?? null,
    name: (custom && data?.brand.businessName.trim()) || data?.companyName || '',
    custom,
  };
}

export function useSaveBrand() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ brand, logoUrl }: { brand: Brand; logoUrl?: string | null }) => {
      const { error } = await client.rpc('set_company_brand', { p_company: companyId!, p_brand: brandPayload(brand) as unknown as Json });
      if (error) fail(error);
      if (logoUrl !== undefined) {
        const r = await client.from('companies').update({ logo_url: logoUrl }).eq('id', companyId!);
        if (r.error) fail(r.error);
      }
    },
    onSuccess: () => Promise.all(['company-brand', 'company-profile'].map((k) => qc.invalidateQueries({ queryKey: [k, companyId] }))),
  });
}

export function useResetBrand() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async () => {
      const { error } = await client.rpc('reset_company_brand', { p_company: companyId! });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['company-brand', companyId] }),
  });
}
