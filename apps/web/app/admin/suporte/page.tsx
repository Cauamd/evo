'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Paperclip } from 'lucide-react';
import {
  PLAN_LABEL,
  supportDueText,
  TICKET_STATUS_LABEL,
  TRAINING_STATUS_LABEL,
  type PlanId,
} from '@evo/core';
import {
  adminAttachmentUrl,
  useAdminReplyTicket,
  useAdminResolveTicket,
  useAdminSetTraining,
  useAdminSupportQueue,
  useAdminTicket,
  useAdminTrainings,
  type AdminTrainingRow,
} from '@/lib/admin';
import { cn, dateTimeBR } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { FilterChips } from '@/components/ui/Table';
import { LoadError, errorText } from '@/components/ui/LoadError';
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  PageSkeleton,
  SectionTag,
  Tabs,
} from '@/components/ui/primitives';

type Fila = 'pending' | 'answered' | 'resolved' | 'all';

function TicketModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useAdminTicket(id);
  const reply = useAdminReplyTicket();
  const resolve = useAdminResolveTicket();
  const [body, setBody] = useState('');
  if (!id) return null;
  const d = t.data;
  const send = (fechar: boolean) =>
    reply.mutate(
      { id, body, resolve: fechar },
      {
        onSuccess: () => {
          toast.success(fechar ? 'Respondido e resolvido' : 'Resposta enviada', {
            description: 'O cliente vê no sistema e no sino.',
          });
          setBody('');
          onClose();
        },
        onError: (e) => toast.error(errorText(e)),
      },
    );
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={d ? `Chamado nº ${d.number}: ${d.subject}` : 'Chamado'}
      description={
        d
          ? `${d.company_name} · ${PLAN_LABEL[d.plan as PlanId] ?? d.plan} · ${d.author_email ?? '—'} · ${dateTimeBR(d.created_at)}`
          : undefined
      }
      footer={
        d ? (
          <>
            {d.status !== 'resolved' && (
              <Button
                variant="ghost"
                loading={resolve.isPending}
                onClick={() =>
                  resolve.mutate(id, {
                    onSuccess: onClose,
                    onError: (e) => toast.error(errorText(e)),
                  })
                }
              >
                Resolver sem responder
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={!body.trim()}
              loading={reply.isPending}
              onClick={() => send(false)}
            >
              Responder
            </Button>
            <Button
              variant="primary"
              disabled={!body.trim()}
              loading={reply.isPending}
              onClick={() => send(true)}
            >
              Responder e resolver
            </Button>
          </>
        ) : undefined
      }
    >
      {t.isLoading ? (
        <p className="text-[14px] text-ink-soft">Carregando…</p>
      ) : t.isError || !d ? (
        <LoadError message={errorText(t.error)} onRetry={() => void t.refetch()} />
      ) : (
        <div className="space-y-3">
          <p className="whitespace-pre-wrap rounded-ctl bg-white px-3 py-2 text-[14px] text-ink ring-1 ring-[var(--line-light)]">
            {d.description}
          </p>
          {d.attachment_path && (
            <button
              type="button"
              className="t-caption inline-flex items-center gap-1 text-indigo hover:underline"
              onClick={async () => {
                try {
                  window.open(await adminAttachmentUrl(d.attachment_path!), '_blank', 'noopener');
                } catch (e) {
                  toast.error(errorText(e));
                }
              }}
            >
              <Paperclip className="h-3 w-3" aria-hidden /> Ver anexo
            </button>
          )}
          {d.replies.map((r) => (
            <p
              key={r.id}
              className={cn(
                'whitespace-pre-wrap rounded-ctl px-3 py-2 text-[14px]',
                r.author === 'evo'
                  ? 'bg-lav-clara text-ink'
                  : 'bg-white text-ink ring-1 ring-[var(--line-light)]',
              )}
            >
              <strong>{r.author === 'evo' ? 'Evo' : 'Cliente'}:</strong> {r.body}
              <span className="t-caption ml-2 text-ink-soft">{dateTimeBR(r.created_at)}</span>
            </p>
          ))}
          <Field label="Resposta" htmlFor="adm-rp">
            <Textarea
              id="adm-rp"
              rows={4}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
        </div>
      )}
    </Modal>
  );
}

function Tickets() {
  const [fila, setFila] = useState<Fila>('pending');
  const q = useAdminSupportQueue(fila);
  const [aberto, setAberto] = useState<string | null>(null);
  const now = new Date();
  return (
    <Card className="p-5 sm:p-6">
      <FilterChips
        label="Fila de chamados"
        value={fila}
        onChange={setFila}
        items={[
          { value: 'pending' as const, label: 'Aguardando o Evo' },
          { value: 'answered' as const, label: 'Respondidos' },
          { value: 'resolved' as const, label: 'Resolvidos' },
          { value: 'all' as const, label: 'Todos' },
        ]}
      />
      {q.isLoading ? (
        <PageSkeleton />
      ) : q.isError ? (
        <div className="mt-4">
          <LoadError message={errorText(q.error)} onRetry={() => void q.refetch()} />
        </div>
      ) : !q.data?.length ? (
        <EmptyState title="Fila vazia" description="Nenhum chamado nesta situação." />
      ) : (
        <ul className="mt-4 divide-y divide-[var(--line-light)]">
          {q.data.map((t) => {
            const late = t.status === 'open' && t.dueAt && new Date(t.dueAt) <= now;
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="t-data text-[13px] text-ink-soft">nº {t.number}</span>
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left text-[15px] text-ink hover:underline"
                  onClick={() => setAberto(t.id)}
                >
                  {t.subject}
                </button>
                <Link
                  href={`/admin/empresas/${t.companyId}`}
                  className="text-[13px] text-indigo hover:underline"
                >
                  {t.companyName}
                </Link>
                <Badge tone={t.plan === 'deluxe' ? 'indigo' : 'neutral'}>
                  {PLAN_LABEL[t.plan as PlanId] ?? t.plan}
                </Badge>
                <Badge
                  tone={
                    t.status === 'resolved'
                      ? 'sucesso'
                      : t.status === 'answered'
                        ? 'info'
                        : late
                          ? 'erro'
                          : 'aviso'
                  }
                >
                  {t.status === 'open'
                    ? t.dueAt
                      ? late
                        ? 'Prazo vencido'
                        : supportDueText(now, new Date(t.dueAt))
                      : 'Sem prazo'
                    : TICKET_STATUS_LABEL[t.status]}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
      <TicketModal key={aberto ?? 'none'} id={aberto} onClose={() => setAberto(null)} />
    </Card>
  );
}

function ConfirmTraining({ r, onClose }: { r: AdminTrainingRow | null; onClose: () => void }) {
  const set = useAdminSetTraining();
  const [when, setWhen] = useState(r ? `${r.preferredDate}T${r.preferredTime}` : '');
  const [note, setNote] = useState('');
  if (!r) return null;
  const run = (status: 'confirmed' | 'done' | 'canceled') =>
    set.mutate(
      // datetime-local sem fuso: o horário é de São Paulo (UTC-3)
      {
        id: r.id,
        status,
        scheduledAt: status === 'confirmed' && when ? `${when}:00-03:00` : undefined,
        note,
      },
      {
        onSuccess: () => (toast.success('Treinamento atualizado'), onClose()),
        onError: (e) => toast.error(errorText(e)),
      },
    );
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Treinamento: ${r.companyName}`}
      description={`Pedido para ${r.preferredDate.split('-').reverse().join('/')} às ${r.preferredTime}${r.ownerEmail ? ` · ${r.ownerEmail}` : ''}`}
      footer={
        <>
          <Button variant="ghost" loading={set.isPending} onClick={() => run('canceled')}>
            Cancelar pedido
          </Button>
          {r.status === 'confirmed' && (
            <Button variant="secondary" loading={set.isPending} onClick={() => run('done')}>
              Marcar como feito
            </Button>
          )}
          <Button
            variant="primary"
            disabled={!when}
            loading={set.isPending}
            onClick={() => run('confirmed')}
          >
            Confirmar horário
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {r.notes && (
          <p className="rounded-ctl bg-lav-clara px-3 py-2 text-[14px] text-ink">{r.notes}</p>
        )}
        <Field label="Dia e horário (Brasília)" htmlFor="tr-when">
          <Input
            id="tr-when"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </Field>
        <Field
          label="Recado para o cliente"
          htmlFor="tr-note"
          optional
          hint="Ex.: link da chamada."
        >
          <Input
            id="tr-note"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}

function Trainings() {
  const q = useAdminTrainings();
  const [sel, setSel] = useState<AdminTrainingRow | null>(null);
  return (
    <Card className="p-5 sm:p-6">
      {q.isLoading ? (
        <PageSkeleton />
      ) : q.isError ? (
        <LoadError message={errorText(q.error)} onRetry={() => void q.refetch()} />
      ) : !q.data?.length ? (
        <EmptyState
          title="Nenhum pedido de treinamento"
          description="Os pedidos da Implantação (Deluxe) aparecem aqui."
        />
      ) : (
        <ul className="divide-y divide-[var(--line-light)]">
          {q.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="min-w-0 flex-1 text-[15px] text-ink">{r.companyName}</span>
              <span className="t-data text-[13px] text-ink-soft">
                {r.scheduledAt
                  ? dateTimeBR(r.scheduledAt)
                  : `${r.preferredDate.split('-').reverse().join('/')} ${r.preferredTime}`}
              </span>
              <Badge
                tone={
                  r.status === 'requested'
                    ? 'aviso'
                    : r.status === 'confirmed'
                      ? 'info'
                      : r.status === 'done'
                        ? 'sucesso'
                        : 'neutral'
                }
              >
                {TRAINING_STATUS_LABEL[r.status]}
              </Badge>
              {(r.status === 'requested' || r.status === 'confirmed') && (
                <Button size="sm" variant="secondary" onClick={() => setSel(r)}>
                  Abrir
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmTraining key={sel?.id ?? 'none'} r={sel} onClose={() => setSel(null)} />
    </Card>
  );
}

/** Suporte e implantação no /admin (F4 T12). Cada abertura fica no registro de acesso. */
export default function AdminSuporte() {
  const [aba, setAba] = useState<'chamados' | 'treinamentos'>('chamados');
  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Admin</SectionTag>}
        first="Suporte."
        second="Chamados pela ordem do prazo e pedidos de treinamento."
      />
      <Tabs
        id="adm-sup"
        value={aba}
        onChange={setAba}
        items={[
          { value: 'chamados', label: 'Chamados' },
          { value: 'treinamentos', label: 'Treinamentos' },
        ]}
      />
      {aba === 'chamados' ? <Tickets /> : <Trainings />}
    </div>
  );
}
