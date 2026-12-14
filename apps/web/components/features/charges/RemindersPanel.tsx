"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bell, Check, MessageCircle, SkipForward, Undo2 } from "lucide-react";
import {
  REMINDER_KIND_LABEL, TEMPLATE_VARS, checkReminderSettings, fillTemplate, formatDate, whatsappLink, type ReminderKind, type ReminderSettings,
} from "@evo/core";
import { usePermissions, useRemindersToday, useReminderSettings, useSetReminderSettings, useSetReminderStatus, type ReminderItem } from "@evo/data";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { Badge, Card, CardHeader, EmptyState, PageSkeleton } from "@/components/ui/primitives";
import { LoadError, errorText } from "@/components/ui/LoadError";

function mensagem(r: ReminderItem, s: ReminderSettings) {
  return fillTemplate(s.templates[r.kind], {
    cliente: r.customerName.split(" ")[0] ?? r.customerName,
    valor: brl(r.amountCents),
    vencimento: formatDate(r.dueOn),
    link: r.link,
  });
}

function Regras({ inicial }: { inicial: ReminderSettings }) {
  const salvar = useSetReminderSettings();
  const [s, setS] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const tpl = (k: ReminderKind, v: string) => setS({ ...s, templates: { ...s.templates, [k]: v } });
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Regras dos lembretes" subtitle={`Variáveis: ${TEMPLATE_VARS.join(" ")}. Sem cobrança, a frase com {link} sai da mensagem.`} />
      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <Switch id="lem-on" className="sm:col-span-4" checked={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} label="Montar a fila de lembretes" />
        <Field label="Dias antes (0 = não avisa)" htmlFor="lem-antes">
          <Input id="lem-antes" type="number" min={0} max={30} className="t-data" value={s.daysBefore} onChange={(e) => setS({ ...s, daysBefore: Math.trunc(Number(e.target.value) || 0) })} />
        </Field>
        <Field label="Dias depois (0 = não avisa)" htmlFor="lem-depois">
          <Input id="lem-depois" type="number" min={0} max={60} className="t-data" value={s.daysAfter} onChange={(e) => setS({ ...s, daysAfter: Math.trunc(Number(e.target.value) || 0) })} />
        </Field>
        <Field label="Horário" htmlFor="lem-hora">
          <Input id="lem-hora" type="time" className="t-data" value={s.sendAt} onChange={(e) => setS({ ...s, sendAt: e.target.value })} />
        </Field>
        <Switch id="lem-dia" checked={s.onDue} onChange={(v) => setS({ ...s, onDue: v })} label="Avisar no dia" />
        {(["before", "due", "after"] as const).map((k) => (
          <Field key={k} label={`Mensagem: ${REMINDER_KIND_LABEL[k].toLowerCase()}`} htmlFor={`lem-t-${k}`} className="sm:col-span-4">
            <Textarea id={`lem-t-${k}`} rows={2} maxLength={600} value={s.templates[k]} onChange={(e) => tpl(k, e.target.value)} />
          </Field>
        ))}
      </div>
      {erro && <p role="alert" className="mt-3 text-[14px] text-erro-ink">{erro}</p>}
      <div className="mt-4 flex justify-end">
        <Button
          variant="primary"
          loading={salvar.isPending}
          onClick={() => {
            const e = checkReminderSettings(s);
            setErro(e);
            if (!e) salvar.mutate(s, { onSuccess: () => toast.success("Regras salvas. A fila foi refeita."), onError: (x) => setErro(errorText(x)) });
          }}
        >
          Salvar regras
        </Button>
      </div>
    </Card>
  );
}

/** Fila de hoje: tocar abre o WhatsApp com a mensagem pronta e marca como enviado (ADR 0028). */
export function RemindersPanel() {
  const { isOwner } = usePermissions();
  const regras = useReminderSettings();
  const fila = useRemindersToday();
  const status = useSetReminderStatus();

  if (fila.isLoading || regras.isLoading) return <PageSkeleton />;
  if (fila.isError) return <LoadError message={errorText(fila.error)} onRetry={() => void fila.refetch()} />;
  const s = regras.data!;
  const itens = fila.data ?? [];
  const pendentes = itens.filter((r) => r.status === "pending");

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="text-[16px] font-medium text-ink">Para mandar hoje</p>
            <p className="t-caption text-ink-soft">
              {s.enabled ? `Os lembretes saem às ${s.sendAt}. Toque em "Mandar" para abrir o WhatsApp com a mensagem pronta.` : "Os lembretes estão desligados nas regras abaixo."}
            </p>
          </div>
          <Badge tone={pendentes.length ? "aviso" : "neutral"}>{pendentes.length} {pendentes.length === 1 ? "pendente" : "pendentes"}</Badge>
        </div>
        {itens.length === 0 ? (
          <EmptyState title="Nenhum lembrete para hoje" description="Quando um fiado ou uma cobrança estiver perto de vencer, o lembrete aparece aqui na hora marcada." className="py-10" />
        ) : (
          <ul className="divide-y divide-[var(--line-light)]">
            {itens.map((r) => {
              const texto = mensagem(r, s);
              const wa = whatsappLink(r.customerPhone, texto);
              const enviado = r.status === "sent";
              return (
                <li key={r.id} className={cn("flex flex-wrap items-start gap-3 px-5 py-4", enviado && "opacity-60")}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] text-ink">
                      {r.customerName} · <span className="t-data">{brl(r.amountCents)}</span>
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
                        <Badge tone="sucesso"><Check className="mr-1 inline h-3.5 w-3.5" strokeWidth={2} />Enviado</Badge>
                        <Button size="sm" variant="ghost" icon={<Undo2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => status.mutate({ id: r.id, status: "pending" })}>Desfazer</Button>
                      </>
                    ) : (
                      <>
                        {wa && (
                          <Button
                            size="sm"
                            variant="primary"
                            href={wa}
                            external
                            icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}
                            onClick={() => status.mutate({ id: r.id, status: "sent" }, { onError: (e) => toast.error(errorText(e)) })}
                          >
                            Mandar
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" icon={<SkipForward className="h-4 w-4" strokeWidth={1.75} />} onClick={() => status.mutate({ id: r.id, status: "skipped" }, { onError: (e) => toast.error(errorText(e)) })}>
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
      {isOwner && <Regras inicial={s} />}
    </div>
  );
}
