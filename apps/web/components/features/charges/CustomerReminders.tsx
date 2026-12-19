"use client";

import { MessageCircle, Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { REMINDER_KIND_LABEL } from "@evo/core";
import { useFeature, useReminderQueue, useSetCustomerRemindersPaused, type ReminderQueueItem } from "@evo/data";
import { dateTimeBR } from "@/lib/format";
import { Badge, Card, CardHeader } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { errorText } from "@/components/ui/LoadError";

export const QUEUE_TONE: Record<ReminderQueueItem["status"], "info" | "sucesso" | "neutral"> = { pending: "info", sent: "sucesso", skipped: "neutral", canceled: "neutral" };
export const QUEUE_LABEL: Record<ReminderQueueItem["status"], string> = { pending: "Agendado", sent: "Enviado", skipped: "Pulado", canceled: "Cancelado" };

/** Lembretes de cobrança deste cliente (some quando o plano não tem o recurso). */
export function CustomerReminders({ customerId, paused }: { customerId: string; paused: boolean }) {
  const ok = useFeature("lembretes-whatsapp");
  const { data: items = [] } = useReminderQueue({ customerId, enabled: ok });
  const pause = useSetCustomerRemindersPaused();
  if (!ok) return null;
  return (
    <Card className="p-5">
      <CardHeader
        icon={<MessageCircle className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Lembretes de cobrança"
        actions={
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={paused}
            loading={pause.isPending}
            icon={paused ? <Play className="h-4 w-4" strokeWidth={1.75} /> : <Pause className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() =>
              pause.mutate(
                { customerId, paused: !paused },
                { onSuccess: () => toast(paused ? "Lembretes ligados para este cliente" : "Lembretes pausados para este cliente"), onError: (e) => toast.error(errorText(e)) },
              )
            }
          >
            {paused ? "Retomar" : "Pausar"}
          </Button>
        }
      />
      {paused && <p className="mt-2 text-[14px] text-aviso-ink">Lembretes pausados para este cliente.</p>}
      {!paused && items.length === 0 && <p className="mt-2 text-[14px] text-ink-soft">Nada agendado. Fiados e cobranças em aberto entram na fila sozinhos.</p>}
      {items.length > 0 && (
        <ul className="mt-3 divide-y divide-[var(--line-light)]">
          {items.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-2 py-2 text-[14px]">
              <Badge tone={QUEUE_TONE[q.status]}>{QUEUE_LABEL[q.status]}</Badge>
              <span className="text-ink">{REMINDER_KIND_LABEL[q.kind]}</span>
              <span className="t-caption ml-auto text-ink-soft">{dateTimeBR(q.sentAt ?? q.scheduledAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
