"use client";

import { useSubmitError } from "@/lib/useSubmitError";
import { useState } from "react";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import {
  EXPENSE_CATEGORIES, EXPENSE_KIND_LABEL, RECURRENCE_LABEL, formatDate, isoDay, monthBounds, occurrences, periodLabel,
  type Dre, type ExpenseKind, type Recurrence,
} from "@evo/core";
import {
  useCashFlow, useDeleteExpense, useDre, useExpenses, useFeature, usePermissions, useSaveExpense, useSetOpeningBalance, useUnitScope,
  type Expense, type ExpenseValues,
} from "@evo/data";
import { brl, cn, moneyCompact } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input, Select } from "@/components/ui/Field";
import { Badge, Callout, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { CHART } from "@/components/charts/Charts";
import { LoadError, errorText } from "@/components/ui/LoadError";

type Aba = "dre" | "fluxo" | "despesas";
const pctTxt = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function Linha({ rotulo, valor, forte, negativo, nota }: { rotulo: string; valor: number; forte?: boolean; negativo?: boolean; nota?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-2.5", forte && "border-t border-indigo/10 pt-3")}>
      <span className={cn("text-[15px]", forte ? "font-medium text-ink" : "text-ink-soft")}>
        {rotulo}
        {nota && <span className="t-caption ml-2 text-ink-soft">{nota}</span>}
      </span>
      <span className={cn("t-data text-[15px]", forte ? "font-medium" : "", negativo ? "text-erro-ink" : "text-ink")}>
        {negativo && valor > 0 ? "− " : ""}
        {brl(Math.abs(valor))}
      </span>
    </div>
  );
}

function DreCard({ dre, titulo }: { dre: Dre; titulo: string }) {
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader title={titulo} subtitle={`${dre.salesCount} ${dre.salesCount === 1 ? "venda" : "vendas"} no período`} />
      <div className="mt-3">
        <Linha rotulo="Receita bruta" valor={dre.grossCents} nota="pelo preço de tabela" />
        <Linha rotulo="Descontos" valor={dre.discountsCents} negativo />
        <Linha rotulo="Receita líquida" valor={dre.netCents} forte />
        <Linha rotulo="Custo das mercadorias vendidas" valor={dre.cogsCents} negativo />
        <Linha rotulo="Lucro bruto" valor={dre.grossProfitCents} forte nota={pctTxt(dre.grossMargin)} />
        {dre.expenses.map((e) => (
          <Linha key={e.category} rotulo={e.category} valor={e.amountCents} negativo />
        ))}
        <div className={cn("mt-2 flex items-baseline justify-between rounded-[12px] px-3 py-3", dre.netProfitCents >= 0 ? "bg-sucesso/10" : "bg-erro/10")}>
          <span className="t-h6 text-ink">Lucro líquido</span>
          <span className={cn("t-kpi", dre.netProfitCents >= 0 ? "text-sucesso-ink" : "text-erro-ink")}>
            {brl(dre.netProfitCents)} <span className="text-[14px]">({pctTxt(dre.netMargin)})</span>
          </span>
        </div>
      </div>
    </Card>
  );
}

function ExpenseModal({ expense, units, onClose }: { expense: Expense | null; units: { id: string; name: string }[]; onClose: () => void }) {
  const save = useSaveExpense();
  const [v, setV] = useState<ExpenseValues>({
    description: expense?.description ?? "",
    category: expense?.category ?? "Ocupação",
    kind: expense?.kind ?? "fixed",
    recurrence: expense?.recurrence ?? "monthly",
    amountCents: expense?.amountCents ?? 0,
    startsOn: expense?.startsOn ?? isoDay(),
    endsOn: expense?.endsOn ?? null,
    unitId: expense?.unitId ?? null,
    paid: expense?.paid ?? false,
    active: expense?.active ?? true,
  });
  const [err, setErr] = useSubmitError<string | null>(v, null);
  const set = <K extends keyof ExpenseValues>(k: K, val: ExpenseValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const gravar = async () => {
    if (v.description.trim().length < 2) return setErr("Descreva a despesa.");
    if (v.amountCents <= 0) return setErr("Informe o valor.");
    if (v.endsOn && v.endsOn < v.startsOn) return setErr("O fim precisa ser depois do início.");
    try {
      await save.mutateAsync({ id: expense?.id, values: v });
      toast.success("Despesa salva");
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={expense ? "Editar despesa" : "Nova despesa"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={save.isPending} onClick={() => void gravar()}>Salvar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Descrição" htmlFor="dp-desc" className="sm:col-span-2"><Input id="dp-desc" maxLength={120} value={v.description} onChange={(e) => set("description", e.target.value)} placeholder="Ex.: Aluguel da loja" /></Field>
        <Field label="Categoria" htmlFor="dp-cat">
          <Select id="dp-cat" value={v.category} onChange={(e) => set("category", e.target.value)}>
            {[...new Set([...EXPENSE_CATEGORIES, v.category])].map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Valor" htmlFor="dp-valor"><CentsInput id="dp-valor" value={v.amountCents} onChange={(c) => set("amountCents", c)} /></Field>
        <Field label="Tipo" htmlFor="dp-tipo">
          <Select id="dp-tipo" value={v.kind} onChange={(e) => set("kind", e.target.value as ExpenseKind)}>
            {(Object.keys(EXPENSE_KIND_LABEL) as ExpenseKind[]).map((k) => <option key={k} value={k}>{EXPENSE_KIND_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="Repete" htmlFor="dp-rep">
          <Select id="dp-rep" value={v.recurrence} onChange={(e) => set("recurrence", e.target.value as Recurrence)}>
            {(Object.keys(RECURRENCE_LABEL) as Recurrence[]).map((k) => <option key={k} value={k}>{RECURRENCE_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label={v.recurrence === "none" ? "Data" : "Primeira vez"} htmlFor="dp-ini"><Input id="dp-ini" type="date" value={v.startsOn} onChange={(e) => e.target.value && set("startsOn", e.target.value)} /></Field>
        {v.recurrence !== "none" ? (
          <Field label="Até" htmlFor="dp-fim" optional hint="Vazio: sem data para acabar"><Input id="dp-fim" type="date" value={v.endsOn ?? ""} onChange={(e) => set("endsOn", e.target.value || null)} /></Field>
        ) : (
          <Field label="Situação" htmlFor="dp-pago">
            <Select id="dp-pago" value={v.paid ? "1" : "0"} onChange={(e) => set("paid", e.target.value === "1")}>
              <option value="0">A pagar</option>
              <option value="1">Paga</option>
            </Select>
          </Field>
        )}
        {units.length > 1 && (
          <Field label="Unidade" htmlFor="dp-un">
            <Select id="dp-un" value={v.unitId ?? ""} onChange={(e) => set("unitId", e.target.value || null)}>
              <option value="">Empresa toda</option>
              {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          </Field>
        )}
      </div>
      {err && <p role="alert" className="mt-3 text-[14px] text-erro-ink">{err}</p>}
    </Modal>
  );
}

function Fluxo({ from, to }: { from: string; to: string }) {
  const fluxo = useCashFlow(from, to);
  const saldo = useSetOpeningBalance();
  const [abertura, setAbertura] = useState<number | null>(null);
  if (fluxo.isLoading) return <PageSkeleton variant="dashboard" />;
  if (fluxo.isError) return <LoadError message={errorText(fluxo.error)} onRetry={() => void fluxo.refetch()} />;
  const f = fluxo.data!;
  const data = f.days.map((d, i) => {
    const prox = f.days[i + 1];
    return {
      label: d.date.slice(8, 10),
      real: !d.projected || (prox?.projected && !d.projected) ? d.balanceCents / 100 : null,
      proj: d.projected || prox?.projected ? d.balanceCents / 100 : null,
    };
  });
  const entradas = f.days.reduce((s, d) => s + d.inCents, 0);
  const saidas = f.days.reduce((s, d) => s + d.outCents, 0);
  const movimentos = f.days.flatMap((d) => d.events.map((e) => ({ ...e, saldo: d.balanceCents }))).reverse();
  return (
    <div className="space-y-5">
      {f.firstNegative && (
        <Callout tone="erro" title={f.firstNegative.kind === "started" ? `Atenção: o caixa ficou negativo no dia ${formatDate(f.firstNegative.date)}` : `Atenção: no dia ${formatDate(f.firstNegative.date)} o caixa fica negativo`}>
          {f.firstNegative.kind === "started"
            ? `Nesse dia o saldo foi a ${brl(f.firstNegative.balanceCents)}${f.firstNegative.todayBalanceCents != null ? (f.firstNegative.todayBalanceCents < 0 ? ` e hoje está em ${brl(f.firstNegative.todayBalanceCents)}` : ", mas hoje já voltou ao positivo") : ""}. Antecipe recebimentos ou reveja os pagamentos dessa semana.`
            : `Pela previsão, o saldo chega a ${brl(f.firstNegative.balanceCents)}. Antecipe recebimentos ou reveja os pagamentos dessa semana.`}
        </Callout>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-[14px] text-ink-soft">Saldo inicial</p>
          <div className="mt-2 flex items-center gap-2">
            <CentsInput aria-label="Saldo inicial" showZero value={abertura ?? f.openingCents} onChange={setAbertura} />
            {abertura !== null && abertura !== f.openingCents && (
              <Button size="sm" variant="primary" loading={saldo.isPending} onClick={() => saldo.mutate(abertura, { onSuccess: () => setAbertura(null), onError: (e) => toast.error(e.message) })}>
                Salvar
              </Button>
            )}
          </div>
          <p className="t-caption mt-1.5 text-ink-soft">Quanto havia no caixa e no banco no começo do período.</p>
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[14px] text-ink-soft"><ArrowUpRight className="h-4 w-4 text-sucesso-ink" strokeWidth={1.75} aria-hidden /> Entradas</p>
          <p className="t-kpi mt-2 text-ink">{brl(entradas)}</p>
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[14px] text-ink-soft"><ArrowDownRight className="h-4 w-4 text-erro-ink" strokeWidth={1.75} aria-hidden /> Saídas</p>
          <p className="t-kpi mt-2 text-ink">{brl(saidas)}</p>
        </Card>
      </div>
      <Card className="p-5 sm:p-6">
        <CardHeader title="Saldo dia a dia" subtitle="Linha cheia: o que já aconteceu. Tracejada: a previsão, de hoje em diante." />
        <div className="mt-4 h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="flow-real" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART.line} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={CHART.line} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: CHART.axis, fontSize: 11, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
              <YAxis tickFormatter={(v: number) => moneyCompact(v)} tick={{ fill: CHART.axis, fontSize: 11, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} width={72} />
              <ReferenceLine y={0} stroke="#d93a4c" strokeDasharray="4 4" />
              <Tooltip
                formatter={(v, n) => [brl(Math.round(Number(v) * 100)), n === "real" ? "Realizado" : "Previsto"]}
                labelFormatter={(l) => `Dia ${String(l)}`}
                contentStyle={{ background: "#0A0B1E", border: 0, borderRadius: 10, color: "#EAEDFE", fontSize: 13 }}
              />
              <Area type="monotone" dataKey="real" name="real" stroke={CHART.line} strokeWidth={2} fill="url(#flow-real)" connectNulls={false} isAnimationActive={false} />
              <Area type="monotone" dataKey="proj" name="proj" stroke={CHART.line} strokeDasharray="5 4" strokeWidth={2} fill="transparent" connectNulls={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <div className="p-5"><CardHeader title="Movimentos" subtitle="Do mais recente para o mais antigo." /></div>
        {movimentos.length === 0 ? (
          <EmptyState title="Nada entrou nem saiu neste período" className="py-8" />
        ) : (
          <TableShell minWidth={520}>
            <thead><tr><Th className="pl-5">Dia</Th><Th>O quê</Th><Th align="right">Valor</Th><Th className="pr-5">{""}</Th></tr></thead>
            <tbody>
              {movimentos.slice(0, 200).map((m, i) => (
                <tr key={`${m.date}-${m.label}-${i}`} className={trClass}>
                  <td className={cn(tdClass, "pl-5")}>{formatDate(m.date)}</td>
                  <td className={tdClass}>{m.label}</td>
                  <td className={cn(tdClass, "t-data text-right", m.amountCents < 0 ? "text-erro-ink" : "text-sucesso-ink")}>{brl(m.amountCents)}</td>
                  <td className={cn(tdClass, "pr-5")}>{m.projected ? <Badge tone="aviso">Previsto</Badge> : <Badge tone="sucesso">Feito</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>
    </div>
  );
}

function Despesas({ from, to }: { from: string; to: string }) {
  const lista = useExpenses();
  const apagar = useDeleteExpense();
  const salvar = useSaveExpense();
  const escopo = useUnitScope();
  const [editando, setEditando] = useState<Expense | null | "nova">(null);
  if (lista.isLoading) return <PageSkeleton />;
  if (lista.isError) return <LoadError message={errorText(lista.error)} onRetry={() => void lista.refetch()} />;
  const itens = lista.data ?? [];
  const nomeUnidade = (id: string | null) => (id ? (escopo.units.find((u) => u.id === id)?.name ?? "—") : "Empresa toda");
  return (
    <div className="space-y-4">
      <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setEditando("nova")}>Nova despesa</Button>
      {itens.length === 0 ? (
        <EmptyState title="Nenhuma despesa cadastrada" description="Cadastre aluguel, internet, contador e o que mais se repete. Elas entram no DRE e na previsão do caixa." />
      ) : (
        <Card className="overflow-hidden">
          <TableShell minWidth={720}>
            <thead><tr><Th className="pl-5">Despesa</Th><Th>Categoria</Th><Th>Repete</Th>{escopo.multi && <Th>Unidade</Th>}<Th align="right">Valor</Th><Th align="right">No período</Th><Th className="pr-5">{""}</Th></tr></thead>
            <tbody>
              {itens.map((e) => {
                const vezes = e.active ? occurrences(e, from, to).length : 0;
                return (
                  <tr key={e.id} className={cn(trClass, !e.active && "opacity-60")}>
                    <td className={cn(tdClass, "pl-5 text-ink")}>
                      {e.description}
                      {!e.active && <Badge tone="neutral">Parada</Badge>}
                      {e.recurrence === "none" && <Badge tone={e.paid ? "sucesso" : "aviso"}>{e.paid ? "Paga" : "A pagar"}</Badge>}
                    </td>
                    <td className={tdClass}>{e.category} · {EXPENSE_KIND_LABEL[e.kind]}</td>
                    <td className={tdClass}>{RECURRENCE_LABEL[e.recurrence]}{e.endsOn ? ` até ${formatDate(e.endsOn)}` : ""}</td>
                    {escopo.multi && <td className={tdClass}>{nomeUnidade(e.unitId)}</td>}
                    <td className={cn(tdClass, "t-data text-right")}>{brl(e.amountCents)}</td>
                    <td className={cn(tdClass, "t-data text-right")}>{vezes ? brl(vezes * e.amountCents) : "—"}</td>
                    <td className={cn(tdClass, "pr-5 text-right")}>
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Editar ${e.description}`} icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setEditando(e)} />
                        <Button size="sm" variant="secondary" onClick={() => salvar.mutate({ id: e.id, values: { ...e, active: !e.active } }, { onError: (er) => toast.error(er.message) })}>
                          {e.active ? "Parar" : "Retomar"}
                        </Button>
                        <Button size="sm" variant="ghost" aria-label={`Apagar ${e.description}`} icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />}
                          onClick={() => window.confirm(`Apagar a despesa "${e.description}"? Ela some do DRE e da previsão.`) && apagar.mutate(e.id, { onError: (er) => toast.error(er.message) })} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        </Card>
      )}
      {editando && <ExpenseModal expense={editando === "nova" ? null : editando} units={escopo.units} onClose={() => setEditando(null)} />}
    </div>
  );
}

function DreAba({ from, to, mes }: { from: string; to: string; mes: string }) {
  const escopo = useUnitScope();
  const dre = useDre(from, to, escopo.unitId);
  if (dre.isLoading || escopo.loading) return <PageSkeleton variant="dashboard" />;
  if (dre.isError) return <LoadError message={errorText(dre.error)} onRetry={() => void dre.refetch()} />;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <DreCard dre={dre.data!} titulo={`DRE · ${periodLabel(mes)}${escopo.unit ? ` · ${escopo.unit.name}` : ""}`} />
      <Card className="p-5 sm:p-6">
        <CardHeader icon={<AlertTriangle className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Como ler" />
        <ul className="mt-3 space-y-2 text-[14px] text-ink-soft">
          <li><b className="text-ink">Receita líquida</b> é o que você vendeu de fato, já com os descontos.</li>
          <li><b className="text-ink">Lucro bruto</b> é a receita menos o custo do que foi vendido.</li>
          <li><b className="text-ink">Despesas</b> vêm do que você cadastrou aqui, das contas a pagar do mês e dos pagamentos da equipe.</li>
          <li>Com uma unidade escolhida no topo, entram só as vendas, despesas e equipe dela.</li>
        </ul>
      </Card>
    </div>
  );
}

export default function FinancePage() {
  const allowed = useFeature("dre-fluxo");
  const { isOwner } = usePermissions();
  const [aba, setAba] = useState<Aba>("dre");
  const [mes, setMes] = useState(isoDay().slice(0, 7));
  const { from, to } = monthBounds(mes);

  if (!isOwner) return <EmptyState title="Só o dono vê o financeiro" description="O DRE e o fluxo de caixa mostram lucro e saldo da empresa." />;
  if (!allowed)
    return (
      <div className="space-y-5">
        <PageHeader tag={<SectionTag>Financeiro</SectionTag>} first="DRE e fluxo de caixa." second="Veja se o mês fechou no azul." />
        <Callout tone="info" title="Faz parte do plano Deluxe" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
          Lucro do mês, despesas por categoria e a previsão do caixa dia a dia, com aviso quando o saldo vai ficar negativo.
        </Callout>
      </div>
    );

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Financeiro</SectionTag>}
        first="DRE e fluxo de caixa."
        second="Veja se o mês fechou no azul."
        actions={<Input aria-label="Mês" type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-auto" />}
      />
      <Tabs id="fin-abas" value={aba} onChange={setAba} items={[{ value: "dre", label: "DRE" }, { value: "fluxo", label: "Fluxo de caixa" }, { value: "despesas", label: "Despesas" }]} />
      {aba === "dre" && <DreAba from={from} to={to} mes={mes} />}
      {aba === "fluxo" && <Fluxo from={from} to={to} />}
      {aba === "despesas" && <Despesas from={from} to={to} />}
    </div>
  );
}
