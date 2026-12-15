'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModuleKey, SubscriptionState } from '@evo/core';
import { supabase } from '@/lib/supabase';

/** Painel interno do Evo (ADR 0010). Só web. Tudo passa pelas funções admin_* do banco. */

const erro = (e: { message: string; code?: string } | null) => {
  if (!e) return;
  if (e.code === '42501')
    throw new Error('Acesso restrito à equipe do Evo. Entre de novo com o segundo fator.');
  throw new Error(e.message || 'Não deu certo agora. Tente de novo em instantes.');
};

export interface AdminCompanyRow {
  id: string;
  name: string;
  document: string | null;
  segment: string | null;
  createdAt: string;
  ownerEmail: string | null;
  members: number;
  modules: string[];
  products: number;
  customers: number;
  sales: number;
  lastSaleAt: string | null;
  onboarded: boolean;
  /** Exclusão pedida pelo dono (LGPD): data em que a empresa será apagada. */
  deletionScheduledFor: string | null;
}

export function useAdminCompanies(search: string) {
  return useQuery({
    queryKey: ['admin', 'companies', search],
    queryFn: async (): Promise<AdminCompanyRow[]> => {
      const [lista, apagar] = await Promise.all([
        supabase.rpc('admin_list_companies', { p_search: search || undefined }),
        supabase.rpc('admin_pending_deletions'),
      ]);
      erro(lista.error);
      erro(apagar.error);
      const quando = new Map((apagar.data ?? []).map((d) => [d.company_id, d.scheduled_for]));
      return (lista.data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        document: r.document,
        segment: r.segment,
        createdAt: r.created_at,
        ownerEmail: r.owner_email,
        members: r.members,
        modules: r.modules ?? [],
        products: r.products,
        customers: r.customers,
        sales: r.sales,
        lastSaleAt: r.last_sale_at,
        onboarded: r.onboarded,
        deletionScheduledFor: quando.get(r.id) ?? null,
      }));
    },
  });
}

export interface AdminCompanyDetail {
  id: string;
  name: string;
  document: string | null;
  segment: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  created_at: string;
  onboarded_at: string | null;
  stock_policy: 'warn' | 'block';
  modules: string[];
  members: {
    email: string;
    name: string | null;
    role: 'owner' | 'staff';
    active: boolean;
    since: string;
    last_sign_in_at: string | null;
  }[];
  pending_invites: number;
  counts: {
    products: number;
    customers: number;
    sales: number;
    sales_30d: number;
    revenue_30d_cents: number;
    last_sale_at: string | null;
  };
}

export function useAdminCompany(id: string) {
  return useQuery({
    queryKey: ['admin', 'company', id],
    queryFn: async (): Promise<AdminCompanyDetail> => {
      const { data, error } = await supabase.rpc('admin_company_detail', { p_company: id });
      erro(error);
      return data as unknown as AdminCompanyDetail;
    },
  });
}

export function useAdminSetModule(companyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, enabled }: { key: ModuleKey; enabled: boolean }) => {
      const { error } = await supabase.rpc('admin_set_module', {
        p_company: companyId,
        p_key: key,
        p_enabled: enabled,
      });
      erro(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export interface AdminLogRow {
  id: number;
  createdAt: string;
  adminEmail: string | null;
  companyId: string | null;
  companyName: string | null;
  action:
    | 'list_companies'
    | 'view_company'
    | 'set_module'
    | 'set_subscription'
    | 'support_list'
    | 'support_view'
    | 'support_reply'
    | 'support_resolve'
    | 'training_update';
  detail: Record<string, unknown>;
}

export function useAdminLog(companyId?: string) {
  return useQuery({
    queryKey: ['admin', 'log', companyId ?? null],
    queryFn: async (): Promise<AdminLogRow[]> => {
      const { data, error } = await supabase.rpc('admin_access_log', {
        p_company: companyId,
        p_limit: 200,
      });
      erro(error);
      return (data ?? []).map((r) => ({
        id: r.id,
        createdAt: r.created_at,
        adminEmail: r.admin_email,
        companyId: r.company_id,
        companyName: r.company_name,
        action: r.action as AdminLogRow['action'],
        detail: (r.detail ?? {}) as Record<string, unknown>,
      }));
    },
  });
}

export const ACTION_LABEL: Record<AdminLogRow['action'], string> = {
  list_companies: 'Buscou contas',
  view_company: 'Abriu a ficha',
  set_module: 'Mudou módulo',
  set_subscription: 'Mudou assinatura',
  support_list: 'Abriu a fila do suporte',
  support_view: 'Abriu um chamado',
  support_reply: 'Respondeu um chamado',
  support_resolve: 'Resolveu um chamado',
  training_update: 'Mudou um treinamento',
};

/** Situação do acesso: quem é admin e em que nível de autenticação está. */
export type AdminAccess =
  | { state: 'loading' }
  | { state: 'denied' }
  | { state: 'enroll' }
  | { state: 'verify'; factorId: string }
  | { state: 'ok' };

export function useAdminAccess() {
  return useQuery({
    queryKey: ['admin', 'access'],
    staleTime: 0,
    queryFn: async (): Promise<AdminAccess> => {
      const { data: u } = await supabase.auth.getUser();
      if (u.user?.app_metadata?.role !== 'evo_admin') return { state: 'denied' };
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === 'aal2') return { state: 'ok' };
      const { data: f } = await supabase.auth.mfa.listFactors();
      const totp = f?.totp?.find((x) => x.status === 'verified');
      return totp ? { state: 'verify', factorId: totp.id } : { state: 'enroll' };
    },
  });
}

export interface AdminSubscription {
  state: SubscriptionState;
  status: 'trial' | 'active' | 'canceled';
  trial_ends_at: string | null;
  paid_until: string | null;
  price_cents: number | null;
  notes: string | null;
  plan: 'essencial' | 'pro' | 'completo' | 'deluxe';
  billing_cycle: 'monthly' | 'yearly';
  requested_plan: 'pro' | 'completo' | 'deluxe' | null;
  requested_cycle: 'monthly' | 'yearly' | null;
}

export function useAdminSubscription(id: string) {
  return useQuery({
    queryKey: ['admin', 'subscription', id],
    queryFn: async (): Promise<AdminSubscription> => {
      const { data, error } = await supabase.rpc('admin_subscription', { p_company: id });
      erro(error);
      return data as unknown as AdminSubscription;
    },
  });
}

export function useAdminSetSubscription(companyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      status: 'trial' | 'active' | 'canceled';
      trialEndsAt: string | null;
      paidUntil: string | null;
      priceCents: number | null;
      notes: string;
      plan: AdminSubscription['plan'];
      cycle: AdminSubscription['billing_cycle'];
    }) => {
      const { error } = await supabase.rpc('admin_set_subscription', {
        p_company: companyId,
        p_status: v.status,
        p_trial_ends_at: v.trialEndsAt ?? undefined,
        p_paid_until: v.paidUntil ?? undefined,
        p_price_cents: v.priceCents ?? undefined,
        p_notes: v.notes,
        p_plan: v.plan,
        p_cycle: v.cycle,
      });
      erro(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}

// ---------------------------------------------------------------------------
// Suporte e implantação (F4 T12, ADR 0032)
// ---------------------------------------------------------------------------

export interface AdminTicketRow {
  id: string;
  companyId: string;
  companyName: string;
  plan: string;
  number: number;
  subject: string;
  status: 'open' | 'answered' | 'resolved';
  dueAt: string | null;
  createdAt: string;
  lastReplyAt: string | null;
  replies: number;
}

export function useAdminSupportQueue(status: 'pending' | 'all' | 'answered' | 'resolved') {
  return useQuery({
    queryKey: ['admin', 'support', status],
    queryFn: async (): Promise<AdminTicketRow[]> => {
      const { data, error } = await supabase.rpc('admin_support_queue', { p_status: status });
      erro(error);
      return (data ?? []).map((r) => ({
        id: r.id,
        companyId: r.company_id,
        companyName: r.company_name,
        plan: r.plan,
        number: r.number,
        subject: r.subject,
        status: r.status as AdminTicketRow['status'],
        dueAt: r.due_at,
        createdAt: r.created_at,
        lastReplyAt: r.last_reply_at,
        replies: r.replies,
      }));
    },
  });
}

export interface AdminTicketDetail {
  id: string;
  company_id: string;
  company_name: string;
  plan: string;
  author_email: string | null;
  number: number;
  subject: string;
  description: string;
  attachment_path: string | null;
  status: 'open' | 'answered' | 'resolved';
  due_at: string | null;
  created_at: string;
  replies: { id: string; author: 'customer' | 'evo'; body: string; created_at: string }[];
}

export function useAdminTicket(id: string | null) {
  return useQuery({
    queryKey: ['admin', 'ticket', id],
    enabled: !!id,
    queryFn: async (): Promise<AdminTicketDetail> => {
      const { data, error } = await supabase.rpc('admin_support_ticket', { p_ticket: id! });
      erro(error);
      return data as unknown as AdminTicketDetail;
    },
  });
}

export function useAdminReplyTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; body: string; resolve: boolean }) => {
      const { error } = await supabase.rpc('admin_reply_ticket', {
        p_ticket: v.id,
        p_body: v.body.trim(),
        p_resolve: v.resolve,
      });
      erro(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export function useAdminResolveTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('admin_resolve_ticket', { p_ticket: id });
      erro(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export async function adminAttachmentUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('support-files').createSignedUrl(path, 300);
  erro(error);
  return data!.signedUrl;
}

export interface AdminTrainingRow {
  id: string;
  companyId: string;
  companyName: string;
  ownerEmail: string | null;
  preferredDate: string;
  preferredTime: string;
  notes: string | null;
  status: 'requested' | 'confirmed' | 'done' | 'canceled';
  scheduledAt: string | null;
  adminNote: string | null;
  createdAt: string;
}

export function useAdminTrainings() {
  return useQuery({
    queryKey: ['admin', 'trainings'],
    queryFn: async (): Promise<AdminTrainingRow[]> => {
      const { data, error } = await supabase.rpc('admin_training_requests');
      erro(error);
      return (data ?? []).map((r) => ({
        id: r.id,
        companyId: r.company_id,
        companyName: r.company_name,
        ownerEmail: r.owner_email,
        preferredDate: r.preferred_date,
        preferredTime: r.preferred_time.slice(0, 5),
        notes: r.notes,
        status: r.status as AdminTrainingRow['status'],
        scheduledAt: r.scheduled_at,
        adminNote: r.admin_note,
        createdAt: r.created_at,
      }));
    },
  });
}

export function useAdminSetTraining() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      id: string;
      status: 'confirmed' | 'done' | 'canceled';
      scheduledAt?: string;
      note?: string;
    }) => {
      const { error } = await supabase.rpc('admin_set_training', {
        p_id: v.id,
        p_status: v.status,
        p_scheduled_at: v.scheduledAt,
        p_note: v.note,
      });
      erro(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}
