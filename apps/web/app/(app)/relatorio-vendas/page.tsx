"use client";

import { useMemo, useState } from "react";
import { LineChart } from "lucide-react";
import { toast } from "sonner";
import { PAYMENT_METHOD_LABELS, groupFor } from "@evo/core";
import { useBestCustomers, useSalesSummary } from "@evo/data";
import { brl, dateBR, downloadCSV, fromInputDate, int } from "@/lib/format";
import { Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { HBars, AreaTrend } from "@/components/charts/Charts";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { PrintHeader, RangePicker, ReportActions, SummaryCard, presetRange } from "@/components/features/reports/ReportBits";

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const money = (v: number) => brl(Math.round(v));
const label = (period: string, byDay: boolean) => {
  const [y, m, d] = period.split("-");
  return byDay ? `${d}/${m}` : `${m}/${y.slice(2)}`;
};

export default function SalesReportPage() {
  const [preset, setPreset] = useState<string>("mes");
  const [range, setRange] = useState(() => presetRange("mes"));
  const group = groupFor(range.from, range.to);
  const { data: s, isLoading, isError, error, refetch } = useSalesSummary(range.from, range.to, group);

  const { data: melhores = [] } = useBestCustomers(range.from, range.to, 5);

  const series = useMemo(() => (s?.byPeriod ?? []).map((p) => ({ label: label(p.period, group === "day"), value: p.totalCents })), [s, group]);

  if (isLoading) return <PageSkeleton />;
  if (isError || !s) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const csv = () => {
    downloadCSV(
      `resumo-vendas_${range.from}_${range.to}.csv`,
      ["Período", "Vendas", "Total (R$)"],
      [
        ...s.byPeriod.map((p) => [p.period, p.count, reais(p.totalCents)]),
        [],
        ["Forma de pagamento", "", "Total (R$)"],
        ...s.byMethod.map((m) => [PAYMENT_METHOD_LABELS[m.method] ?? m.method, "", reais(m.amountCents)]),
        [],
        ["Produto", "Quantidade", "Total (R$)"],
        ...s.topProducts.map((p) => [p.name, p.quantity, reais(p.totalCents)]),
        [],
        ["Faturamento", s.count, reais(s.totalCents)],
        ["Entrou (à vista + fiado recebido)", "", reais(s.receivedCents)],
        ["Fiado em aberto", "", reais(s.fiadoOpenCents)],
        ...(s.profitCents != null ? [["Lucro estimado", "", reais(s.profitCents)]] : []),
      ],
    );
    toast.success("Planilha exportada");
  };

  const empty = s.count === 0;

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag n={4}>Resumo</SectionTag>} first="Resumo de vendas." second="Quanto vendeu e quanto entrou." actions={<ReportActions onCsv={csv} disabled={empty} />} />
      <PrintHeader title="Resumo de vendas" range={range} filters={[]} />

      <Card className="no-print p-4 sm:p-5">
        <RangePicker range={range} onChange={setRange} preset={preset} onPreset={(p) => (setPreset(p), p !== "custom" && setRange(presetRange(p)))} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Vendido" value={s.totalCents} format={money} sub={<span className="t-data">{int(s.count)} venda{s.count === 1 ? "" : "s"}{s.canceledCount ? ` · ${s.canceledCount} cancelada${s.canceledCount === 1 ? "" : "s"}` : ""}</span>} />
        <SummaryCard label="Entrou" value={s.receivedCents} format={money} sub="À vista mais fiado recebido no período" />
        <SummaryCard label="Fiado em aberto" value={s.fiadoOpenCents} format={money} sub="Das vendas do período" />
        {s.profitCents != null ? (
          <SummaryCard label="Lucro estimado" value={s.profitCents} format={money} sub={`Ticket médio ${brl(s.averageCents)}`} />
        ) : (
          <SummaryCard label="Ticket médio" value={s.averageCents} format={money} />
        )}
      </div>

      {empty ? (
        <Card>
          <EmptyState illustration="chart" title="Nenhuma venda nesse período" description="Escolha outro período para ver o resumo." />
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="p-5 xl:col-span-2">
            <CardHeader icon={<LineChart className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Vendas no período" subtitle={group === "day" ? "Por dia" : "Por mês"} />
            <div className="mt-5">
              <AreaTrend data={series} height={260} />
            </div>
          </Card>
          <Card className="p-5">
            <CardHeader title="Por forma de pagamento" subtitle={`${dateBR(fromInputDate(range.from))} a ${dateBR(fromInputDate(range.to))}`} />
            <div className="mt-5">
              <HBars data={s.byMethod.map((m) => ({ label: PAYMENT_METHOD_LABELS[m.method] ?? m.method, value: m.amountCents }))} height={Math.max(120, s.byMethod.length * 56)} formatter={money} />
            </div>
          </Card>
          <Card className="p-5 xl:col-span-3">
            <CardHeader title="Mais vendidos" subtitle="Por quantidade" />
            <ol className="mt-4 divide-y divide-[var(--line-light)]">
              {s.topProducts.map((p, i) => (
                <li key={p.productId} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
                  <span className="flex min-w-0 gap-3">
                    <span className="t-data w-5 text-[12px] text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                    <span className="truncate text-ink">{p.name}</span>
                  </span>
                  <span className="t-data shrink-0 text-ink-soft">
                    {int(p.quantity)} un. · <span className="text-ink">{brl(p.totalCents)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}
      {melhores.length > 0 && (
        <Card className="p-5">
          <CardHeader title="Melhores clientes" subtitle="Por valor comprado no período" />
          <ol className="mt-4 divide-y divide-[var(--line-light)]">
            {melhores.map((c, i) => (
              <li key={c.customerId} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
                <span className="flex min-w-0 gap-3">
                  <span className="t-data w-5 text-[12px] text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                  <span className="truncate text-ink">{c.name}</span>
                </span>
                <span className="t-data shrink-0 text-ink-soft">
                  {int(c.salesCount)} compra{c.salesCount === 1 ? "" : "s"} · <span className="text-ink">{brl(c.totalCents)}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
