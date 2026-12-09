"use client";

import { useMemo, useState } from "react";
import { LineChart } from "lucide-react";
import { toast } from "sonner";
import { groupFor } from "@evo/core";
import { usePurchasesSummary } from "@evo/data";
import { brl, downloadCSV, int } from "@/lib/format";
import { Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { AreaTrend, HBars } from "@/components/charts/Charts";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { PrintHeader, RangePicker, ReportActions, SummaryCard, presetRange } from "@/components/features/reports/ReportBits";

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const money = (v: number) => brl(Math.round(v));
const label = (period: string, byDay: boolean) => {
  const [y, m, d] = period.split("-");
  return byDay ? `${d}/${m}` : `${m}/${y.slice(2)}`;
};

export default function PurchasesReportPage() {
  const [preset, setPreset] = useState<string>("mes");
  const [range, setRange] = useState(() => presetRange("mes"));
  const group = groupFor(range.from, range.to);
  const { data: s, isLoading, isError, error, refetch } = usePurchasesSummary(range.from, range.to, group);

  const series = useMemo(() => (s?.byPeriod ?? []).map((p) => ({ label: label(p.period, group === "day"), value: p.totalCents })), [s, group]);

  if (isLoading) return <PageSkeleton />;
  if (isError || !s) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const csv = () => {
    downloadCSV(
      `resumo-compras_${range.from}_${range.to}.csv`,
      ["Fornecedor", "Compras", "Total (R$)"],
      [
        ...s.bySupplier.map((f) => [f.name, f.count, reais(f.totalCents)]),
        [],
        ["Período", "Compras", "Total (R$)"],
        ...s.byPeriod.map((p) => [p.period, p.count, reais(p.totalCents)]),
        [],
        ["Total comprado", s.count, reais(s.totalCents)],
        ["Pago", "", reais(s.paidCents)],
        ["A pagar", "", reais(s.openCents)],
      ],
    );
    toast.success("Planilha exportada");
  };

  const empty = s.count === 0;

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag n={5}>Resumo</SectionTag>} first="Resumo de compras." second="Quanto comprou e de quem." actions={<ReportActions onCsv={csv} disabled={empty} />} />
      <PrintHeader title="Resumo de compras" range={range} filters={[]} />

      <Card className="no-print p-4 sm:p-5">
        <RangePicker range={range} onChange={setRange} preset={preset} onPreset={(p) => (setPreset(p), p !== "custom" && setRange(presetRange(p)))} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Comprado" value={s.totalCents} format={money} sub={<span className="t-data">{int(s.count)} compra{s.count === 1 ? "" : "s"}{s.canceledCount ? ` · ${s.canceledCount} cancelada${s.canceledCount === 1 ? "" : "s"}` : ""}</span>} />
        <SummaryCard label="Pago" value={s.paidCents} format={money} />
        <SummaryCard label="A pagar" value={s.openCents} format={money} />
      </div>

      {empty ? (
        <Card>
          <EmptyState illustration="chart" title="Nenhuma compra nesse período" description="Escolha outro período para ver o resumo." />
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="p-5 xl:col-span-2">
            <CardHeader icon={<LineChart className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Compras no período" subtitle={group === "day" ? "Por dia" : "Por mês"} />
            <div className="mt-5">
              <AreaTrend data={series} height={260} />
            </div>
          </Card>
          <Card className="p-5">
            <CardHeader title="Por fornecedor" />
            <div className="mt-5">
              <HBars data={s.bySupplier.map((f) => ({ label: f.name, value: f.totalCents }))} height={Math.max(120, s.bySupplier.length * 56)} formatter={money} />
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
