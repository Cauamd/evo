"use client";

import { useMemo, useState } from "react";
import { LineChart } from "lucide-react";
import { useSales } from "@/lib/store/sales";
import { useCustomers } from "@/lib/store/customers";
import { useProducts } from "@/lib/store/products";
import { dateBR, downloadCSV, int, money, cn } from "@/lib/format";
import { Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Stagger, StaggerItem, useSimulatedLoading } from "@/components/ui/primitives";
import { Field, Select } from "@/components/ui/Field";
import { SortHeader, TableShell, tdClass, trClass, useSort } from "@/components/ui/Table";
import { AreaTrend } from "@/components/charts/Charts";
import { PrintHeader, RangePicker, ReportActions, SummaryCard, groupSeries, inRange, presetRange, type Range } from "@/components/features/reports/ReportBits";
import { toast } from "sonner";
import { Tabs } from "@/components/ui/primitives";
import { ProfitCell, ProfitLine, profitPct } from "@/components/ui/Profit";
import { profitPercent } from "@/lib/profit";

interface Row {
  key: string;
  date: string;
  code: number;
  customer: string;
  product: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  subtotal: number;
  cost: number;
  profit: number;
  percent: number;
}

const csvMoney = (v: number) => v.toFixed(2).replace(".", ",");

export default function SalesReportPage() {
  const loading = useSimulatedLoading();
  const sales = useSales();
  const customers = useCustomers();
  const products = useProducts();
  const [preset, setPreset] = useState<string>("ano");
  const [range, setRange] = useState<Range>(presetRange("ano"));
  const [customerId, setCustomerId] = useState("");
  const [productId, setProductId] = useState("");
  const [metric, setMetric] = useState<"faturamento" | "lucro">("faturamento");

  const custName = (id: string) => customers.find((c) => c.id === id)?.name ?? "Cliente excluído";

  const filteredSales = useMemo(
    () => sales.filter((s) => inRange(s.date, range) && (!customerId || s.customerId === customerId) && (!productId || s.items.some((i) => i.productId === productId))),
    [sales, range, customerId, productId],
  );
  const rows: Row[] = useMemo(
    () =>
      filteredSales.flatMap((s) =>
        s.items
          .filter((i) => !productId || i.productId === productId)
          .map((i, k) => {
            const subtotal = Math.round(i.qty * i.unitPrice * 100) / 100;
            const cost = Math.round(i.qty * i.unitCost * 100) / 100;
            const profit = Math.round((subtotal - cost) * 100) / 100;
            return {
              key: `${s.id}-${k}`,
              date: s.date,
              code: s.code,
              customer: custName(s.customerId),
              product: i.name,
              qty: i.qty,
              unitPrice: i.unitPrice,
              unitCost: i.unitCost,
              subtotal,
              cost,
              profit,
              percent: profitPercent(profit, cost, subtotal),
            };
          }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredSales, productId, customers],
  );
  const { sorted, key, dir, toggle } = useSort(
    rows,
    "date",
    { date: (r) => r.date, customer: (r) => r.customer, product: (r) => r.product, qty: (r) => r.qty, subtotal: (r) => r.subtotal, cost: (r) => r.cost, profit: (r) => r.profit },
    "desc",
  );
  const total = rows.reduce((s, r) => s + r.subtotal, 0);
  const totalCost = rows.reduce((s, r) => s + r.cost, 0);
  const profit = Math.round((total - totalCost) * 100) / 100;
  const percent = profitPercent(profit, totalCost, total);
  const units = rows.reduce((s, r) => s + r.qty, 0);
  const series = useMemo(() => {
    const rev = groupSeries(rows, (r) => r.date, (r) => r.subtotal, range);
    const prof = groupSeries(rows, (r) => r.date, (r) => r.profit, range);
    const data = (metric === "lucro" ? prof : rev).data.map((d, i) => ({
      ...d,
      note: metric === "lucro" ? `Vendido ${money(rev.data[i].value)}` : `Lucro ${money(prof.data[i].value)}`,
    }));
    return { data, byDay: rev.byDay };
  }, [rows, range, metric]);

  if (loading) return <PageSkeleton />;

  const filtersLabel = [customerId && `Cliente: ${custName(customerId)}`, productId && `Produto: ${products.find((p) => p.id === productId)?.name}`].filter(Boolean) as string[];

  const csv = () => {
    downloadCSV(
      `relatorio-vendas_${range.from}_${range.to}.csv`,
      ["Data", "Venda", "Cliente", "Produto", "Quantidade", "Preço unitário", "Custo unitário", "Venda", "Custo", "Lucro", "Lucro %"],
      sorted.map((r) => [
        dateBR(r.date),
        r.code,
        r.customer,
        r.product,
        r.qty,
        csvMoney(r.unitPrice),
        csvMoney(r.unitCost),
        csvMoney(r.subtotal),
        csvMoney(r.cost),
        csvMoney(r.profit),
        profitPct(r.percent),
      ]),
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
            <Field label="Cliente" htmlFor="r-cust">
              <Select id="r-cust" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="h-10">
                <option value="">Todos os clientes</option>
                {[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Produto" htmlFor="r-prod">
              <Select id="r-prod" value={productId} onChange={(e) => setProductId(e.target.value)} className="h-10">
                <option value="">Todos os produtos</option>
                {products.map((p) => (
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
          <SummaryCard className="lg:col-span-3" label="Total vendido" value={total} format={money} sub={rows.length ? <ProfitLine profit={profit} percent={percent} /> : undefined} />
          <SummaryCard className="lg:col-span-3" label="Lucro total" value={profit} format={money} sub={<span className="t-data">{profitPct(percent)} sobre o custo</span>} />
          <SummaryCard className="lg:col-span-2" label="Número de vendas" value={filteredSales.length} format={(v) => int(Math.round(v))} sub={<span className="t-data">{int(units)} un.</span>} />
          <SummaryCard className="lg:col-span-2" label="Ticket médio" value={filteredSales.length ? total / filteredSales.length : 0} format={money} />
          <SummaryCard className="sm:col-span-2 lg:col-span-2" label="Lucro médio por venda" value={filteredSales.length ? profit / filteredSales.length : 0} format={money} />
        </div>
      </StaggerItem>

      {rows.length === 0 ? (
        <StaggerItem>
          <Card>
            <EmptyState illustration="chart" title="Nenhuma venda nesse filtro" description="Aumente o período ou tire o filtro de cliente e produto." />
          </Card>
        </StaggerItem>
      ) : (
        <>
          <StaggerItem>
            <Card className="p-5">
              <CardHeader
                icon={<LineChart className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                title={metric === "lucro" ? "Evolução do lucro" : "Evolução das vendas"}
                subtitle={series.byDay ? "Por dia" : "Por mês"}
                actions={
                  <Tabs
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
                <AreaTrend data={series.data} height={260} />
              </div>
            </Card>
          </StaggerItem>
          <StaggerItem>
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between p-5">
                <CardHeader title="Detalhe" subtitle={`${rows.length} ${rows.length === 1 ? "linha" : "linhas"} · um item por linha`} />
              </div>
              <div className="max-h-[560px] overflow-y-auto print:max-h-none print:overflow-visible">
                <TableShell minWidth={1040}>
                  <thead className="sticky top-0 z-10 bg-white">
                    <tr>
                      <SortHeader label="Data" active={key === "date"} dir={dir} onClick={() => toggle("date")} className="pl-5" />
                      <SortHeader label="Cliente" active={key === "customer"} dir={dir} onClick={() => toggle("customer")} />
                      <SortHeader label="Produto" active={key === "product"} dir={dir} onClick={() => toggle("product")} />
                      <SortHeader label="Qtd." active={key === "qty"} dir={dir} onClick={() => toggle("qty")} align="right" />
                      <th scope="col" className="px-4 py-3 text-right text-[13px] font-normal text-ink-soft">Preço unit.</th>
                      <SortHeader label="Venda" active={key === "subtotal"} dir={dir} onClick={() => toggle("subtotal")} align="right" />
                      <SortHeader label="Custo" active={key === "cost"} dir={dir} onClick={() => toggle("cost")} align="right" />
                      <SortHeader label="Lucro" active={key === "profit"} dir={dir} onClick={() => toggle("profit")} align="right" className="pr-5" />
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
                        <td className={cn(tdClass, "t-data text-right text-[13px]")}>{int(r.qty)}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px]")}>{money(r.unitPrice)}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px] font-medium")}>{money(r.subtotal)}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px] text-ink-soft")}>{money(r.cost)}</td>
                        <td className={cn(tdClass, "pr-5 text-right text-[13px]")}>
                          <ProfitCell profit={r.profit} percent={r.percent} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-indigo/20 bg-lav-clara/40">
                      <td colSpan={3} className="px-5 py-3 text-[14px] font-medium text-ink">
                        Total
                      </td>
                      <td className="t-data px-4 py-3 text-right text-[13px] font-medium">{int(units)}</td>
                      <td />
                      <td className="t-data px-4 py-3 text-right text-[14px] font-medium">{money(total)}</td>
                      <td className="t-data px-4 py-3 text-right text-[13px] text-ink-soft">{money(totalCost)}</td>
                      <td className="px-4 py-3 pr-5 text-right text-[13px]">
                        <ProfitCell profit={profit} percent={percent} />
                      </td>
                    </tr>
                  </tfoot>
                </TableShell>
              </div>
            </Card>
          </StaggerItem>
        </>
      )}
    </Stagger>
  );
}
