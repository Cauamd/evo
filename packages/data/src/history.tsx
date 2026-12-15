import {
  historyRetention,
  parseHistoryChanges,
  type HistoryEntity,
  type HistoryEntry,
  type HistoryRetention,
} from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

/** Histórico de alterações (F4 T11, ADR 0031). Só o dono, no Deluxe. */
export function useHistoryEntries(entity: HistoryEntity | null, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['history', companyId, entity],
    enabled: enabled && !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<HistoryEntry[]> => {
      const { data, error } = await client.rpc('history_entries', {
        p_company: companyId!,
        p_entity: entity ?? undefined,
        p_limit: 200,
      });
      if (error) fail(error);
      return (data ?? []).map((h) => ({
        id: Number(h.id),
        createdAt: h.created_at,
        entity: h.entity as HistoryEntity,
        table: h.table_name as HistoryEntry['table'],
        recordId: h.record_id,
        title: h.title,
        changes: parseHistoryChanges(h.changes),
        userName: h.user_name,
        revertedFields: h.reverted_fields ?? [],
        revertedAt: h.reverted_at,
      }));
    },
  });
}

export function useRevertChange() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, field }: { id: number; field?: string }) => {
      const { error } = await client.rpc('revert_change', { p_id: id, p_field: field });
      if (error) fail(error);
    },
    onSuccess: () => {
      // A volta mexe no produto ou no cliente e gera uma nova linha no histórico.
      void qc.invalidateQueries({ queryKey: ['history', active?.id ?? null] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      void qc.invalidateQueries({ queryKey: ['product'] });
      void qc.invalidateQueries({ queryKey: ['customers'] });
      void qc.invalidateQueries({ queryKey: ['customer'] });
    },
  });
}

export function useHistoryRetention() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['history-retention', companyId],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<HistoryRetention> => {
      const { data, error } = await client
        .from('companies')
        .select('settings')
        .eq('id', companyId!)
        .single();
      if (error) fail(error);
      return historyRetention(data.settings);
    },
  });
}

export function useSetHistoryRetention() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (days: HistoryRetention) => {
      const { error } = await client.rpc('set_history_retention', {
        p_company: active!.id,
        p_days: days,
      });
      if (error) fail(error);
    },
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ['history-retention', active?.id ?? null] }),
  });
}

/** Dados da empresa para o arquivo de backup (cifrado depois, no navegador). */
export function useBackupData() {
  const { client, active } = useCompany();
  return useMutation({
    mutationFn: async (): Promise<string> => {
      const { data, error } = await client.rpc('backup_company_data', { p_company: active!.id });
      if (error) fail(error);
      return JSON.stringify(data);
    },
  });
}

export interface DailyBackup {
  name: string;
  path: string;
  size: number | null;
}

/** Cópias diárias guardadas pelo Evo (as 7 últimas). */
export function useDailyBackups(enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['daily-backups', companyId],
    enabled: enabled && !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<DailyBackup[]> => {
      const { data, error } = await client.storage
        .from('backups')
        .list(companyId!, { limit: 20, sortBy: { column: 'name', order: 'desc' } });
      if (error) fail(error);
      return (data ?? [])
        .filter((f) => f.name.endsWith('.json.gz'))
        .map((f) => ({
          name: f.name,
          path: `${companyId!}/${f.name}`,
          size: typeof f.metadata?.size === 'number' ? (f.metadata.size as number) : null,
        }));
    },
  });
}

/** Link temporário (5 min) para baixar uma cópia diária. */
export function useDailyBackupLink() {
  const { client } = useCompany();
  return useMutation({
    mutationFn: async (path: string): Promise<string> => {
      const { data, error } = await client.storage
        .from('backups')
        .createSignedUrl(path, 300, { download: true });
      if (error) fail(error);
      return data.signedUrl;
    },
  });
}
