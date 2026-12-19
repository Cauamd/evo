"use client";

import { FeaturePreview } from "@/components/layout/LockedModuleModal";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import {
  EXPENSE_CATEGORIES, EXPENSE_KIND_LABEL, RECURRENCE_LABEL, formatDate, isoDay, monthBounds, occurrences, periodLabel,
  type Dre, type ExpenseKind, type Recurrence,
} from "@evo/core";
import {
  useCashFlow, useDeleteExpense, useDre, useExpenses, useFeature, usePermissions, useSaveExpense, useSetOpeningBalance, useUnitScope,
  type Expense, type ExpenseValues,
} from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { ReportActions } from "@/components/features/reports/ReportBits";
import { brl, cn, downloadCSV, moneyCompact } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input, Select } from "@/components/ui/Field";
import { Badge, Callout, Card, CardHeader, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { CHART } from "@/components/charts/Charts";
import { LoadError, errorText } from "@/components/ui/LoadError";

type Aba = "dre" | "fluxo" | "despesas";
const pctTxt = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function Delta({ now, before, invert }: { now: number; before: number; invert?: boolean }) {
  if (!before) return <span className="t-caption text-ink-soft">sem mês anterior</span>;
  const d = ((now - before) / Math.abs(before)) * 100;
  const good = invert ? d <= 0 : d >= 0;
  const Icon = d >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("t-data relative inline-flex items-center gap-0.5 text-[12px]", good ? "text-sucesso-ink" : "text-erro-ink")}>
      <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
      {pctTxt(Math.abs(Math.round(d * 10) / 10))} <span className="sr-only">em relação ao mês anterior</span>
    </span>
  );
}

function DRETable({ dre, prev }: { dre: Dre; prev: Dre }) {
  type Row = { label: string; v: number; p: number; strong?: boolean; minus?: boolean; indent?: boolean; invert?: boolean };
  const rows: Row[] = [
    { label: "Receita bruta", v: dre.grossCents, p: prev.grossCents },
    { label: "(−) Descontos", v: -dre.discountsCents, p: -prev.discountsCents, minus: true, invert: true },
    { label: "Receita líquida", v: dre.netCents, p: prev.netCents, strong: true },
    { label: "(−) Custo das mercadorias vendidas", v: -dre.cogsCents, p: -prev.cogsCents, minus: true, invert: true },
    { label: "Lucro bruto", v: dre.grossProfitCents, p: prev.grossProfitCents, strong: true },
    ...dre.expenses.map((e) => ({ label: e.category, v: -e.amountCents, p: -(prev.expenses.find((x) => x.category === e.category)?.amountCents ?? 0), minus: true, indent: true, invert: true })),
    { label: "(−) Despesas", v: -dre.expensesCents, p: -prev.expensesCents, minus: true, invert: true },
    { label: "Lucro líquido", v: dre.netProfitCents, p: prev.netProfitCents, strong: true },
  ];
  return (
    <TableShell minWidth={520}>
      <caption className="sr-only">Demonstração do resultado do mês</caption>
      <thead>
        <tr>
          <Th className="pl-5">Conta</Th>
          <Th align="right">Este mês</Th>
          <Th align="right">Mês anterior</Th>
          <Th align="right" className="pr-5">
            Variação
          </Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
            <tr key={r.label} className={cn(trClass, r.strong && "bg-lav-clara/50")}>
              <th scope="row" className={cn(tdClass, "pl-5 text-left font-normal", r.strong ? "font-semibold text-ink" : "text-ink-soft", r.indent && "pl-9 text-[13px]")}>
                {r.label}
              </th>
              <td className={cn(tdClass, "t-data text-right", r.strong && "font-semibold", r.v < 0 && !r.minus && "text-erro-ink")}>{brl(r.v || 0)}</td>
              <td className={cn(tdClass, "t-data text-right text-ink-soft")}>{brl(r.p || 0)}</td>
              <td className={cn(tdClass, "pr-5 text-right")}>
                <Delta now={r.minus ? Math.abs(r.v) : r.v} before={r.minus ? Math.abs(r.p) : r.p} invert={r.invert} />
              </td>
            </tr>
          ))}
      </tbody>
      <tfoot>
          <tr className="border-t-2 border-indigo/20">
            <td className="px-5 py-3 text-[14px] text-ink-soft">Margem</td>
            <td className="t-data px-4 py-3 text-right text-[14px]">
              bruta {pctTxt(dre.grossMargin)} · líquida <span className={dre.netMargin >= 0 ? "text-sucesso-ink" : "text-erro-ink"}>{pctTxt(dre.netMargin)}</span>
            </td>
            <td className="t-data px-4 py-3 text-right text-[13px] text-ink-soft">líquida {pctTxt(prev.netMargin)}</td>
            <td />
          </tr>
      </tfoot>
    </TableShell>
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
  const [err, setErr] = useState<string | null>(null);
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

function Fluxo({ from, to, mes }: { from: string; to: string; mes: string }) {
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
  const fim = f.days.at(-1)?.balanceCents ?? 0;
  const dias = f.days.filter((d) => d.inCents || d.outCents);
  return (
    <div className="space-y-5">
      {f.firstNegative ? (
        <Callout tone="erro" title={`Atenção: dia ${Number(f.firstNegative.date.slice(8))} o caixa fica negativo.`}>
          Pelo que está previsto, o saldo chega a {brl(f.firstNegative.balanceCents)}. Dá para cobrar quem está devendo, adiar uma compra ou negociar um vencimento.
        </Callout>
      ) : (
        <Callout tone="sucesso" title="O caixa fica no azul o mês todo.">
          A previsão termina {periodLabel(mes)} com {brl(fim)}.
        </Callout>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-[14px] text-ink-soft">Saldo inicial</p>
          <div className="mt-2 flex items-center gap-2">
            <CentsInput aria-label="Saldo inicial" value={abertura ?? f.openingCents} onChange={setAbertura} />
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
        <CardHeader title="Saldo dia a dia" subtitle="Linha cheia: o que já aconteceu. Tracejada: a previsão (a receber, contas a pagar, despesas e equipe)." />
        <div className="mt-4 h-[300px]" role="img" aria-label={`Saldo dia a dia. Termina em ${brl(fim)}.`}>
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
        {dias.length === 0 ? (
          <EmptyState illustration="chart" title="Sem movimento" description="Nada entrou nem saiu neste mês." className="py-8" />
        ) : (
          <div className="max-h-[420px] overflow-y-auto">
            <TableShell minWidth={620}>
              <thead className="sticky top-0 bg-white">
                <tr>
                  <Th className="pl-5">Dia</Th>
                  <Th>O quê</Th>
                  <Th align="right">Entradas</Th>
                  <Th align="right">Saídas</Th>
                  <Th align="right" className="pr-5">
                    Saldo
                  </Th>
                </tr>
              </thead>
              <tbody>
                {dias.map((d) => (
                  <tr key={d.date} className={trClass}>
                    <td className={cn(tdClass, "whitespace-nowrap pl-5")}>
                      <span className="t-data text-[13px]">{formatDate(d.date)}</span> {d.projected && <Badge tone="info">previsto</Badge>}
                    </td>
                    <td className={cn(tdClass, "text-[13px] text-ink-soft")}>
                      <span className="block max-w-[280px] truncate" title={d.events.map((e) => `${e.label}: ${brl(e.amountCents)}`).join("\n")}>
                        {d.events.map((e) => e.label).join(", ")}
                      </span>
                    </td>
                    <td className={cn(tdClass, "t-data text-right text-sucesso-ink")}>{d.inCents ? brl(d.inCents) : "—"}</td>
                    <td className={cn(tdClass, "t-data text-right text-erro-ink")}>{d.outCents ? brl(d.outCents) : "—"}</td>
                    <td className={cn(tdClass, "t-data pr-5 text-right font-medium", d.balanceCents < 0 && "text-erro-ink")}>{brl(d.balanceCents)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </div>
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
  const [excluir, setExcluir] = useState<Expense | null>(null);
  const [editando, setEditando] = useState<Expense | null | "nova">(null);
  if (lista.isLoading) return <PageSkeleton />;
  if (lista.isError) return <LoadError message={errorText(lista.error)} onRetry={() => void lista.refetch()} />;
  const itens = lista.data ?? [];
  const nomeUnidade = (id: string | null) => (id ? (escopo.units.find((u) => u.id === id)?.name ?? "—") : "Empresa toda");
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        title="Despesas fixas e variáveis"
        subtitle={`No mês: ${brl(itens.reduce((a, e) => a + (e.active ? occurrences(e, from, to).length : 0) * e.amountCents, 0))}`}
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setEditando("nova")}>
            Nova despesa
          </Button>
        }
      />
      {itens.length === 0 ? (
        <EmptyState illustration="receipt" title="Nenhuma despesa cadastrada" description="Aluguel, energia, internet, contador… Cadastre uma vez e marque se repete. O DRE e o fluxo usam isso." className="py-8" />
      ) : (
        <ul className="mt-4 divide-y divide-[var(--line-light)]">
          {itens.map((e) => (
            <li key={e.id} className={cn("flex flex-wrap items-center gap-3 py-3", !e.active && "opacity-60")}>
              <span className="min-w-0 flex-1 basis-[200px]">
                <span className="flex flex-wrap items-center gap-2 text-[15px] text-ink">
                  {e.description}
                  {!e.active && <Badge tone="neutral">Parada</Badge>}
                  {e.recurrence === "none" && <Badge tone={e.paid ? "sucesso" : "aviso"}>{e.paid ? "Paga" : "A pagar"}</Badge>}
                </span>
                <span className="t-caption block text-ink-soft">
                  {e.category} · {EXPENSE_KIND_LABEL[e.kind]} · {e.recurrence === "monthly" ? `todo dia ${Number(e.startsOn.slice(8))}` : e.recurrence === "weekly" ? "toda semana" : formatDate(e.startsOn)}
                  {e.endsOn && ` até ${formatDate(e.endsOn)}`}
                  {escopo.multi && ` · ${nomeUnidade(e.unitId)}`}
                </span>
              </span>
              <span className="t-data text-[15px] text-ink">{brl(e.amountCents)}</span>
              <Button size="sm" variant="ghost" onClick={() => salvar.mutate({ id: e.id, values: { ...e, active: !e.active } }, { onError: (er) => toast.error(errorText(er)) })}>
                {e.active ? "Parar" : "Retomar"}
              </Button>
              <Button size="sm" variant="ghost" aria-label={`Editar ${e.description}`} icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setEditando(e)} />
              <Button size="sm" variant="ghost" aria-label={`Excluir ${e.description}`} icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setExcluir(e)} />
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!excluir}
        onClose={() => setExcluir(null)}
        onConfirm={() => excluir && apagar.mutate(excluir.id, { onSuccess: () => toast("Despesa excluída"), onError: (er) => toast.error(errorText(er)) })}
        title={`Excluir ${excluir?.description ?? ""}?`}
        description="Sai do DRE e do fluxo de caixa, inclusive dos meses anteriores."
      />
      {editando && <ExpenseModal expense={editando === "nova" ? null : editando} units={escopo.units} onClose={() => setEditando(null)} />}
    </Card>
  );
}

function DreAba({ dre, prev, mes }: { dre: Dre; prev: Dre; mes: string }) {
  const nome = periodLabel(mes).replace(/^./, (c) => c.toUpperCase());
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Receita líquida", v: dre.netCents, p: prev.netCents, invert: false },
          { label: "Lucro líquido", v: dre.netProfitCents, p: prev.netProfitCents, invert: false },
          { label: "Despesas", v: dre.expensesCents, p: prev.expensesCents, invert: true },
        ].map((k) => (
          <Card key={k.label} className="p-5">
            <p className="text-[14px] text-ink-soft">{k.label}</p>
            <p className={cn("t-kpi mt-1", k.label === "Lucro líquido" && k.v < 0 && "text-erro-ink")}>{brl(k.v)}</p>
            <Delta now={k.v} before={k.p} invert={k.invert} />
          </Card>
        ))}
      </div>
      <Callout tone={dre.netProfitCents >= 0 ? "sucesso" : "aviso"} title={dre.netProfitCents >= 0 ? `${nome} fechou no azul.` : `${nome} ficou no vermelho.`}>
        {dre.netProfitCents >= 0
          ? `Sobraram ${brl(dre.netProfitCents)} depois de pagar mercadorias e despesas (${pctTxt(dre.netMargin)} do que entrou).`
          : `As despesas passaram ${brl(-dre.netProfitCents)} do lucro das vendas. Vale olhar as maiores despesas abaixo.`}
      </Callout>
      <Card className="overflow-hidden">
        <DRETable dre={dre} prev={prev} />
      </Card>
      <p className="t-caption text-ink-soft">O custo das mercadorias usa o custo gravado em cada venda (não muda se o preço de compra mudar depois). Contas a pagar do mês e pagamentos da equipe já feitos entram como despesa.</p>
    </>
  );
}

const csvMoney = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
const shiftMonth = (mes: string, by: number) => {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

function FinanceInner() {
  const [param] = useQueryParam("aba");
  const [aba, setAba] = useState<Aba>(param === "fluxo" || param === "despesas" ? param : "dre");
  const hoje = isoDay().slice(0, 7);
  const [mes, setMes] = useState(hoje);
  const { from, to } = monthBounds(mes);
  const antes = monthBounds(shiftMonth(mes, -1));
  const escopo = useUnitScope();
  const dre = useDre(from, to, escopo.unitId);
  const prev = useDre(antes.from, antes.to, escopo.unitId);
  const fluxo = useCashFlow(from, to);
  const despesas = useExpenses();

  const exportCsv = () => {
    if (aba === "fluxo") {
      if (!fluxo.data) return;
      downloadCSV(`fluxo-de-caixa_${mes}.csv`, ["Data", "Entradas", "Saídas", "Saldo", "Tipo"], fluxo.data.days.map((d) => [formatDate(d.date), csvMoney(d.inCents), csvMoney(d.outCents), csvMoney(d.balanceCents), d.projected ? "Projetado" : "Realizado"]));
    } else if (aba === "despesas") {
      downloadCSV("despesas.csv", ["Despesa", "Categoria", "Tipo", "Repete", "Desde", "Valor"], (despesas.data ?? []).map((e) => [e.description, e.category, EXPENSE_KIND_LABEL[e.kind], RECURRENCE_LABEL[e.recurrence], formatDate(e.startsOn), csvMoney(e.amountCents)]));
    } else {
      if (!dre.data || !prev.data) return;
      const d = dre.data;
      const p = prev.data;
      const lines: [string, number, number][] = [
        ["Receita bruta", d.grossCents, p.grossCents],
        ["Descontos", -d.discountsCents, -p.discountsCents],
        ["Receita líquida", d.netCents, p.netCents],
        ["Custo das mercadorias", -d.cogsCents, -p.cogsCents],
        ["Lucro bruto", d.grossProfitCents, p.grossProfitCents],
        ...d.expenses.map((e): [string, number, number] => [e.category, -e.amountCents, -(p.expenses.find((x) => x.category === e.category)?.amountCents ?? 0)]),
        ["Despesas", -d.expensesCents, -p.expensesCents],
        ["Lucro líquido", d.netProfitCents, p.netProfitCents],
      ];
      downloadCSV(`dre_${mes}.csv`, ["Conta", "Este mês", "Mês anterior"], lines.map(([l, a, b]) => [l, csvMoney(a), csvMoney(b)]));
    }
    toast.success("Planilha exportada", { description: "Abre direto no Excel." });
  };

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Financeiro</SectionTag>} first="DRE e fluxo de caixa." second="O mês fechou no azul? E o que vem por aí?" actions={<ReportActions onCsv={exportCsv} />} />
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          id="fin"
          value={aba}
          onChange={setAba}
          items={[
            { value: "dre", label: "DRE" },
            { value: "fluxo", label: "Fluxo de caixa" },
            { value: "despesas", label: `Despesas${despesas.data ? ` (${despesas.data.length})` : ""}` },
          ]}
        />
        <label className="ml-auto flex items-center gap-2 text-[14px] text-ink-soft">
          Mês
          <Select aria-label="Mês do relatório" value={mes} onChange={(e) => setMes(e.target.value)} className="h-10 w-auto">
            {Array.from({ length: 13 }, (_, i) => shiftMonth(hoje, 1 - i)).map((m) => (
              <option key={m} value={m}>
                {periodLabel(m)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {aba === "dre" &&
        (dre.isError || prev.isError ? (
          <LoadError message={errorText(dre.error ?? prev.error)} onRetry={() => void Promise.all([dre.refetch(), prev.refetch()])} />
        ) : dre.data && prev.data ? (
          <DreAba dre={dre.data} prev={prev.data} mes={mes} />
        ) : (
          <PageSkeleton variant="dashboard" />
        ))}
      {aba === "fluxo" && <Fluxo key={mes} from={from} to={to} mes={mes} />}
      {aba === "despesas" && <Despesas from={from} to={to} />}
    </div>
  );
}

export default function FinancePage() {
  const allowed = useFeature("dre-fluxo");
  const { isOwner } = usePermissions();
  if (!isOwner) return <EmptyState title="Só o dono vê o financeiro" description="O DRE e o fluxo de caixa mostram lucro e saldo da empresa." />;
  if (!allowed) return <FeaturePreview feature="dre-fluxo" />;
  return (
    <Suspense fallback={<PageSkeleton variant="dashboard" />}>
      <FinanceInner />
    </Suspense>
  );
}
