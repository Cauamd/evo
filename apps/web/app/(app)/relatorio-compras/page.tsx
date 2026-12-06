"use client";

import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { usePurchases } from "@/lib/store/purchases";
import { useSuppliers } from "@/lib/store/suppliers";
import { usePaymentMethods } from "@/lib/store/lists";
import { dateBR, downloadCSV, int, money, cn } from "@/lib/format";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Stagger, StaggerItem, Tabs, useSimulatedLoading } from "@/components/ui/primitives";
import { Field, Select } from "@/components/ui/Field";
import { SortHeader, TableShell, tdClass, trClass, useSort } from "@/components/ui/Table";
import { HBars, MonthBars } from "@/components/charts/Charts";
import { PrintHeader, RangePicker, ReportActions, SummaryCard, groupSeries, inRange, presetRange, type Range } from "@/components/features/reports/ReportBits";

export default function PurchasesReportPage() {
  const loading = useSimulatedLoading();
  const purchases = usePurchases();
  const suppliers = useSuppliers();
  const [preset, setPreset] = useState<string>("12m");
  const [range, setRange] = useState<Range>(presetRange("12m"));
  const [supplierId, setSupplierId] = useState("");
  const [status, setStatus] = useState<"" | "pendente" | "pago">("");
  const [payment, setPayment] = useState("");
  const [chart, setChart] = useState<"fornecedor" | "mes" | "pagamento">("fornecedor");
  const paymentMethods = usePaymentMethods();
  const payOptions = useMemo(() => [...new Set([...paymentMethods, ...purchases.map((p) => p.payment).filter(Boolean)])], [paymentMethods, purchases]);

  const supName = (id: string) => suppliers.find((s) => s.id === id)?.name ?? "Fornecedor excluído";
  const rows = useMemo(
    () =>
      purchases.filter(
        (p) => inRange(p.date, range) && (!supplierId || p.supplierId === supplierId) && (!status || p.status === status) && (!payment || p.payment === payment),
      ),
    [purchases, range, supplierId, status, payment],
  );
  const { sorted, key, dir, toggle } = useSort(
    rows,
    "date",
    { date: (p) => p.date, supplier: (p) => supName(p.supplierId), payment: (p) => p.payment ?? "", due: (p) => p.dueDate, total: (p) => p.total },
    "desc",
  );
  const byPayment = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of rows) m.set(p.payment || "Sem forma", (m.get(p.payment || "Sem forma") ?? 0) + p.total);
    return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }, [rows]);
  const payLabel = (p: { payment?: string; installments?: number }) => `${p.payment || "Sem forma"}${p.installments && p.installments > 1 ? ` ${p.installments}x` : ""}`;
  const total = rows.reduce((s, p) => s + p.total, 0);
  const paid = rows.filter((p) => p.status === "pago").reduce((s, p) => s + p.total, 0);
  const bySupplier = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of rows) m.set(p.supplierId, (m.get(p.supplierId) ?? 0) + p.total);
    return [...m.entries()].map(([id, value]) => ({ label: supName(id), value })).sort((a, b) => b.value - a.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, suppliers]);
  const byMonth = useMemo(() => groupSeries(rows, (p) => p.date, (p) => p.total, range), [rows, range]);

  if (loading) return <PageSkeleton />;

  const csv = () => {
    downloadCSV(
      `relatorio-compras_${range.from}_${range.to}.csv`,
      ["Data", "Compra", "Fornecedor", "Itens", "Forma de pagamento", "Vencimento", "Status", "Total"],
      sorted.map((p) => [dateBR(p.date), p.code, supName(p.supplierId), p.items.map((i) => `${i.qty}x ${i.name}`).join(" | "), payLabel(p), dateBR(p.dueDate), p.status === "pago" ? "Pago" : "Pendente", p.total.toFixed(2).replace(".", ",")]),
    );
    toast.success("CSV exportado", { description: `${sorted.length} compras` });
  };

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader tag={<SectionTag n={9}>Relatório</SectionTag>} first="Relatório de compras." second="Quanto comprou, pagou e falta pagar." actions={<ReportActions onCsv={csv} disabled={!rows.length} />} />
        <PrintHeader title="Relatório de compras" range={range} filters={[supplierId && `Fornecedor: ${supName(supplierId)}`, status && `Status: ${status === "pago" ? "Pago" : "Pendente"}`, payment && `Pagamento: ${payment}`].filter(Boolean) as string[]} />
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
          <SummaryCard label="Comprado" value={total} format={money} sub={`${rows.length} compra${rows.length === 1 ? "" : "s"}`} />
          <SummaryCard label="Pago" value={paid} format={money} />
          <SummaryCard label="Pendente" value={total - paid} format={money} />
        </div>
      </StaggerItem>

      {rows.length === 0 ? (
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
                  <MonthBars data={byMonth.data} height={260} />
                )}
              </div>
            </Card>
          </StaggerItem>
          <StaggerItem>
            <Card className="overflow-hidden">
              <div className="p-5">
                <CardHeader title="Detalhe" subtitle={`${rows.length} compra${rows.length === 1 ? "" : "s"}`} />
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
                        <span className="t-data block text-[13px]">{dateBR(p.date)}</span>
                        <span className="t-data block text-[11px] text-ink-soft">#{p.code}</span>
                      </td>
                      <td className={cn(tdClass, "text-ink")}>{supName(p.supplierId)}</td>
                      <td className={cn(tdClass, "max-w-[280px] truncate text-ink-soft")}>{p.items.map((i) => `${int(i.qty)}× ${i.name}`).join(", ")}</td>
                      <td className={cn(tdClass, "whitespace-nowrap text-ink-soft")}>{payLabel(p)}</td>
                      <td className={cn(tdClass, "t-data text-[13px]")}>{dateBR(p.dueDate)}</td>
                      <td className={tdClass}>
                        <Badge tone={p.status === "pago" ? "sucesso" : "aviso"}>{p.status === "pago" ? "Pago" : "Pendente"}</Badge>
                      </td>
                      <td className={cn(tdClass, "t-data pr-5 text-right text-[13px] font-medium")}>{money(p.total)}</td>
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
