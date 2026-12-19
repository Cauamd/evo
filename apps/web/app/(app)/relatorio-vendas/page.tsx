"use client";

import { useMemo, useState } from "react";
import { LineChart, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { PAYMENT_METHOD_LABELS, formatQuantity, groupFor, periodKeys } from "@evo/core";
import { useBestCustomers, useCustomers, useProducts, useSalesBreakdown, useSalesSummary, useVocab } from "@evo/data";
import { brl, cn, dateBR, downloadCSV, int, money } from "@/lib/format";
import { webVocab } from "@/lib/business";
import { useCanSeeCost } from "@/lib/access";
import { profitPercent } from "@/lib/profit";
import { Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Stagger, StaggerItem, Tabs } from "@/components/ui/primitives";
import { Field, Select } from "@/components/ui/Field";
import { SortHeader, TableShell, tdClass, trClass, useSort } from "@/components/ui/Table";
import { ProfitCell, ProfitLine, profitPct } from "@/components/ui/Profit";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { AreaTrend, HBars } from "@/components/charts/Charts";
import { PrintHeader, RangePicker, ReportActions, SummaryCard, periodLabel, presetRange, type Range } from "@/components/features/reports/ReportBits";

/** O detalhe mostra até este número de itens; os totais sempre vêm do período inteiro. */
const MAX_ROWS = 2000;
const csvMoney = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
const cents = (v: number) => brl(Math.round(v));

export default function SalesReportPage() {
  const [preset, setPreset] = useState<string>("ano");
  const [range, setRange] = useState<Range>(presetRange("ano"));
  const [customerId, setCustomerId] = useState("");
  const [productId, setProductId] = useState("");
  const [metric, setMetric] = useState<"faturamento" | "lucro">("faturamento");
  const seeCost = useCanSeeCost();
  const vocab = webVocab(useVocab());
  const group = groupFor(range.from, range.to);
  const filtered = !!(customerId || productId);

  const { data: customers = [] } = useCustomers();
  const { data: products = [] } = useProducts();
  const { data: b, isLoading, isError, error, refetch } = useSalesBreakdown({ from: range.from, to: range.to, group, customerId, productId, rows: MAX_ROWS });
  const { data: resumo } = useSalesSummary(range.from, range.to, group);
  const { data: melhores = [] } = useBestCustomers(range.from, range.to, 5);

  const rows = useMemo(
    () =>
      (b?.items ?? []).map((i) => {
        const cost = i.costCents ?? 0;
        const profit = i.totalCents - cost;
        return { key: i.id, date: i.soldAt, code: i.number, customer: i.customerName ?? "Venda de balcão", product: i.productName, unit: i.unit, qty: i.quantity, unitPrice: i.unitPriceCents, subtotal: i.totalCents, cost, profit, percent: profitPercent(profit, cost, i.totalCents) };
      }),
    [b],
  );
  const { sorted, key, dir, toggle } = useSort(
    rows,
    "date",
    { date: (r) => r.date, customer: (r) => r.customer, product: (r) => r.product, qty: (r) => r.qty, subtotal: (r) => r.subtotal, cost: (r) => r.cost, profit: (r) => r.profit },
    "desc",
  );
  const total = b?.totalCents ?? 0;
  const totalCost = b?.costCents ?? 0;
  const count = b?.count ?? 0;
  const profit = total - totalCost;
  const percent = profitPercent(profit, totalCost, total);
  const units = b?.quantity ?? 0;
  const series = useMemo(() => {
    const by = new Map((b?.byPeriod ?? []).map((p) => [p.period, p]));
    return periodKeys(range.from, range.to, group).map((k) => {
      const p = by.get(k);
      const sold = (p?.totalCents ?? 0) / 100;
      const gain = sold - (p?.costCents ?? 0) / 100;
      return { label: periodLabel(k, group), value: metric === "lucro" ? gain : sold, note: !seeCost ? undefined : metric === "lucro" ? `Vendido ${money(sold)}` : `Lucro ${money(gain)}` };
    });
  }, [b, range, group, metric, seeCost]);

  if (isLoading) return <PageSkeleton />;
  if (isError || !b) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const filtersLabel = [customerId && `${vocab.Customer}: ${customers.find((c) => c.id === customerId)?.name}`, productId && `${vocab.Product}: ${products.find((p) => p.id === productId)?.name}`].filter(Boolean) as string[];

  const csv = () => {
    // sem permissão de ver lucro e custo, essas colunas não saem no arquivo
    const head = ["Data", "Venda", "Cliente", "Produto", "Quantidade", "Preço unitário", "Venda (R$)"];
    downloadCSV(
      `relatorio-vendas_${range.from}_${range.to}.csv`,
      seeCost ? [...head, "Custo", "Lucro", "Lucro %"] : head,
      sorted.map((r) => {
        const base = [dateBR(r.date), r.code, r.customer, r.product, r.qty, csvMoney(r.unitPrice), csvMoney(r.subtotal)];
        return seeCost ? [...base, csvMoney(r.cost), csvMoney(r.profit), profitPct(r.percent)] : base;
      }),
    );
    toast.success("CSV exportado", { description: `${sorted.length} linhas` });
  };

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader tag={<SectionTag n={4}>Relatório</SectionTag>} first="Relatório de vendas." second="O que vendeu, para quem e quando." actions={<ReportActions onCsv={csv} disabled={!rows.length} />} />
        <PrintHeader title="Relatório de vendas" range={range} filters={filtersLabel} />
      </StaggerItem>

      <StaggerItem>
        <Card className="no-print grid gap-5 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <RangePicker range={range} onChange={setRange} preset={preset} onPreset={(p) => (setPreset(p), p !== "custom" && setRange(presetRange(p)))} />
          <div className="grid gap-3 sm:grid-cols-2 xl:self-end">
            <Field label={vocab.Customer} htmlFor="r-cust">
              <Select id="r-cust" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="h-10">
                <option value="">Todos os {vocab.customers}</option>
                {[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={vocab.Product} htmlFor="r-prod">
              <Select id="r-prod" value={productId} onChange={(e) => setProductId(e.target.value)} className="h-10">
                <option value="">Todos os {vocab.products}</option>
                {products.filter((p) => p.kind !== "supply").map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <SummaryCard className="lg:col-span-3" label="Total vendido" value={total} format={cents} sub={seeCost && count ? <ProfitLine profit={profit / 100} percent={percent} /> : undefined} />
          {seeCost && <SummaryCard className="lg:col-span-3" label="Lucro total" value={profit} format={cents} sub={<span className="t-data">{profitPct(percent)} sobre o vendido</span>} />}
          <SummaryCard className="lg:col-span-2" label="Número de vendas" value={count} format={(v) => int(Math.round(v))} sub={<span className="t-data">{formatQuantity(units)}</span>} />
          <SummaryCard className="lg:col-span-2" label="Ticket médio" value={count ? total / count : 0} format={cents} />
          {seeCost && <SummaryCard className="sm:col-span-2 lg:col-span-2" label="Lucro médio por venda" value={count ? profit / count : 0} format={cents} />}
        </div>
      </StaggerItem>

      {count === 0 ? (
        <StaggerItem>
          <Card>
            <EmptyState illustration="chart" title="Nenhuma venda nesse filtro" description={`Aumente o período ou tire o filtro de ${vocab.customer} e ${vocab.product}.`} />
          </Card>
        </StaggerItem>
      ) : (
        <>
          <StaggerItem>
            <Card className="p-5">
              <CardHeader
                icon={<LineChart className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                title={metric === "lucro" ? "Evolução do lucro" : "Evolução das vendas"}
                subtitle={group === "day" ? "Por dia" : "Por mês"}
                actions={
                  seeCost && <Tabs
                    id="rv-metric"
                    value={metric}
                    onChange={setMetric}
                    items={[
                      { value: "faturamento", label: "Faturamento" },
                      { value: "lucro", label: "Lucro" },
                    ]}
                  />
                }
              />
              <div className="mt-5">
                <AreaTrend data={series} height={260} />
              </div>
            </Card>
          </StaggerItem>
          <StaggerItem>
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between p-5">
                <CardHeader title="Detalhe" subtitle={b.itemsCount > rows.length ? `Os ${int(rows.length)} itens mais recentes de ${int(b.itemsCount)} · o total soma todos` : `${rows.length} ${rows.length === 1 ? "linha" : "linhas"} · um item por linha`} />
              </div>
              <div className="max-h-[560px] overflow-y-auto print:max-h-none print:overflow-visible">
                <TableShell minWidth={1040}>
                  <thead className="sticky top-0 z-10 bg-white">
                    <tr>
                      <SortHeader label="Data" active={key === "date"} dir={dir} onClick={() => toggle("date")} className="pl-5" />
                      <SortHeader label={vocab.Customer} active={key === "customer"} dir={dir} onClick={() => toggle("customer")} />
                      <SortHeader label={vocab.Product} active={key === "product"} dir={dir} onClick={() => toggle("product")} />
                      <SortHeader label="Qtd." active={key === "qty"} dir={dir} onClick={() => toggle("qty")} align="right" />
                      <th scope="col" className="px-4 py-3 text-right text-[13px] font-normal text-ink-soft">Preço unit.</th>
                      <SortHeader label="Venda" active={key === "subtotal"} dir={dir} onClick={() => toggle("subtotal")} align="right" />
                      {seeCost && <SortHeader label="Custo" active={key === "cost"} dir={dir} onClick={() => toggle("cost")} align="right" />}
                      {seeCost && <SortHeader label="Lucro" active={key === "profit"} dir={dir} onClick={() => toggle("profit")} align="right" className="pr-5" />}
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((r) => (
                      <tr key={r.key} className={trClass}>
                        <td className={cn(tdClass, "pl-5")}>
                          <span className="t-data block text-[13px] text-ink">{dateBR(r.date)}</span>
                          <span className="t-data block text-[11px] text-ink-soft">#{r.code}</span>
                        </td>
                        <td className={cn(tdClass, "max-w-[200px] truncate text-ink")}>{r.customer}</td>
                        <td className={cn(tdClass, "max-w-[240px] truncate text-ink")}>{r.product}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px]")}>{formatQuantity(r.qty, r.unit)}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px]")}>{brl(r.unitPrice)}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px] font-medium")}>{brl(r.subtotal)}</td>
                        {seeCost && <td className={cn(tdClass, "t-data text-right text-[13px] text-ink-soft")}>{brl(r.cost)}</td>}
                        {seeCost && (
                          <td className={cn(tdClass, "pr-5 text-right text-[13px]")}>
                            <ProfitCell profit={r.profit / 100} percent={r.percent} />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-indigo/20 bg-lav-clara/40">
                      <td colSpan={3} className="px-5 py-3 text-[14px] font-medium text-ink">
                        Total
                      </td>
                      <td className="t-data px-4 py-3 text-right text-[13px] font-medium">{formatQuantity(units)}</td>
                      <td />
                      <td className="t-data px-4 py-3 text-right text-[14px] font-medium">{brl(total)}</td>
                      {seeCost && <td className="t-data px-4 py-3 text-right text-[13px] text-ink-soft">{brl(totalCost)}</td>}
                      {seeCost && (
                        <td className="px-4 py-3 pr-5 text-right text-[13px]">
                          <ProfitCell profit={profit / 100} percent={percent} />
                        </td>
                      )}
                    </tr>
                  </tfoot>
                </TableShell>
              </div>
            </Card>
          </StaggerItem>
          {!filtered && resumo && resumo.count > 0 && (
            <StaggerItem>
              <div className="grid gap-4 lg:grid-cols-3">
                <Card className="p-5">
                  <CardHeader title="Quanto entrou" subtitle="À vista mais fiado recebido no período" />
                  <p className="t-kpi mt-3">{brl(resumo.receivedCents)}</p>
                  <p className="t-caption mt-1 text-ink-soft">
                    Fiado em aberto <span className="t-data text-ink">{brl(resumo.fiadoOpenCents)}</span>
                    {resumo.canceledCount > 0 && <> · {resumo.canceledCount} cancelada{resumo.canceledCount === 1 ? "" : "s"}</>}
                  </p>
                  <div className="mt-4">
                    <HBars data={resumo.byMethod.map((m) => ({ label: PAYMENT_METHOD_LABELS[m.method] ?? m.method, value: m.amountCents / 100 }))} height={Math.max(96, resumo.byMethod.length * 48)} />
                  </div>
                </Card>
                <RankCard icon={<Trophy className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Mais vendidos" subtitle="Por quantidade" rows={b.topProducts.slice(0, 6).map((x) => ({ id: x.productId, name: x.name, note: formatQuantity(x.quantity), value: x.totalCents }))} />
                <RankCard icon={<Users className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={`Melhores ${vocab.customers}`} subtitle="Por valor comprado no período" rows={melhores.map((c) => ({ id: c.customerId, name: c.name, note: `${int(c.salesCount)} compra${c.salesCount === 1 ? "" : "s"}`, value: c.totalCents }))} />
              </div>
            </StaggerItem>
          )}
        </>
      )}
    </Stagger>
  );
}

function RankCard({ icon, title, subtitle, rows }: { icon: React.ReactNode; title: string; subtitle: string; rows: { id: string; name: string; note: string; value: number }[] }) {
  return (
    <Card className="p-5">
      <CardHeader icon={icon} title={title} subtitle={subtitle} />
      {rows.length === 0 ? (
        <p className="t-caption mt-4 text-ink-soft">Nada nesse período.</p>
      ) : (
        <ol className="mt-4 divide-y divide-[var(--line-light)]">
          {rows.map((r, i) => (
            <li key={r.id} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
              <span className="flex min-w-0 gap-3">
                <span className="t-data w-5 shrink-0 text-[12px] text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                <span className="truncate text-ink">{r.name}</span>
              </span>
              <span className="t-data shrink-0 text-[12px] text-ink-soft">
                {r.note} · <span className="text-[13px] text-ink">{brl(r.value)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
