"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, CheckCircle2, Circle, FileText, Plus, Target, Trash2, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import { formatDate, goalPercent, panelLine, periodLabel, receiptPayrollUrl, saudacao } from "@evo/core";
import { useAddTask, useCompany, useDeleteTask, useEmployees, useMyPanel, usePermissions, useStaffTasks, useToggleTask } from "@evo/data";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, ProgressBar, SectionTag, Stagger, StaggerItem } from "@/components/ui/primitives";
import { LoadError, errorText } from "@/components/ui/LoadError";

function Painel() {
  const router = useRouter();
  const params = useSearchParams();
  const { active } = useCompany();
  const dono = active?.role === "owner";
  const { canScreen } = usePermissions();
  const equipe = useEmployees();
  const escolhido = dono ? (params.get("pessoa") ?? equipe.data?.find((e) => e.active)?.id ?? null) : null;
  const painel = useMyPanel(escolhido, !dono || !!escolhido);
  const empId = painel.data?.employee?.id ?? null;
  const tarefas = useStaffTasks(empId);
  const anotar = useAddTask();
  const marcar = useToggleTask();
  const apagar = useDeleteTask();
  const [nova, setNova] = useState("");

  if (painel.isLoading || (dono && equipe.isLoading)) return <PageSkeleton variant="dashboard" />;
  if (painel.isError) return <LoadError message={errorText(painel.error)} onRetry={() => void painel.refetch()} />;

  const d = painel.data;
  const me = d?.employee;
  if (!d || !me) {
    return (
      <EmptyState
        illustration="people"
        title={dono ? "Este painel é da equipe" : "Seu painel ainda não está pronto"}
        description={
          dono
            ? "Cada funcionário vê aqui as vendas do dia, a meta, a comissão e os pagamentos dele. Cadastre alguém em Equipe para ver como fica."
            : "Peça ao dono para ligar a sua ficha da equipe ao seu login. Aí suas vendas, a meta e os pagamentos aparecem aqui."
        }
        action={dono ? <Button href="/equipe">Abrir Equipe</Button> : undefined}
      />
    );
  }

  const pct = goalPercent(d.monthCents, me.goalCents);
  const nome = me.name.split(" ")[0] ?? me.name;
  const base = typeof window === "undefined" ? "" : window.location.origin;
  const lista = tarefas.data ?? [];

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader
          tag={<SectionTag>Meu painel</SectionTag>}
          first={`${saudacao()}, ${nome}.`}
          second={panelLine(pct, nome)}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {dono && (
                <label className="flex items-center gap-2 text-[14px] text-ink-soft">
                  Ver como
                  <Select value={escolhido ?? ""} onChange={(e) => router.replace(`/meu-painel?pessoa=${e.target.value}`)} className="h-10 w-auto">
                    {(equipe.data ?? []).filter((e) => e.active).map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
              {canScreen("sales", "create") && (
                <Button variant="primary" href="/vendas?nova=1" icon={<Plus className="h-4 w-4" strokeWidth={2} />}>
                  Nova venda
                </Button>
              )}
            </div>
          }
        />
      </StaggerItem>

      <StaggerItem className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[14px] text-ink-soft">
            <TrendingUp className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Vendas de hoje
          </p>
          <p className="t-kpi mt-2 text-ink">{brl(d.todayCents)}</p>
          <p className="t-caption text-ink-soft">{d.todayCount === 1 ? "1 venda" : `${d.todayCount} vendas`}</p>
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[14px] text-ink-soft">
            <Target className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Meta do mês
          </p>
          {pct !== null ? (
            <>
              <p className="t-kpi mt-2 text-ink">{Math.min(pct, 999)}%</p>
              <ProgressBar value={Math.min(100, pct)} className="mt-2" />
              <p className="t-caption mt-1.5 text-ink-soft">
                {brl(d.monthCents)} de {brl(me.goalCents)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-[14px] text-ink-soft">Sem meta definida este mês.</p>
          )}
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[14px] text-ink-soft">
            <Wallet className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Comissão do mês
          </p>
          <p className="t-kpi mt-2 text-ink">{brl(d.commissionCents)}</p>
          <p className="t-caption text-ink-soft">{me.commissionPct ? `${me.commissionPct}% sobre ${brl(d.monthCents)} em ${periodLabel(d.period)}` : "Sem comissão"}</p>
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[14px] text-ink-soft">
            <CalendarClock className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Próximo pagamento
          </p>
          {d.upcoming[0] ? (
            <>
              <p className="t-kpi mt-2 text-ink">{brl(d.upcoming[0].totalCents)}</p>
              <p className="t-caption text-ink-soft">Previsto para {formatDate(d.upcoming[0].dueDate)}</p>
            </>
          ) : (
            <p className="mt-2 text-[14px] text-ink-soft">Nada agendado ainda. O dono prepara perto do dia {me.payDay}.</p>
          )}
        </Card>
      </StaggerItem>

      <div className="grid gap-5 lg:grid-cols-2">
        <StaggerItem>
          <Card className="p-5 sm:p-6">
            <CardHeader icon={<CheckCircle2 className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={dono ? `Tarefas de ${nome}` : "Minhas tarefas"} subtitle="Marque conforme for fazendo." />
            <form
              className="mt-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (nova.trim().length < 2) return;
                anotar.mutate({ employeeId: me.id, title: nova }, { onSuccess: () => setNova(""), onError: (er) => toast.error(er.message) });
              }}
            >
              <Input aria-label="Nova tarefa" placeholder="Ex.: conferir o estoque de caixas" maxLength={120} value={nova} onChange={(e) => setNova(e.target.value)} />
              <Button type="submit" variant="secondary" loading={anotar.isPending} icon={<Plus className="h-4 w-4" strokeWidth={2} />}>
                Anotar
              </Button>
            </form>
            {tarefas.isError ? (
              <p role="alert" className="mt-4 text-[14px] text-erro-ink">Não deu para carregar as tarefas agora.</p>
            ) : lista.length === 0 ? (
              <p className="mt-4 text-[14px] text-ink-soft">Tudo limpo por aqui.</p>
            ) : (
              <ul className="mt-3 space-y-1">
                {lista.map((t) => (
                  <li key={t.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => marcar.mutate({ id: t.id, done: !t.done })}
                      aria-pressed={t.done}
                      className="flex min-h-11 flex-1 items-center gap-3 rounded-[10px] px-2 py-2 text-left hover:bg-lav-clara/60"
                    >
                      {t.done ? <CheckCircle2 className="h-5 w-5 text-sucesso-ink" strokeWidth={1.75} aria-hidden /> : <Circle className="h-5 w-5 text-ink-soft" strokeWidth={1.75} aria-hidden />}
                      <span className={cn("text-[15px]", t.done ? "text-ink-soft line-through" : "text-ink")}>{t.title}</span>
                    </button>
                    <Button size="sm" variant="ghost" aria-label={`Apagar tarefa ${t.title}`} icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => apagar.mutate(t.id)} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>
        <StaggerItem>
          <Card className="p-5 sm:p-6">
            <CardHeader icon={<FileText className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={dono ? "Pagamentos e recibos" : "Meus pagamentos e recibos"} />
            {d.upcoming.length + d.receipts.length === 0 ? (
              <p className="mt-4 text-[14px] text-ink-soft">Os recibos aparecem aqui assim que o dono marcar o pagamento.</p>
            ) : (
              <ul className="mt-3 divide-y divide-indigo/10">
                {[...d.upcoming, ...d.receipts].map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] capitalize text-ink">{periodLabel(p.period)}</span>
                      <span className="t-caption block text-ink-soft">{p.paidAt ? `Pago em ${formatDate(p.paidAt)}` : `Previsto para ${formatDate(p.dueDate)}`}</span>
                    </span>
                    <span className="t-data text-[14px] text-ink">{brl(p.totalCents)}</span>
                    {p.publicCode ? (
                      <Button size="sm" variant="secondary" href={receiptPayrollUrl(base, p.publicCode)} external>
                        Recibo
                      </Button>
                    ) : (
                      <Badge tone="info">Agendado</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>
      </div>
    </Stagger>
  );
}

export default function MeuPainelPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="dashboard" />}>
      <Painel />
    </Suspense>
  );
}
