import type { AppNotification, AuditEntry, NotificationKind } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

/** Avisos da empresa (estoque baixo, fiado vencendo). Atualiza ao abrir e a cada 2 minutos. */
export function useNotifications() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['notifications', companyId],
    enabled: !!companyId,
    refetchInterval: 120_000,
    queryFn: async (): Promise<AppNotification[]> => {
      const { error: e1 } = await client.rpc('refresh_notifications', { p_company: companyId! });
      if (e1) fail(e1);
      const { data, error } = await client
        .from('notifications')
        .select('id, kind, title, ref_id, created_at, read_at')
        .eq('company_id', companyId!)
        .is('dismissed_at', null)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) fail(error);
      return (data ?? []).map((n) => ({
        id: n.id,
        kind: n.kind as NotificationKind,
        title: n.title,
        refId: n.ref_id,
        createdAt: n.created_at,
        read: !!n.read_at,
      }));
    },
  });
}

export function useMarkNotificationsRead() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (ids?: string[]) => {
      const { error } = await client.rpc('mark_notifications_read', { p_company: companyId!, p_ids: ids });
      if (error) fail(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', companyId] }),
  });
}

/** Exclui avisos do sino (todos, se não vier lista). Devolve os ids para o "Desfazer". */
export function useDismissNotifications() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (ids?: string[]) => {
      const { error } = await client.rpc('dismiss_notifications', { p_company: companyId!, p_ids: ids });
      if (error) fail(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', companyId] }),
  });
}

export function useRestoreNotifications() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await client.rpc('restore_notifications', { p_company: companyId!, p_ids: ids });
      if (error) fail(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', companyId] }),
  });
}

/** Registro de alterações (só o dono). `before` pagina pelo id do último item. */
export function useAuditEntries(before?: number, limit = 100) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['audit', companyId, before ?? null, limit],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<AuditEntry[]> => {
      const { data, error } = await client.rpc('audit_entries', { p_company: companyId!, p_limit: limit, p_before: before });
      if (error) fail(error);
      return (data ?? []).map((a) => ({
        id: Number(a.id),
        createdAt: a.created_at,
        userId: a.user_id,
        userName: a.user_name,
        action: a.action,
        detail: (a.detail ?? {}) as Record<string, unknown>,
      }));
    },
  });
}
