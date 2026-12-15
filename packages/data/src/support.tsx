import {
  supportAttachmentPath,
  type DeployStep,
  type SupportReply,
  type SupportTicket,
  type TicketStatus,
  type TrainingStatus,
} from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

/** Suporte e implantação (F4 T12, ADR 0032). */
export function useSupportTickets() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['support', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<SupportTicket[]> => {
      const { data, error } = await client
        .from('support_tickets')
        .select(
          'id, number, subject, description, attachment_path, response_hours, due_at, status, last_reply_at, resolved_at, created_at',
        )
        .eq('company_id', companyId!)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) fail(error);
      return (data ?? []).map((t) => ({
        id: t.id,
        number: t.number,
        subject: t.subject,
        description: t.description,
        attachmentPath: t.attachment_path,
        responseHours: t.response_hours,
        dueAt: t.due_at,
        status: t.status as TicketStatus,
        lastReplyAt: t.last_reply_at,
        resolvedAt: t.resolved_at,
        createdAt: t.created_at,
      }));
    },
  });
}

export function useSupportReplies(ticketId: string | null) {
  const { client } = useCompany();
  return useQuery({
    queryKey: ['support-replies', ticketId],
    enabled: !!ticketId,
    queryFn: async (): Promise<SupportReply[]> => {
      const { data, error } = await client
        .from('support_replies')
        .select('id, author, body, created_at')
        .eq('ticket_id', ticketId!)
        .order('created_at');
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        id: r.id,
        author: r.author as SupportReply['author'],
        body: r.body,
        createdAt: r.created_at,
      }));
    },
  });
}

export interface AttachmentInput {
  name: string;
  type: string;
  /** Blob na web; no app, ArrayBuffer lido do arquivo escolhido. */
  body: Blob | ArrayBuffer;
}

export function useOpenTicket() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      subject: string;
      description: string;
      attachment?: AttachmentInput | null;
    }): Promise<{ id: string; number: number }> => {
      let path: string | undefined;
      if (v.attachment) {
        path = supportAttachmentPath(active!.id, v.attachment.name);
        const up = await client.storage
          .from('support-files')
          .upload(path, v.attachment.body, { contentType: v.attachment.type, upsert: false });
        if (up.error)
          fail({ message: 'Não deu para enviar o anexo. Use imagem, PDF ou texto de até 5 MB.' });
      }
      const { data, error } = await client.rpc('open_support_ticket', {
        p_company: active!.id,
        p_subject: v.subject.trim(),
        p_description: v.description.trim(),
        p_attachment: path,
      });
      if (error) fail(error);
      return data as { id: string; number: number };
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['support', active?.id ?? null] }),
  });
}

export function useReplyTicket() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ ticketId, body }: { ticketId: string; body: string }) => {
      const { error } = await client.rpc('reply_support_ticket', {
        p_ticket: ticketId,
        p_body: body.trim(),
      });
      if (error) fail(error);
    },
    onSuccess: (_d, v) => {
      void qc.invalidateQueries({ queryKey: ['support', active?.id ?? null] });
      void qc.invalidateQueries({ queryKey: ['support-replies', v.ticketId] });
    },
  });
}

export function useResolveTicket() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ticketId: string) => {
      const { error } = await client.rpc('resolve_support_ticket', { p_ticket: ticketId });
      if (error) fail(error);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['support', active?.id ?? null] }),
  });
}

/** Link temporário (5 min) do anexo. */
export function useSupportAttachmentLink() {
  const { client } = useCompany();
  return useMutation({
    mutationFn: async (path: string): Promise<string> => {
      const { data, error } = await client.storage.from('support-files').createSignedUrl(path, 300);
      if (error) fail(error);
      return data.signedUrl;
    },
  });
}

export interface TrainingRequest {
  id: string;
  preferredDate: string;
  preferredTime: string;
  notes: string | null;
  status: TrainingStatus;
  scheduledAt: string | null;
  adminNote: string | null;
  createdAt: string;
}

export function useTrainingRequests() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['training', companyId],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<TrainingRequest[]> => {
      const { data, error } = await client
        .from('training_requests')
        .select(
          'id, preferred_date, preferred_time, notes, status, scheduled_at, admin_note, created_at',
        )
        .eq('company_id', companyId!)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        id: r.id,
        preferredDate: r.preferred_date,
        preferredTime: r.preferred_time.slice(0, 5),
        notes: r.notes,
        status: r.status as TrainingStatus,
        scheduledAt: r.scheduled_at,
        adminNote: r.admin_note,
        createdAt: r.created_at,
      }));
    },
  });
}

export function useRequestTraining() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { date: string; time: string; notes?: string }) => {
      const { error } = await client.rpc('request_training', {
        p_company: active!.id,
        p_date: v.date,
        p_time: v.time,
        p_notes: v.notes,
      });
      if (error) fail(error);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['training', active?.id ?? null] });
      void qc.invalidateQueries({ queryKey: ['implantation', active?.id ?? null] });
    },
  });
}

export function useImplantationStatus() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['implantation', companyId],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<Record<DeployStep, boolean>> => {
      const { data, error } = await client.rpc('implantation_status', { p_company: companyId! });
      if (error) fail(error);
      return data as Record<DeployStep, boolean>;
    },
  });
}
