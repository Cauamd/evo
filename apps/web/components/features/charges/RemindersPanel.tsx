"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, MessageCircle, Pause, Play, SkipForward, Undo2 } from "lucide-react";
import {
  REMINDER_KIND_LABEL, TEMPLATE_VARS, checkReminderSettings, fillTemplate, formatDate, isoDay, whatsappLink, type ReminderKind, type ReminderSettings,
} from "@evo/core";
import {
  usePermissions, useReceivables, useReminderQueue, useRemindersToday, useReminderSettings, useSetCustomerRemindersPaused, useSetReminderSettings, useSetReminderStatus, useCustomers, type ReminderItem,
} from "@evo/data";
import { brl, cn, dateTimeBR, firstName } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/Field";
import { Badge, Callout, Card, CardHeader, EmptyState, PageSkeleton, Tabs } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { QUEUE_LABEL, QUEUE_TONE } from "./CustomerReminders";

function mensagem(r: ReminderItem, s: ReminderSettings) {
  return fillTemplate(s.templates[r.kind], { cliente: firstName(r.customerName), valor: brl(r.amountCents), vencimento: formatDate(r.dueOn), link: r.link });
}

function WhatsPreview({ text, time }: { text: string; time: string }) {
  return (
    <div className="rounded-[16px] bg-[#E9E2D8] p-4" role="group" aria-label="Prévia da mensagem no WhatsApp">
      <div className="ml-auto max-w-[88%] rounded-[10px] rounded-tr-none bg-[#D9FDD3] px-3 py-2 text-[14px] leading-5 text-[#111b21] shadow-sm">
        <p className="whitespace-pre-wrap">{text}</p>
        <p className="mt-1 text-right text-[11px] text-[#667781]">{time} ✓✓</p>
      </div>
    </div>
  );
}

/** Pausar por cliente: só quem tem fiado em aberto ou já está pausado. */
function PauseList() {
  const { data: customers = [] } = useCustomers();
  const { data: open = [] } = useReceivables();
  const pause = useSetCustomerRemindersPaused();
  const ids = new Set(open.map((r) => r.customerId));
  const rows = customers.filter((c) => ids.has(c.id) || c.remindersPaused);
  if (!rows.length) return null;
  return (
    <div>
      <p className="mb-2 text-[14px] font-medium text-ink">Pausar por cliente</p>
      <ul className="flex flex-wrap gap-2">
        {rows.map((c) => (
          <li key={c.id}>
            <Button
              size="sm"
              variant={c.remindersPaused ? "secondary" : "ghost"}
              aria-pressed={c.remindersPaused}
              icon={c.remindersPaused ? <Play className="h-3.5 w-3.5" strokeWidth={1.75} /> : <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => pause.mutate({ customerId: c.id, paused: !c.remindersPaused }, { onError: (e) => toast.error(errorText(e)) })}
            >
              {firstName(c.name)} {c.remindersPaused ? "(pausado)" : ""}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Regras({ inicial }: { inicial: ReminderSettings }) {
  const salvar = useSetReminderSettings();
  const [s, setS] = useState(inicial);
  const [kind, setKind] = useState<ReminderKind>("before");
  const [erro, setErro] = useState<string | null>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(inicial);
  const sample = { cliente: "Marina", valor: brl(18000), vencimento: formatDate(isoDay()), link: "https://pagar.exemplo/abc" };
  const onSave = () => {
    const e = checkReminderSettings(s);
    setErro(e);
    if (!e) salvar.mutate(s, { onSuccess: () => toast.success("Regras salvas. A fila foi refeita."), onError: (x) => setErro(errorText(x)) });
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="space-y-4 p-5 sm:p-6">
          <CardHeader title="Quando avisar" />
          <Checkbox checked={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} label="Montar a fila de lembretes" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Dias antes" htmlFor="rm-b" hint="0 não avisa">
              <Input id="rm-b" type="number" min={0} max={30} className="t-data" value={s.daysBefore} onChange={(e) => setS({ ...s, daysBefore: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })} />
            </Field>
            <Field label="Dias depois" htmlFor="rm-a" hint="0 não avisa">
              <Input id="rm-a" type="number" min={0} max={60} className="t-data" value={s.daysAfter} onChange={(e) => setS({ ...s, daysAfter: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })} />
            </Field>
            <Field label="Horário" htmlFor="rm-t">
              <Input id="rm-t" type="time" className="t-data" value={s.sendAt} onChange={(e) => setS({ ...s, sendAt: e.target.value })} />
            </Field>
          </div>
          <Checkbox checked={s.onDue} onChange={(v) => setS({ ...s, onDue: v })} label="Avisar também no dia do vencimento" />
          <PauseList />
        </Card>
        <Card className="space-y-4 p-5 sm:p-6">
          <CardHeader title="Mensagens" subtitle={`Variáveis: ${TEMPLATE_VARS.join(" ")}`} />
          <Tabs id="rm-kind" value={kind} onChange={setKind} items={(["before", "due", "after"] as const).map((k) => ({ value: k, label: REMINDER_KIND_LABEL[k] }))} />
          <Field label={`Modelo: ${REMINDER_KIND_LABEL[kind].toLowerCase()}`} htmlFor="rm-tpl" hint="Sem cobrança, a frase com {link} sai da mensagem.">
            <Textarea id="rm-tpl" rows={4} maxLength={600} value={s.templates[kind]} onChange={(e) => setS({ ...s, templates: { ...s.templates, [kind]: e.target.value } })} />
          </Field>
          <WhatsPreview text={fillTemplate(s.templates[kind], sample)} time={s.sendAt} />
        </Card>
      </div>
      {erro && (
        <p role="alert" className="text-[14px] text-erro-ink">
          {erro}
        </p>
      )}
      <div className="flex justify-end">
        <Button variant="primary" loading={salvar.isPending} disabled={!dirty} onClick={onSave}>
          Salvar regras
        </Button>
      </div>
    </div>
  );
}

/** Fila de hoje: tocar abre o WhatsApp com a mensagem pronta e marca como enviado (ADR 0028). */
export function RemindersPanel() {
  const { isOwner } = usePermissions();
  const regras = useReminderSettings();
  const fila = useRemindersToday();
  // reminders_today refaz a fila; só depois dela a lista completa está em dia
  const todos = useReminderQueue({ enabled: fila.isSuccess });
  const { data: customers = [] } = useCustomers();
  const status = useSetReminderStatus();

  if (fila.isLoading || regras.isLoading) return <PageSkeleton />;
  if (fila.isError || regras.isError) return <LoadError message={errorText(fila.error ?? regras.error)} onRetry={() => void Promise.all([fila.refetch(), regras.refetch()])} />;
  const s = regras.data!;
  const itens = fila.data ?? [];
  const pendentes = itens.filter((r) => r.status === "pending");
  const queue = todos.data ?? [];
  const change = (id: string, to: "sent" | "skipped" | "pending") => status.mutate({ id, status: to }, { onError: (e) => toast.error(errorText(e)) });

  return (
    <div className="space-y-5">
      <Callout tone="info" title="Você toca, o WhatsApp abre com a mensagem pronta.">
        O Evo monta a fila dos fiados e das cobranças em aberto. Quem manda é você, do seu número: nada sai sozinho.
      </Callout>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <CardHeader
            icon={<MessageCircle className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            title="Para mandar hoje"
            subtitle={s.enabled ? `Os lembretes entram aqui às ${s.sendAt}.` : "Os lembretes estão desligados nas regras abaixo."}
          />
          <Badge tone={pendentes.length ? "aviso" : "neutral"}>{pendentes.length === 1 ? "1 para mandar" : `${pendentes.length} para mandar`}</Badge>
        </div>
        {itens.length === 0 ? (
          <EmptyState illustration="receipt" title="Nada para mandar hoje" description="Quando um fiado ou cobrança chegar perto do vencimento, o lembrete aparece aqui." className="py-8" />
        ) : (
          <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)]">
            {itens.map((r) => {
              const texto = mensagem(r, s);
              const wa = whatsappLink(r.customerPhone, texto);
              const enviado = r.status === "sent";
              return (
                <li key={r.id} className={cn("flex flex-wrap items-center gap-3 p-5", enviado && "opacity-70")}>
                  <div className="min-w-[220px] flex-1">
                    <p className="text-[15px] text-ink">
                      <span className="font-medium">{r.customerName}</span> · {brl(r.amountCents)}
                    </p>
                    <p className="t-caption text-ink-soft">
                      {REMINDER_KIND_LABEL[r.kind]} · {r.origin} · vence {formatDate(r.dueOn)}
                    </p>
                    <p className="mt-1 text-[14px] text-ink-soft">{texto}</p>
                    {!wa && !enviado && <p className="t-caption mt-1 text-erro-ink">Cliente sem celular cadastrado.</p>}
                  </div>
                  <div className="flex gap-2">
                    {enviado ? (
                      <>
                        <Badge tone="sucesso">
                          <Check className="mr-1 inline h-3.5 w-3.5" strokeWidth={2} />
                          Enviado
                        </Badge>
                        <Button size="sm" variant="ghost" icon={<Undo2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => change(r.id, "pending")}>
                          Desfazer
                        </Button>
                      </>
                    ) : (
                      <>
                        {wa && (
                          <Button size="sm" variant="primary" href={wa} external icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />} onClick={() => change(r.id, "sent")}>
                            Mandar
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" icon={<SkipForward className="h-4 w-4" strokeWidth={1.75} />} onClick={() => change(r.id, "skipped")}>
                          Pular
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {isOwner && <Regras key={JSON.stringify(s)} inicial={s} />}
      <Card className="overflow-hidden">
        <div className="p-5">
          <CardHeader title="Fila de envios" subtitle={`${queue.filter((q) => q.status === "pending").length} agendados`} />
        </div>
        {todos.isError ? (
          <LoadError message={errorText(todos.error)} onRetry={() => void todos.refetch()} />
        ) : queue.length === 0 ? (
          <EmptyState illustration="receipt" title="Fila vazia" description="Quando houver cobrança pendente, os lembretes aparecem aqui." className="py-8" />
        ) : (
          <TableShell minWidth={560}>
            <thead>
              <tr>
                <Th className="pl-5">Quando</Th>
                <Th>Cliente</Th>
                <Th>Tipo</Th>
                <Th className="pr-5">Status</Th>
              </tr>
            </thead>
            <tbody>
              {queue.map((q) => (
                <tr key={q.id} className={trClass}>
                  <td className={cn(tdClass, "t-data pl-5 text-[13px]")}>{dateTimeBR(q.sentAt ?? q.scheduledAt)}</td>
                  <td className={tdClass}>{customers.find((c) => c.id === q.customerId)?.name ?? "Cliente"}</td>
                  <td className={tdClass}>{REMINDER_KIND_LABEL[q.kind]}</td>
                  <td className={cn(tdClass, "pr-5")}>
                    <Badge tone={QUEUE_TONE[q.status]}>{QUEUE_LABEL[q.status]}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>
    </div>
  );
}
