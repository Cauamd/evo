"use client";

import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { groupFor, periodKeys } from "@evo/core";
import { usePurchasesBreakdown, useSuppliers } from "@evo/data";
import { brl, cn, dateBR, downloadCSV, fromInputDate, int } from "@/lib/format";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Stagger, StaggerItem, Tabs } from "@/components/ui/primitives";
import { Field, Select } from "@/components/ui/Field";
import { SortHeader, TableShell, tdClass, trClass, useSort } from "@/components/ui/Table";
import { HBars, MonthBars } from "@/components/charts/Charts";
import { PrintHeader, RangePicker, ReportActions, SummaryCard, periodLabel, presetRange, type Range } from "@/components/features/reports/ReportBits";

/** O detalhe mostra até este número de compras; os totais sempre vêm do período inteiro. */
const MAX_ROWS = 2000;
const dayBR = (day: string) => dateBR(fromInputDate(day));
const money = (cents: number) => brl(Math.round(cents));

export default function PurchasesReportPage() {
  const [preset, setPreset] = useState<string>("12m");
  const [range, setRange] = useState<Range>(presetRange("12m"));
  const [supplierId, setSupplierId] = useState("");
  const [status, setStatus] = useState<"" | "pendente" | "pago">("");
  const [payment, setPayment] = useState("");
  const [chart, setChart] = useState<"fornecedor" | "mes" | "pagamento">("fornecedor");
  const group = groupFor(range.from, range.to);
  const { data: suppliers = [] } = useSuppliers();
  const { data: s, isLoading, isError, error, refetch } = usePurchasesBreakdown({ from: range.from, to: range.to, group, supplierId, paid: status ? status === "pago" : null, method: payment, rows: MAX_ROWS });
  const { data: all } = usePurchasesBreakdown({ from: range.from, to: range.to, group });
  const payOptions = useMemo(() => [...new Set((all?.byMethod ?? []).map((m) => m.method).filter((m): m is string => !!m))], [all]);

  const rows = useMemo(() => s?.rows ?? [], [s]);
  const { sorted, key, dir, toggle } = useSort(
    rows,
    "date",
    { date: (p) => p.purchasedAt, supplier: (p) => p.supplierName, payment: (p) => p.method ?? "", due: (p) => p.dueDate ?? "", total: (p) => p.totalCents },
    "desc",
  );
  const byMonth = useMemo(() => {
    const by = new Map((s?.byPeriod ?? []).map((p) => [p.period, p.totalCents]));
    return periodKeys(range.from, range.to, group).map((k) => ({ label: periodLabel(k, group), value: (by.get(k) ?? 0) / 100 }));
  }, [s, range, group]);

  if (isLoading) return <PageSkeleton />;
  if (isError || !s) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const payLabel = (p: { method: string | null; installments: number }) => `${p.method || "Sem forma"}${p.installments > 1 ? ` ${p.installments}x` : ""}`;
  const bySupplier = s.bySupplier.map((x) => ({ label: x.name, value: x.totalCents / 100 }));
  const byPayment = s.byMethod.map((x) => ({ label: x.method || "Sem forma", value: x.totalCents / 100 }));
  const total = s.totalCents;
  const paid = s.paidCents;

  const csv = () => {
    downloadCSV(
      `relatorio-compras_${range.from}_${range.to}.csv`,
      ["Data", "Compra", "Fornecedor", "Itens", "Forma de pagamento", "Vencimento", "Status", "Total"],
      sorted.map((p) => [dayBR(p.purchasedAt), p.number, p.supplierName, p.items.map((i) => `${i.quantity}x ${i.description}`).join(" | "), payLabel(p), p.dueDate ? dayBR(p.dueDate) : "", p.paid ? "Pago" : "Pendente", (p.totalCents / 100).toFixed(2).replace(".", ",")]),
    );
    toast.success("CSV exportado", { description: `${sorted.length} compras` });
  };

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader tag={<SectionTag n={9}>Relatório</SectionTag>} first="Relatório de compras." second="Quanto comprou, pagou e falta pagar." actions={<ReportActions onCsv={csv} disabled={!rows.length} />} />
        <PrintHeader title="Relatório de compras" range={range} filters={[supplierId && `Fornecedor: ${suppliers.find((x) => x.id === supplierId)?.name}`, status && `Status: ${status === "pago" ? "Pago" : "Pendente"}`, payment && `Pagamento: ${payment}`].filter(Boolean) as string[]} />
      </StaggerItem>

      <StaggerItem>
        <Card className="no-print grid gap-5 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <RangePicker range={range} onChange={setRange} preset={preset} onPreset={(p) => (setPreset(p), p !== "custom" && setRange(presetRange(p)))} />
          <div className="grid gap-3 sm:grid-cols-3 xl:self-end">
            <Field label="Fornecedor" htmlFor="rc-sup">
              <Select id="rc-sup" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="h-10">
                <option value="">Todos os fornecedores</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status" htmlFor="rc-status">
              <Select id="rc-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="h-10">
                <option value="">Todos</option>
                <option value="pendente">Pendente</option>
                <option value="pago">Pago</option>
              </Select>
            </Field>
            <Field label="Forma de pagamento" htmlFor="rc-pay">
              <Select id="rc-pay" value={payment} onChange={(e) => setPayment(e.target.value)} className="h-10">
                <option value="">Todas</option>
                {payOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard label="Comprado" value={total} format={money} sub={`${s.count} compra${s.count === 1 ? "" : "s"}`} />
          <SummaryCard label="Pago" value={paid} format={money} />
          <SummaryCard label="Pendente" value={total - paid} format={money} />
        </div>
      </StaggerItem>

      {s.count === 0 ? (
        <StaggerItem>
          <Card>
            <EmptyState illustration="chart" title="Nenhuma compra nesse filtro" description="Aumente o período ou tire os filtros." />
          </Card>
        </StaggerItem>
      ) : (
        <>
          <StaggerItem>
            <Card className="p-5">
              <CardHeader
                icon={<BarChart3 className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                title={chart === "fornecedor" ? "Compras por fornecedor" : chart === "pagamento" ? "Compras por forma de pagamento" : "Compras por período"}
                actions={
                  <Tabs
                    id="rc-chart"
                    value={chart}
                    onChange={setChart}
                    items={[
                      { value: "fornecedor", label: "Fornecedor" },
                      { value: "mes", label: "Período" },
                      { value: "pagamento", label: "Pagamento" },
                    ]}
                  />
                }
              />
              <div className="mt-5">
                {chart === "fornecedor" ? (
                  <HBars data={bySupplier} height={Math.max(160, bySupplier.length * 52)} />
                ) : chart === "pagamento" ? (
                  <HBars data={byPayment} height={Math.max(160, byPayment.length * 52)} />
                ) : (
                  <MonthBars data={byMonth} height={260} />
                )}
              </div>
            </Card>
          </StaggerItem>
          <StaggerItem>
            <Card className="overflow-hidden">
              <div className="p-5">
                <CardHeader title="Detalhe" subtitle={`${s.count} compra${s.count === 1 ? "" : "s"}`} />
              </div>
              <TableShell minWidth={980}>
                <thead>
                  <tr>
                    <SortHeader label="Data" active={key === "date"} dir={dir} onClick={() => toggle("date")} className="pl-5" />
                    <SortHeader label="Fornecedor" active={key === "supplier"} dir={dir} onClick={() => toggle("supplier")} />
                    <th scope="col" className="px-4 py-3 text-[13px] font-normal text-ink-soft">Itens</th>
                    <SortHeader label="Pagamento" active={key === "payment"} dir={dir} onClick={() => toggle("payment")} />
                    <SortHeader label="Vencimento" active={key === "due"} dir={dir} onClick={() => toggle("due")} />
                    <th scope="col" className="px-4 py-3 text-[13px] font-normal text-ink-soft">Status</th>
                    <SortHeader label="Total" active={key === "total"} dir={dir} onClick={() => toggle("total")} align="right" className="pr-5" />
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((p) => (
                    <tr key={p.id} className={trClass}>
                      <td className={cn(tdClass, "pl-5")}>
                        <span className="t-data block text-[13px]">{dayBR(p.purchasedAt)}</span>
                        <span className="t-data block text-[11px] text-ink-soft">#{p.number}</span>
                      </td>
                      <td className={cn(tdClass, "text-ink")}>{p.supplierName}</td>
                      <td className={cn(tdClass, "max-w-[280px] truncate text-ink-soft")}>{p.items.map((i) => `${int(i.quantity)}× ${i.description}`).join(", ")}</td>
                      <td className={cn(tdClass, "whitespace-nowrap text-ink-soft")}>{payLabel(p)}</td>
                      <td className={cn(tdClass, "t-data text-[13px]")}>{p.dueDate ? dayBR(p.dueDate) : "—"}</td>
                      <td className={tdClass}>
                        <Badge tone={p.paid ? "sucesso" : "aviso"}>{p.paid ? "Pago" : "Pendente"}</Badge>
                      </td>
                      <td className={cn(tdClass, "t-data pr-5 text-right text-[13px] font-medium")}>{money(p.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-indigo/20 bg-lav-clara/40">
                    <td colSpan={6} className="px-5 py-3 text-[14px] font-medium">
                      Total
                    </td>
                    <td className="t-data px-4 py-3 pr-5 text-right text-[14px] font-medium">{money(total)}</td>
                  </tr>
                </tfoot>
              </TableShell>
            </Card>
          </StaggerItem>
        </>
      )}
    </Stagger>
  );
}
