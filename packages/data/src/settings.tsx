import {
  canLegacy,
  canRoute,
  canScreen,
  parseMemberPermissions,
  vocabulary,
  type AccessActor,
  type AccessScreen,
  type LegacyPermission,
  type MemberPermissions,
  type ScreenAction,
} from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useCompany } from './company';
import { fail } from './errors';

export type Permission = 'cancel_sales' | 'adjust_stock' | 'edit_products' | 'see_costs' | 'discount_prices';

export const PERMISSIONS: { key: Permission; label: string; description: string }[] = [
  {
    key: 'edit_products',
    label: 'Cadastrar e editar produtos',
    description: 'Inclui preços e categorias.',
  },
  {
    key: 'see_costs',
    label: 'Ver custo e lucro',
    description: 'Custo dos produtos e lucro das vendas.',
  },
  { key: 'adjust_stock', label: 'Mexer no estoque', description: 'Entradas e ajustes com motivo.' },
  {
    key: 'discount_prices',
    label: 'Dar desconto e mudar preço',
    description: 'Na venda e no orçamento. Sem isso, vale o preço cadastrado.',
  },
  {
    key: 'cancel_sales',
    label: 'Cancelar vendas',
    description: 'Sempre com motivo; o estoque volta.',
  },
];

export interface CompanySettings {
  stockPolicy: 'warn' | 'block';
  permissions: Record<Permission, boolean>;
  onboardedAt: string | null;
}

export interface CompanyProfile {
  id: string;
  name: string;
  document: string | null;
  segment: string | null;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
  settings: CompanySettings;
  /** Quando a empresa será apagada de vez (pedido de exclusão com prazo de 30 dias); null se não há pedido. */
  deletionScheduledFor: string | null;
}

function lerSettings(raw: unknown): CompanySettings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const p = (s.permissions && typeof s.permissions === 'object' ? s.permissions : {}) as Record<
    string,
    unknown
  >;
  return {
    stockPolicy: s.stock_policy === 'block' ? 'block' : 'warn',
    permissions: {
      cancel_sales: p.cancel_sales === true,
      adjust_stock: p.adjust_stock === true,
      edit_products: p.edit_products === true,
      see_costs: p.see_costs === true,
      discount_prices: p.discount_prices === true,
    },
    onboardedAt: typeof s.onboarded_at === 'string' ? s.onboarded_at : null,
  };
}

/** Dados e configurações da empresa em uso. */
export function useCompanyProfile() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['company-profile', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<CompanyProfile> => {
      const { data, error } = await client
        .from('companies')
        .select('id, name, document, segment, phone, email, logo_url, settings, deletion_scheduled_for')
        .eq('id', companyId!)
        .single();
      if (error) fail(error);
      return {
        id: data.id,
        name: data.name,
        document: data.document,
        segment: data.segment,
        phone: data.phone,
        email: data.email,
        logoUrl: data.logo_url,
        settings: lerSettings(data.settings),
        deletionScheduledFor: data.deletion_scheduled_for,
      };
    },
  });
}

/** Acesso de quem está usando, por pessoa (ADR 0030). `null` = dono, ou ainda carregando. */
export function useMyAccess() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  const isOwner = active?.role === 'owner';
  return useQuery({
    queryKey: ['my-access', companyId],
    enabled: !!companyId && !isOwner,
    staleTime: 60_000,
    queryFn: async (): Promise<MemberPermissions> => {
      const { data, error } = await client.rpc('my_access', { p_company: companyId! });
      if (error) fail(error);
      const d = (data ?? {}) as { permissions?: unknown };
      return parseMemberPermissions(d.permissions);
    },
  });
}

/**
 * O que a pessoa pode fazer na empresa em uso (dono pode tudo).
 * Enquanto carrega, o funcionário não pode nada (o banco confere de novo de qualquer jeito).
 */
export function usePermissions() {
  const { active } = useCompany();
  const isOwner = active?.role === 'owner';
  const access = useMyAccess();
  const actor: AccessActor = isOwner ? null : (access.data ?? parseMemberPermissions(null));
  return {
    isOwner,
    loading: !isOwner && access.isLoading,
    /** Permissões antigas e especiais (ver custo, dar desconto, cancelar venda, mexer no estoque...). */
    can: (p: LegacyPermission) => canLegacy(actor, p),
    /** Permissão por tela e ação. */
    canScreen: (screen: AccessScreen, action: ScreenAction = 'view') => canScreen(actor, screen, action),
    /** Pode abrir a rota (menu e atalhos). */
    canRoute: (route: string) => canRoute(actor, route),
  };
}

/** Dono muda política de estoque e permissões do funcionário. */
export function useSaveSettings() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (input: {
      stockPolicy?: 'warn' | 'block';
      permissions?: Partial<Record<Permission, boolean>>;
    }) => {
      const body: Record<string, unknown> = {};
      if (input.stockPolicy) body.stock_policy = input.stockPolicy;
      if (input.permissions) body.permissions = input.permissions;
      const { error } = await client.rpc('set_company_settings', {
        p_company: companyId!,
        p_settings: body as never,
      });
      if (error) fail(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['company-profile', companyId] }),
  });
}

/** Dono altera os dados cadastrais da empresa. */
export function useSaveCompanyProfile() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (input: {
      name: string;
      document: string | null;
      segment: string | null;
      phone: string | null;
      email: string | null;
      logoUrl?: string | null;
    }) => {
      const { error } = await client
        .from('companies')
        .update({
          name: input.name.trim(),
          document: input.document?.replace(/\D/g, '') || null,
          segment: input.segment || null,
          phone: input.phone?.replace(/\D/g, '') || null,
          email: input.email?.trim().toLowerCase() || null,
          ...(input.logoUrl !== undefined ? { logo_url: input.logoUrl } : {}),
        })
        .eq('id', companyId!);
      if (error) fail(error);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['company-profile', companyId] }),
        queryClient.invalidateQueries({ queryKey: ['companies'] }),
      ]),
  });
}

export interface BusinessProfileData {
  segment: string | null;
  segmentOther: string | null;
  salesChannels: string[];
  pains: string[];
  teamSize: string | null;
  customerTerm: 'auto' | 'cliente' | 'paciente' | 'aluno';
  done: boolean;
}

export function useBusinessProfile() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['business-profile', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<BusinessProfileData> => {
      const { data, error } = await client
        .from('companies')
        .select('segment, segment_other, sales_channels, pains, team_size, customer_term, profile_done_at')
        .eq('id', companyId!)
        .single();
      if (error) fail(error);
      return {
        segment: data.segment,
        segmentOther: data.segment_other,
        salesChannels: data.sales_channels,
        pains: data.pains,
        teamSize: data.team_size,
        customerTerm: data.customer_term as BusinessProfileData['customerTerm'],
        done: !!data.profile_done_at,
      };
    },
  });
}

/** Só a palavra usada para quem compra (cliente, paciente, aluno), sem refazer o perfil. */
export function useSetCustomerTerm() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (term: BusinessProfileData['customerTerm']) => {
      const { error } = await client.from('companies').update({ customer_term: term }).eq('id', companyId!);
      if (error) fail(error);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['business-profile', companyId] }),
        queryClient.invalidateQueries({ queryKey: ['companies'] }),
      ]),
  });
}

export function useSaveBusinessProfile() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { segment: string; segmentOther: string; salesChannels: string[]; pains: string[]; teamSize: string; customerTerm: string }) => {
      const { error } = await client
        .from('companies')
        .update({
          segment: v.segment,
          segment_other: v.segmentOther.trim() || null,
          sales_channels: v.salesChannels,
          pains: v.pains,
          team_size: v.teamSize,
          customer_term: v.customerTerm,
          profile_done_at: new Date().toISOString(),
        })
        .eq('id', companyId!);
      if (error) fail(error);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['business-profile', companyId] }),
        queryClient.invalidateQueries({ queryKey: ['company-profile', companyId] }),
        queryClient.invalidateQueries({ queryKey: ['companies'] }),
      ]),
  });
}

/** Como chamar cliente/produto nas telas, conforme o perfil. */
export function useVocab() {
  const { data } = useBusinessProfile();
  const segment = data?.segment;
  const term = data?.customerTerm ?? 'auto';
  return useMemo(() => vocabulary(segment, term), [segment, term]);
}

/** Dono pede a exclusão da empresa (30 dias para desfazer). Devolve a data em que será apagada. */
export function useRequestCompanyDeletion() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (confirm: string): Promise<string> => {
      const { data, error } = await client.rpc('request_company_deletion', { p_company: companyId!, p_confirm: confirm });
      if (error) fail(error);
      return data as string;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['company-profile', companyId] });
      void queryClient.invalidateQueries({ queryKey: ['subscription', companyId] });
    },
  });
}

/** Dono desfaz o pedido de exclusão dentro do prazo. */
export function useCancelCompanyDeletion() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async () => {
      const { error } = await client.rpc('cancel_company_deletion', { p_company: companyId! });
      if (error) fail(error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['company-profile', companyId] });
      void queryClient.invalidateQueries({ queryKey: ['subscription', companyId] });
    },
  });
}

/** Exclui a conta (login) de quem está logado. Quem é dono de empresa ativa precisa excluí-la antes. */
export function useDeleteMyAccount() {
  const { client } = useCompany();
  return useMutation({
    mutationFn: async (confirm: string) => {
      const { error } = await client.rpc('delete_my_account', { p_confirm: confirm });
      if (error) fail(error);
    },
  });
}
