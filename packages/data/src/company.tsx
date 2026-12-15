import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { ACCESS_PROFILES, parseMemberPermissions, type AccessProfile, type MemberPermissions } from '@evo/core';

import { AuthError, useAuth } from './auth';
import { DataError } from './errors';
import type { EvoClient } from './client';

export type CompanyRole = 'owner' | 'staff';

export interface Company {
  id: string;
  name: string;
  role: CompanyRole;
}

export interface PendingInvite {
  id: string;
  companyId: string;
  companyName: string;
  role: CompanyRole;
  expiresAt: string;
}

export interface TeamMember {
  userId: string;
  email: string;
  name: string;
  role: CompanyRole;
  active: boolean;
  /** Perfil de acesso do funcionário (ADR 0030). O dono ignora. */
  profile: AccessProfile;
  permissions: MemberPermissions;
  /** Acesso bloqueado pelo dono (não apaga nada). */
  blockedAt: string | null;
}

export interface SentInvite {
  id: string;
  email: string;
  role: CompanyRole;
  expiresAt: string;
}

export interface NewCompany {
  name: string;
  document?: string | undefined;
  segment?: string | undefined;
}

/** Onde lembrar a empresa escolhida (localStorage na web, AsyncStorage no app). */
export interface ActiveCompanyStorage {
  get: () => Promise<string | null>;
  set: (id: string | null) => Promise<void>;
}

export interface CompanyApi {
  client: EvoClient;
  loading: boolean;
  companies: Company[];
  /** Empresa em uso agora; null enquanto carrega ou se a pessoa ainda não tem empresa. */
  active: Company | null;
  setActive: (id: string) => void;
  createCompany: (input: NewCompany) => Promise<string>;
  acceptInvite: (inviteId: string) => Promise<void>;
}

const CompanyContext = createContext<CompanyApi | null>(null);

function mensagemBanco(erro: { message?: string; code?: string }): string {
  if (erro.code === '42501') return 'Você não tem permissão para fazer isso.';
  if (erro.code === '23514' || erro.code === '22023') return erro.message ?? 'Pedido inválido.';
  return 'Não deu certo agora. Tente de novo em instantes.';
}

function falhar(erro: { message?: string; code?: string }): never {
  throw new AuthError(mensagemBanco(erro));
}

export function CompanyProvider({
  client,
  storage,
  children,
}: {
  client: EvoClient;
  storage?: ActiveCompanyStorage;
  children: ReactNode;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lembrado, setLembrado] = useState(!storage);

  useEffect(() => {
    if (!storage) return;
    let ativo = true;
    void storage.get().then((id) => {
      if (!ativo) return;
      setActiveId(id);
      setLembrado(true);
    });
    return () => {
      ativo = false;
    };
  }, [storage]);

  const empresas = useQuery({
    queryKey: ['companies', userId],
    enabled: !!userId,
    queryFn: async (): Promise<Company[]> => {
      const { data, error } = await client
        .from('company_members')
        .select('role, companies(id, name)')
        .eq('user_id', userId!)
        .eq('active', true);
      if (error) falhar(error);
      return (data ?? [])
        .flatMap((m) =>
          m.companies
            ? [{ id: m.companies.id, name: m.companies.name, role: m.role as CompanyRole }]
            : [],
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    },
  });

  const companies = useMemo(() => empresas.data ?? [], [empresas.data]);
  const active = useMemo(
    () => companies.find((c) => c.id === activeId) ?? companies[0] ?? null,
    [companies, activeId],
  );

  const setActive = useCallback(
    (id: string) => {
      setActiveId(id);
      void storage?.set(id);
    },
    [storage],
  );

  const createCompany = useCallback(
    async (input: NewCompany) => {
      const { data, error } = await client.rpc('create_company', {
        p_name: input.name,
        ...(input.document ? { p_document: input.document } : {}),
        ...(input.segment ? { p_segment: input.segment } : {}),
      });
      if (error) falhar(error);
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
      setActive(data);
      return data;
    },
    [client, queryClient, setActive],
  );

  const acceptInvite = useCallback(
    async (inviteId: string) => {
      const { data, error } = await client.rpc('accept_invite', { p_invite: inviteId });
      if (error) falhar(error);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['companies'] }),
        queryClient.invalidateQueries({ queryKey: ['pending-invites'] }),
      ]);
      setActive(data);
    },
    [client, queryClient, setActive],
  );

  const api = useMemo<CompanyApi>(
    () => ({
      client,
      loading: !!userId && (empresas.isLoading || !lembrado),
      companies,
      active,
      setActive,
      createCompany,
      acceptInvite,
    }),
    [
      client,
      userId,
      empresas.isLoading,
      lembrado,
      companies,
      active,
      setActive,
      createCompany,
      acceptInvite,
    ],
  );

  return <CompanyContext.Provider value={api}>{children}</CompanyContext.Provider>;
}

export function useCompany(): CompanyApi {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error('useCompany precisa estar dentro de <CompanyProvider>.');
  return ctx;
}

/** Convites que esperam por quem está logado (o e-mail precisa estar confirmado). */
export function usePendingInvites() {
  const { client } = useCompany();
  const { user } = useAuth();
  return useQuery({
    queryKey: ['pending-invites', user?.id ?? null],
    enabled: !!user,
    queryFn: async (): Promise<PendingInvite[]> => {
      const { data, error } = await client.rpc('my_pending_invites');
      if (error) falhar(error);
      return (data ?? []).map((i) => ({
        id: i.id,
        companyId: i.company_id,
        companyName: i.company_name,
        role: i.role as CompanyRole,
        expiresAt: i.expires_at,
      }));
    },
  });
}

/** Usuários e convites enviados da empresa. Só o dono recebe dados. */
export function useTeam(companyId: string | null) {
  const { client } = useCompany();
  return useQuery({
    queryKey: ['team', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<{ members: TeamMember[]; invites: SentInvite[] }> => {
      const [membros, convites] = await Promise.all([
        client.rpc('company_team', { p_company: companyId! }),
        client
          .from('company_invites')
          .select('id, email, role, expires_at')
          .eq('company_id', companyId!)
          .is('accepted_at', null)
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false }),
      ]);
      if (membros.error) falhar(membros.error);
      if (convites.error) falhar(convites.error);
      return {
        members: (membros.data ?? []).map((m) => ({
          userId: m.user_id,
          email: m.email,
          name: m.name,
          role: m.role as CompanyRole,
          active: m.active,
          profile: (ACCESS_PROFILES as readonly string[]).includes(m.profile) ? (m.profile as AccessProfile) : 'custom',
          permissions: parseMemberPermissions(m.permissions),
          blockedAt: m.blocked_at ?? null,
        })),
        invites: (convites.data ?? []).map((i) => ({
          id: i.id,
          email: i.email,
          role: i.role as CompanyRole,
          expiresAt: i.expires_at,
        })),
      };
    },
  });
}

export interface InviteResult {
  /** O Supabase mandou o e-mail de convite (conta nova). */
  emailSent: boolean;
  /** A pessoa já tem conta: vê o convite ao entrar, sem e-mail do Supabase. */
  existingAccount: boolean;
}

export function useInviteStaff(companyId: string | null) {
  const { client } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      email,
      redirectTo,
    }: {
      email: string;
      redirectTo: string;
    }): Promise<InviteResult> => {
      const { data, error } = await client.functions.invoke<{
        email_sent: boolean;
        existing_account: boolean;
        error?: string;
      }>('invite-staff', { body: { company_id: companyId, email, redirect_to: redirectTo } });
      if (error) {
        // Resposta de erro da função: traz a mensagem em português no corpo.
        const resposta = (error as { context?: Response }).context;
        const corpo = resposta
          ? ((await resposta.json().catch(() => null)) as { error?: string; code?: string; hint?: string } | null)
          : null;
        // Limite de usuários do plano: DataError com 53400 abre o aviso de upgrade (web e app).
        if (corpo?.code === '53400') throw new DataError(corpo.error ?? 'Limite de usuários do plano.', '53400', corpo.hint ?? 'users');
        throw new AuthError(
          corpo?.error ?? 'Não deu para enviar o convite agora. Tente de novo em instantes.',
        );
      }
      return { emailSent: !!data?.email_sent, existingAccount: !!data?.existing_account };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['team', companyId] }),
  });
}

export function useCancelInvite(companyId: string | null) {
  const { client } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await client.from('company_invites').delete().eq('id', inviteId);
      if (error) falhar(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['team', companyId] }),
  });
}

export function useRemoveMember(companyId: string | null) {
  const { client } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await client
        .from('company_members')
        .delete()
        .eq('company_id', companyId!)
        .eq('user_id', userId);
      if (error) falhar(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['team', companyId] }),
  });
}

/** Dono muda o perfil e as permissões de um funcionário (ADR 0030). */
export function useSetMemberAccess(companyId: string | null) {
  const { client } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { userId: string; profile: AccessProfile; permissions: MemberPermissions }) => {
      const { error } = await client.rpc('set_member_access', {
        p_company: companyId!,
        p_user: input.userId,
        p_profile: input.profile,
        p_permissions: input.permissions as never,
      });
      if (error) falhar(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['team', companyId] }),
  });
}

/** Dono bloqueia ou libera o acesso de um funcionário (não apaga nada). */
export function useSetMemberBlocked(companyId: string | null) {
  const { client } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { userId: string; blocked: boolean }) => {
      const { error } = await client.rpc('set_member_blocked', {
        p_company: companyId!,
        p_user: input.userId,
        p_blocked: input.blocked,
      });
      if (error) falhar(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['team', companyId] }),
  });
}
