'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CalendarCheck, Check, ChevronRight } from 'lucide-react';
import {
  DEPLOY_STEPS,
  isoDay,
  TRAINING_STATUS_LABEL,
  TRAINING_TIMES,
  trainingDayProblem,
} from '@evo/core';
import {
  useFeature,
  useImplantationStatus,
  useRequestTraining,
  useTrainingRequests,
} from '@evo/data';
import { cn, dateTimeBR } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Field, Textarea } from '@/components/ui/Field';
import { LoadError, errorText } from '@/components/ui/LoadError';
import {
  Badge,
  Callout,
  Card,
  CardHeader,
  PageHeader,
  PageSkeleton,
  ProgressBar,
  SectionTag,
} from '@/components/ui/primitives';

/** Próximos 10 dias úteis (aaaa-mm-dd), a partir de amanhã. */
function nextBusinessDays(today: string, n = 10): string[] {
  const out: string[] = [];
  const d = new Date(`${today}T12:00:00Z`);
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.toISOString().slice(0, 10);
    if (!trainingDayProblem(day, today)) out.push(day);
  }
  return out;
}

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  });

function Training() {
  const requests = useTrainingRequests();
  const request = useRequestTraining();
  const today = isoDay();
  const days = useMemo(() => nextBusinessDays(today), [today]);
  const [day, setDay] = useState(days[0] ?? '');
  const [slot, setSlot] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const current = requests.data?.find((r) => r.status === 'requested' || r.status === 'confirmed');
  return (
    <Card id="treinamento" className="scroll-mt-4 p-5 sm:p-6">
      <CardHeader
        icon={<CalendarCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Treinamento de 1h"
        subtitle="Escolha o dia e o horário. A equipe do Evo confirma por aqui e avisa no sino."
      />
      {requests.isError ? (
        <div className="mt-4">
          <LoadError message={errorText(requests.error)} onRetry={() => void requests.refetch()} />
        </div>
      ) : current ? (
        <div className="mt-4 rounded-ctl bg-[#ECFBF4] px-4 py-3 text-[14px] text-ink">
          <Badge tone={current.status === 'confirmed' ? 'sucesso' : 'info'}>
            {TRAINING_STATUS_LABEL[current.status]}
          </Badge>{' '}
          {current.status === 'confirmed' && current.scheduledAt ? (
            <>
              Marcado para <strong>{dateTimeBR(current.scheduledAt)}</strong>.
            </>
          ) : (
            <>
              Você pediu <strong>{dayLabel(current.preferredDate)}</strong> às{' '}
              <strong>{current.preferredTime}</strong>. O Evo confirma o horário.
            </>
          )}
          {current.adminNote && <p className="mt-1 text-ink-soft">{current.adminNote}</p>}
        </div>
      ) : (
        <>
          <div
            className="mt-4 flex gap-2 overflow-x-auto pb-1"
            role="radiogroup"
            aria-label="Dia do treinamento"
          >
            {days.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={day === d}
                onClick={() => setDay(d)}
                className={cn(
                  'min-w-[88px] shrink-0 rounded-ctl border px-3 py-2 text-[13px] capitalize',
                  day === d
                    ? 'border-brand-solid bg-brand-solid text-brand-solid-contrast'
                    : 'border-[var(--line-light)] bg-white text-ink',
                )}
              >
                {dayLabel(d)}
              </button>
            ))}
          </div>
          <div
            className="mt-3 flex flex-wrap gap-2"
            role="radiogroup"
            aria-label="Horário do treinamento"
          >
            {TRAINING_TIMES.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={slot === s}
                onClick={() => setSlot(s)}
                className={cn(
                  't-data h-10 rounded-ctl border px-4 text-[14px]',
                  slot === s
                    ? 'border-brand-solid bg-brand-solid text-brand-solid-contrast'
                    : 'border-[var(--line-light)] bg-white text-ink',
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <Field
            label="O que você quer ver no treinamento?"
            htmlFor="tr-n"
            optional
            className="mt-4"
          >
            <Textarea
              id="tr-n"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <Button
            className="mt-4"
            variant="primary"
            disabled={!slot || !day}
            loading={request.isPending}
            onClick={() =>
              slot &&
              request.mutate(
                { date: day, time: slot, notes },
                {
                  onSuccess: () =>
                    toast.success('Pedido enviado', {
                      description: 'A equipe do Evo confirma o horário e avisa no sino.',
                    }),
                  onError: (er) => toast.error(errorText(er)),
                },
              )
            }
          >
            Pedir este horário
          </Button>
        </>
      )}
    </Card>
  );
}

/** Implantação (Deluxe, F4 T12): passos que se marcam sozinhos e o pedido do treinamento de 1h. Só web (ADR 0029). */
export default function ImplantacaoPage() {
  const allowed = useFeature('implantacao');
  const status = useImplantationStatus();
  if (!allowed)
    return (
      <div className="space-y-5">
        <PageHeader
          tag={<SectionTag>Minha empresa</SectionTag>}
          first="Implantação."
          second="O caminho para deixar tudo rodando, com o Evo do seu lado."
        />
        <Callout
          tone="info"
          title="Faz parte do plano Deluxe"
          action={
            <Button size="sm" variant="primary" href="/planos">
              Ver planos
            </Button>
          }
        >
          A equipe do Evo configura tudo junto com você e faz 1h de treinamento.
        </Callout>
      </div>
    );
  if (status.isLoading) return <PageSkeleton />;
  if (status.isError)
    return <LoadError message={errorText(status.error)} onRetry={() => void status.refetch()} />;
  const done = status.data!;
  const n = DEPLOY_STEPS.filter((s) => done[s.id]).length;
  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Minha empresa</SectionTag>}
        first="Implantação."
        second="O caminho para deixar tudo rodando, com o Evo do seu lado."
      />
      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="t-h6 text-ink">
            {n === DEPLOY_STEPS.length
              ? 'Tudo pronto. Agora é só vender!'
              : `${n} de ${DEPLOY_STEPS.length} passos feitos`}
          </p>
          <span className="t-data text-[14px] text-ink-soft">
            {Math.round((n / DEPLOY_STEPS.length) * 100)}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Progresso da implantação"
          aria-valuenow={n}
          aria-valuemin={0}
          aria-valuemax={DEPLOY_STEPS.length}
        >
          <ProgressBar value={n} max={DEPLOY_STEPS.length} className="mt-3" />
        </div>
        <ol className="mt-5 divide-y divide-[var(--line-light)]">
          {DEPLOY_STEPS.map((s, i) => {
            const ok = done[s.id];
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                <span
                  aria-hidden
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-[13px]',
                    ok
                      ? 'border-sucesso bg-sucesso text-white'
                      : 'border-[var(--line-light-hover)] text-ink-soft',
                  )}
                >
                  {ok ? <Check className="h-4 w-4" strokeWidth={2.5} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block text-[15px]',
                      ok ? 'text-ink-soft line-through' : 'text-ink',
                    )}
                  >
                    {s.title}
                    <span className="sr-only">{ok ? ' (feito)' : ' (a fazer)'}</span>
                  </span>
                  <span className="t-caption text-ink-soft">{s.text}</span>
                </span>
                {!ok && (
                  <Button
                    size="sm"
                    variant="secondary"
                    href={s.href}
                    icon={<ChevronRight className="h-4 w-4" strokeWidth={1.75} />}
                  >
                    {s.cta}
                  </Button>
                )}
              </li>
            );
          })}
        </ol>
      </Card>
      <Training />
    </div>
  );
}
