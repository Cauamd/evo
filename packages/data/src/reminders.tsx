import { parseReminderSettings, reminderSettingsPayload, type ReminderKind, type ReminderSettings } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

/** Lembrete da fila de hoje (F4 T8). */
export interface ReminderItem {
  id: string;
  kind: ReminderKind;
  scheduledAt: string;
  status: 'pending' | 'sent';
  sentAt: string | null;
  dueOn: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  amountCents: number;
  link: string | null;
  /** "Cobrança nº 3" ou "Venda nº 128" */
  origin: string;
}

export function useReminderSettings() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['reminder-settings', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<ReminderSettings> => {
      const { data, error } = await client.from('companies').select('settings').eq('id', companyId!).single();
      if (error) fail(error);
      const s = (data?.settings ?? {}) as Record<string, unknown>;
      return parseReminderSettings(s.reminders);
    },
  });
}

export function useSetReminderSettings() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (s: ReminderSettings) => {
      const { error } = await client.rpc('set_reminder_settings', { p_company: companyId!, p: reminderSettingsPayload(s) });
      if (error) fail(error);
    },
    onSuccess: () => Promise.all(['reminder-settings', 'reminders-today'].map((k) => qc.invalidateQueries({ queryKey: [k, companyId] }))),
  });
}

export function useRemindersToday(enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['reminders-today', companyId],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<ReminderItem[]> => {
      const { data, error } = await client.rpc('reminders_today', { p_company: companyId! });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        id: r.id,
        kind: r.kind as ReminderKind,
        scheduledAt: r.scheduled_at,
        status: r.status === 'sent' ? 'sent' : 'pending',
        sentAt: r.sent_at,
        dueOn: r.due_on,
        customerId: r.customer_id,
        customerName: r.customer_name,
        customerPhone: r.customer_phone,
        amountCents: Number(r.amount_cents),
        link: r.link,
        origin: r.charge_number != null ? `Cobrança nº ${r.charge_number}` : `Venda nº ${r.sale_number ?? ''}`,
      }));
    },
  });
}

export function useSetReminderStatus() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { id: string; status: 'sent' | 'skipped' | 'pending' }) => {
      const { error } = await client.rpc('set_reminder_status', { p_reminder: v.id, p_status: v.status });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reminders-today', companyId] }),
  });
}

export function useSetCustomerRemindersPaused() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { customerId: string; paused: boolean }) => {
      const { error } = await client.rpc('set_customer_reminders_paused', { p_customer: v.customerId, p_paused: v.paused });
      if (error) fail(error);
    },
    onSuccess: () => Promise.all(['customers', 'customer', 'reminders-today'].map((k) => qc.invalidateQueries({ queryKey: [k, companyId] }))),
  });
}

/** Uma linha da fila inteira: o que está agendado, saiu, foi pulado ou deixou de valer. */
export interface ReminderQueueItem {
  id: string;
  customerId: string;
  kind: ReminderKind;
  scheduledAt: string;
  sentAt: string | null;
  status: 'pending' | 'sent' | 'skipped' | 'canceled';
}

/** Fila completa (a RLS já limita a quem cuida de vendas, caixa ou clientes). */
export function useReminderQueue(opts: { customerId?: string; enabled?: boolean } = {}) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['reminders-today', companyId, 'queue', opts.customerId ?? null],
    enabled: !!companyId && (opts.enabled ?? true),
    queryFn: async (): Promise<ReminderQueueItem[]> => {
      let q = client
        .from('reminder_queue')
        .select('id, customer_id, kind, scheduled_at, sent_at, status')
        .eq('company_id', companyId!)
        .order('scheduled_at', { ascending: false })
        .limit(opts.customerId ? 8 : 40);
      if (opts.customerId) q = q.eq('customer_id', opts.customerId);
      const { data, error } = await q;
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        id: r.id,
        customerId: r.customer_id,
        kind: r.kind as ReminderKind,
        scheduledAt: r.scheduled_at,
        sentAt: r.sent_at,
        status: r.status as ReminderQueueItem['status'],
      }));
    },
  });
}
