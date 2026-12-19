"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Copy, ExternalLink, Lock, MessageCircle, Plus, QrCode } from "lucide-react";
import { toast } from "sonner";
import { PAYMENT_METHODS, addDays, formatDateTime, formatDate, formatQuantity, isoDay, monthStart, paymentLabel, receiptMessage, receiptUrl, receiveMethodLabel, startOfDayISO, whatsAppShareUrl, type PaymentMethod, profitOf } from "@evo/core";
import { useCancelSale, useCompany, useCharges, useFeature, useModules, usePermissions, useReceivePayment, useSaleCosts, useSales, type Sale } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Textarea } from "@/components/ui/Field";
import { Avatar, Badge, Card, CountUp, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { FilterChips, SearchInput, SortHeader, TableShell, Th, matches, tdClass, trClass, useSort } from "@/components/ui/Table";
import { useLockModal } from "@/components/layout/LockedModuleModal";
import { ChargeModal } from "@/components/features/charges/ChargeParts";
import { SaleForm } from "@/components/features/sales/SaleForm";
import { ProfitCell, ProfitLine } from "@/components/ui/Profit";
import { LoadError, errorText } from "@/components/ui/LoadError";

type Period = "hoje" | "7" | "30" | "mes" | "tudo";
type Status = "todas" | "confirmed" | "canceled";

function periodStart(p: Period): string | null {
  const hoje = isoDay();
  if (p === "hoje") return startOfDayISO(hoje);
  if (p === "7") return startOfDayISO(addDays(hoje, -6));
  if (p === "30") return startOfDayISO(addDays(hoje, -29));
  if (p === "mes") return startOfDayISO(monthStart(hoje));
  return null;
}

/** Fiado que ainda falta receber nesta venda. */
const openCredit = (s: Sale) => s.payments.find((p) => p.method === "store_credit" && !p.paidAt);
const remainingOf = (p: Sale["payments"][number]) => p.amountCents - p.receipts.reduce((t, r) => t + r.amountCents, 0);

function StatusBadge({ sale, className }: { sale: Sale; className?: string }) {
  if (sale.status === "canceled")
    return (
      <Badge tone="neutral" className={className}>
        Cancelada
      </Badge>
    );
  const open = !!openCredit(sale);
  return (
    <Badge tone={open ? "aviso" : "sucesso"} className={className}>
      {open ? "A receber" : "Recebida"}
    </Badge>
  );
}

function SaleDetail({ sale, onClose, costCents }: { sale: Sale | null; onClose: () => void; costCents?: number }) {
  const { has } = useModules();
  const { can } = usePermissions();
  const cancel = useCancelSale();
  const { active } = useCompany();
  const companyName = active?.name ?? "";
  const [canceling, setCanceling] = useState(false);
  const [reason, setReason] = useState("");
  const [charging, setCharging] = useState(false);
  const canCharge = useFeature("cobranca");
  const openFeature = useLockModal((s) => s.openFeature);
  const receive = useReceivePayment();
  const credit = sale && sale.status === "confirmed" ? openCredit(sale) : undefined;
  const charges = useCharges();
  const hasCharge = !!credit && (charges.data ?? []).some((c) => c.salePaymentId === credit.id && c.status === "pending");
  useEffect(() => {
    setCanceling(false);
    setReason("");
  }, [sale?.id]);
  const pr = sale && costCents != null ? profitOf(sale.totalCents, costCents) : null;

  const copyReceiptLink = async (s: Sale) => {
    try {
      await navigator.clipboard.writeText(receiptUrl(window.location.origin, s.receiptToken));
      toast.success("Link do comprovante copiado", { description: "Qualquer pessoa com o link vê esta venda, sem login." });
    } catch {
      toast.error("Não deu para copiar. Abra o comprovante e copie o endereço da página.");
    }
  };

  const markReceived = async () => {
    if (!sale || !credit) return;
    try {
      await receive.mutateAsync({ salePaymentId: credit.id, amountCents: remainingOf(credit), method: "pix" });
      toast.success("Pagamento recebido", { description: `Venda #${sale.number} · Pix. Para outra forma ou valor menor, use A receber.` });
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const confirmCancel = async () => {
    if (!sale) return;
    if (reason.trim().length < 3) return toast.error("Escreva o motivo do cancelamento.");
    try {
      await cancel.mutateAsync({ id: sale.id, reason: reason.trim() });
      toast.success(`Venda #${sale.number} cancelada`, { description: "O estoque voltou e o valor saiu do caixa aberto." });
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <>
    <Modal
      open={!!sale && !charging}
      onClose={onClose}
      size="md"
      title={sale ? (canceling ? `Cancelar a venda #${sale.number}?` : `Venda #${sale.number}`) : "Venda"}
      description={sale && !canceling ? formatDateTime(sale.soldAt) : undefined}
      footer={
        sale &&
        (canceling ? (
          <>
            <Button variant="secondary" onClick={() => setCanceling(false)}>
              Voltar
            </Button>
            <Button variant="danger" loading={cancel.isPending} onClick={() => void confirmCancel()}>
              Cancelar venda
            </Button>
          </>
        ) : (
          <>
            {sale.status === "confirmed" && can("cancel_sales") && (
              <Button variant="ghost" className="hover:text-erro-ink sm:mr-auto" onClick={() => setCanceling(true)}>
                Cancelar venda
              </Button>
            )}
            {sale.customerId && has("customer_history") && (
              <Button variant="secondary" href={`/clientes/${sale.customerId}`} onClick={onClose}>
                Ver cliente
              </Button>
            )}
            {credit && sale.customerId && !hasCharge && (
              <Button
                variant="secondary"
                icon={canCharge ? <QrCode className="h-4 w-4" strokeWidth={1.75} /> : <Lock className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => (canCharge ? setCharging(true) : openFeature("cobranca"))}
              >
                Cobrar
              </Button>
            )}
            {credit && (
              <Button variant="dark" loading={receive.isPending} onClick={() => void markReceived()}>
                Marcar como recebida
              </Button>
            )}
          </>
        ))
      }
    >
      {sale &&
        (canceling ? (
          <div className="space-y-3">
            <p className="text-[15px] text-ink">Os produtos voltam para o estoque e a venda sai dos totais e relatórios. Ela fica no histórico como cancelada e isso não pode ser desfeito.</p>
            {sale.payments.some((p) => p.method !== "store_credit") && (
              <p className="text-[14px] text-ink-soft">Se ela entrou no caixa aberto, o valor sai como estorno. Devolva o dinheiro ao cliente por fora.</p>
            )}
            <Field label="Motivo" htmlFor="cancel-reason">
              <Textarea id="cancel-reason" data-autofocus rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: cliente desistiu" />
            </Field>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[14px] bg-lav-clara px-4 py-3">
              <Avatar name={sale.customerName ?? "Cliente"} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-ink">{sale.customerName ?? "Sem cliente"}</p>
                <p className="t-caption text-ink-soft">{sale.payments.map((p) => `${paymentLabel(p.method)} ${brl(p.amountCents)}`).join(" + ")}</p>
              </div>
              <StatusBadge sale={sale} />
            </div>
            {sale.status === "canceled" && (
              <p className="t-caption text-erro-ink">
                Cancelada em {formatDate(sale.canceledAt)}: {sale.cancelReason}
              </p>
            )}
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[380px] text-[14px]">
                <thead>
                  <tr className="text-[12px] text-ink-soft">
                    <th scope="col" className="py-2 text-left font-normal">
                      Item
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Qtd.
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Preço
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sale.items.map((it) => (
                    <tr key={it.id} className="border-t border-[var(--line-light)]">
                      <td className="py-2.5 pr-3 text-ink">
                        {it.description}
                        {it.discountCents > 0 && <span className="t-caption block text-ink-soft">desconto {brl(it.discountCents)}</span>}
                      </td>
                      <td className="t-data py-2.5 text-right text-[13px]">{formatQuantity(it.quantity)}</td>
                      <td className="t-data py-2.5 text-right text-[13px]">{brl(it.unitPriceCents)}</td>
                      <td className="t-data py-2.5 text-right text-[13px]">{brl(it.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {(sale.discountCents > 0 || sale.surchargeCents > 0) && (
                    <tr className="border-t border-[var(--line-light)] text-[13px] text-ink-soft">
                      <td colSpan={3} className="pt-2 text-right">
                        {sale.discountCents > 0 && `Desconto −${brl(sale.discountCents)} `}
                        {sale.surchargeCents > 0 && `Acréscimo +${brl(sale.surchargeCents)}`}
                      </td>
                      <td />
                    </tr>
                  )}
                  <tr className="border-t border-indigo/20">
                    <td colSpan={3} className="pt-3 text-right text-ink-soft">
                      Total
                    </td>
                    <td className="t-data pt-3 text-right text-[16px] font-medium text-ink">{brl(sale.totalCents)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {sale.payments
              .filter((p) => p.method === "store_credit")
              .map((p) => {
                const recebido = p.receipts.reduce((t, r) => t + r.amountCents, 0);
                return (
                  <div key={p.id} className="rounded-[14px] border border-[var(--line-light)] px-4 py-3 text-[14px]">
                    <p className="text-ink">
                      Fiado de {brl(p.amountCents)}
                      {p.dueDate ? ` · vence em ${formatDate(p.dueDate)}` : ""}
                    </p>
                    {p.receipts.map((r, n) => (
                      <p key={n} className="t-caption text-ink-soft">
                        {formatDate(r.paidAt)} · recebido {brl(r.amountCents)} ({receiveMethodLabel(r.method)})
                      </p>
                    ))}
                    <p className="mt-1 flex items-center gap-2">
                      {p.paidAt ? <Badge tone="sucesso">Quitado</Badge> : <Badge tone="aviso">Faltam {brl(p.amountCents - recebido)}</Badge>}
                      {!p.paidAt && sale.status === "confirmed" && (
                        <Link href="/receber" onClick={onClose} className="text-indigo underline underline-offset-4">
                          Ir para A receber
                        </Link>
                      )}
                    </p>
                  </div>
                );
              })}
            {pr && sale.status === "confirmed" && <ProfitLine profit={pr.profitCents / 100} percent={pr.percent} className="text-[14px]" />}
            <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={<ExternalLink className="h-4 w-4" strokeWidth={1.75} />} href={receiptUrl(window.location.origin, sale.receiptToken)} external>
              Comprovante
            </Button>
            <Button size="sm" variant="secondary" icon={<Copy className="h-4 w-4" strokeWidth={1.75} />} onClick={() => void copyReceiptLink(sale)}>
              Copiar link
            </Button>
            <Button size="sm" variant="secondary" icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />} href={whatsAppShareUrl(receiptMessage(companyName, sale.number, receiptUrl(window.location.origin, sale.receiptToken)))} external>
              WhatsApp
            </Button>
            </div>
          </div>
        ))}
    </Modal>
    {sale && credit && charging && (
      <ChargeModal onClose={() => (setCharging(false), onClose())} preset={{ customerId: sale.customerId ?? undefined, salePaymentId: credit.id, amountCents: remainingOf(credit), description: `Venda #${sale.number}` }} />
    )}
    </>
  );
}

function SalesInner() {
  const [period, setPeriod] = useState<Period>("30");
  const from = useMemo(() => periodStart(period), [period]);
  const { data: sales = [], isLoading, isError, refetch } = useSales({ from });
  const { can } = usePermissions();
  const seeCost = can("see_costs");
  const costs = useSaleCosts(seeCost ? sales.map((s) => s.id) : []);
  const [nova, clearNova] = useQueryParam("nova");
  const [clienteParam, clearCliente] = useQueryParam("cliente");
  const [formOpen, setFormOpen] = useState(false);
  const [initialCustomer, setInitialCustomer] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("todas");
  const [method, setMethod] = useState<"todas" | PaymentMethod>("todas");

  useEffect(() => {
    if (nova || clienteParam) {
      setInitialCustomer(clienteParam);
      setFormOpen(true);
      if (nova) clearNova();
      if (clienteParam) clearCliente();
    }
  }, [nova, clienteParam, clearNova, clearCliente]);

  const filtered = useMemo(
    () =>
      sales.filter(
        (s) =>
          (status === "todas" || s.status === status) &&
          (method === "todas" || s.payments.some((p) => p.method === method)) &&
          matches(q, s.customerName ?? "", `#${s.number}`, String(s.number), ...s.items.map((i) => i.description)),
      ),
    [sales, q, status, method],
  );
  const confirmed = filtered.filter((s) => s.status === "confirmed");
  const total = confirmed.reduce((s, x) => s + x.totalCents, 0);
  const periodProfit = costs.data
    ? profitOf(
        total,
        confirmed.reduce((s, x) => s + (costs.data.get(x.id) ?? 0), 0),
      )
    : null;
  const { sorted, key, dir, toggle } = useSort(filtered, "date", { date: (s) => s.soldAt, customer: (s) => s.customerName ?? "", total: (s) => s.totalCents, profit: (s) => s.totalCents - (costs.data?.get(s.id) ?? 0) }, "desc");
  const shown = sorted.slice(0, 200);
  const detail = sales.find((s) => s.id === detailId) ?? null;

  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message="Não deu para carregar as vendas." onRetry={() => void refetch()} />;

  const profitOfSale = (s: Sale) => {
    const c = costs.data?.get(s.id);
    return c == null || s.status === "canceled" ? null : profitOf(s.totalCents, c);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag n={3}>Vendas</SectionTag>}
        first="Minhas vendas."
        second="Registre e acompanhe cada uma."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => (setInitialCustomer(null), setFormOpen(true))}>
            Registrar venda
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "Vendas no período",
            value: confirmed.length,
            fmt: (v: number) => String(Math.round(v)),
          },
          { label: "Total vendido", value: total, fmt: brl },
          {
            label: "Ticket médio",
            value: confirmed.length ? Math.round(total / confirmed.length) : 0,
            fmt: brl,
          },
        ].map((k) => (
          <Card key={k.label} className="p-5">
            <p className="text-[14px] text-ink-soft">{k.label}</p>
            <p className="t-kpi mt-1">
              <CountUp value={k.value} format={k.fmt} duration={0.6} />
            </p>
            {k.label === "Total vendido" && periodProfit && confirmed.length > 0 && <ProfitLine profit={periodProfit.profitCents / 100} percent={periodProfit.percent} className="mt-1 text-[13px]" />}
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchInput value={q} onChange={setQ} placeholder="Buscar cliente, produto ou nº da venda" />
            <FilterChips
              label="Período"
              value={period}
              onChange={setPeriod}
              items={[
                { value: "hoje", label: "Hoje" },
                { value: "7", label: "7 dias" },
                { value: "30", label: "30 dias" },
                { value: "mes", label: "Este mês" },
                { value: "tudo", label: "Tudo" },
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <FilterChips
              label="Situação"
              value={status}
              onChange={setStatus}
              items={[
                { value: "todas", label: "Todas" },
                { value: "confirmed", label: "Confirmadas" },
                { value: "canceled", label: "Canceladas" },
              ]}
            />
            <FilterChips label="Pagamento" value={method} onChange={setMethod} items={[{ value: "todas" as const, label: "Todos" }, ...PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))]} />
          </div>
        </div>
        {sales.length === 0 ? (
          <EmptyState
            illustration="receipt"
            title={period === "tudo" ? "Nenhuma venda ainda" : "Nenhuma venda neste período"}
            description="Registre a primeira: escolha o cliente, os produtos e pronto."
            action={
              <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setFormOpen(true)}>
                Registrar venda
              </Button>
            }
          />
        ) : sorted.length === 0 ? (
          <EmptyState
            illustration="search"
            title="Nenhuma venda nesse filtro"
            description="Tente um período maior ou outra busca."
            action={
              <Button variant="secondary" onClick={() => (setQ(""), setStatus("todas"), setMethod("todas"), setPeriod("tudo"))}>
                Ver todas
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <TableShell minWidth={820}>
                <thead>
                  <tr>
                    <SortHeader label="Data" active={key === "date"} dir={dir} onClick={() => toggle("date")} className="pl-5" />
                    <SortHeader label="Cliente" active={key === "customer"} dir={dir} onClick={() => toggle("customer")} />
                    <Th>Itens</Th>
                    <Th>Status</Th>
                    <SortHeader label="Total" active={key === "total"} dir={dir} onClick={() => toggle("total")} align="right" />
                    {seeCost && <SortHeader label="Lucro" active={key === "profit"} dir={dir} onClick={() => toggle("profit")} align="right" />}
                    <Th className="pr-5">
                      <span className="sr-only">Abrir</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                  {shown.map((s) => {
                    const pr = profitOfSale(s);
                    return (
                      <motion.tr key={s.id} layout="position" initial={{ opacity: 0, backgroundColor: "rgba(95,99,242,.12)" }} animate={{ opacity: s.status === "canceled" ? 0.6 : 1, backgroundColor: "rgba(95,99,242,0)" }} transition={{ duration: 0.8 }} className={cn(trClass, "cursor-pointer")} onClick={() => setDetailId(s.id)}>
                        <td className={cn(tdClass, "pl-5")}>
                          <span className="t-data block text-[13px] text-ink">{formatDate(s.soldAt)}</span>
                          <span className="t-data block text-[12px] text-ink-soft">#{s.number}</span>
                        </td>
                        <td className={tdClass}>
                          <span className="flex items-center gap-2.5">
                            <Avatar name={s.customerName ?? "Sem cliente"} size={30} />
                            <span className="max-w-[200px] truncate text-ink">{s.customerName ?? "Sem cliente"}</span>
                          </span>
                        </td>
                        <td className={cn(tdClass, "max-w-[240px]")}>
                          <span className="block truncate text-ink-soft">{s.items.map((i) => `${formatQuantity(i.quantity)}× ${i.description}`).join(", ")}</span>
                        </td>
                        <td className={tdClass}>
                          <StatusBadge sale={s} />
                          {s.status === "confirmed" && <span className="t-caption mt-0.5 block text-ink-soft">{[...new Set(s.payments.map((p) => paymentLabel(p.method)))].join(" + ")}</span>}
                        </td>
                        <td className={cn(tdClass, "t-data text-right text-[13px] font-medium text-ink", s.status === "canceled" && "line-through")}>{brl(s.totalCents)}</td>
                        {seeCost && <td className={cn(tdClass, "text-right text-[13px]")}>{pr && <ProfitCell profit={pr.profitCents / 100} percent={pr.percent} />}</td>}
                        <td className={cn(tdClass, "pr-5 text-right")}>
                          <button
                            onClick={(e) => (e.stopPropagation(), setDetailId(s.id))}
                            aria-label={`Abrir venda ${s.number}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-soft hover:bg-indigo/[0.07] hover:text-ink"
                          >
                            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                  </AnimatePresence>
                </tbody>
              </TableShell>
            </div>
            <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)] md:hidden">
              {shown.map((s) => (
                <li key={s.id} className={cn(s.status === "canceled" && "opacity-60")}>
                  <button onClick={() => setDetailId(s.id)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3.5 text-left">
                    <Avatar name={s.customerName ?? "Sem cliente"} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ink">{s.customerName ?? "Sem cliente"}</span>
                      <span className="t-data block text-[12px] text-ink-soft">
                        {formatDate(s.soldAt)} · #{s.number}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className={cn("t-data block text-[13px] text-ink", s.status === "canceled" && "line-through")}>{brl(s.totalCents)}</span>
                      {(() => {
                        const pr = profitOfSale(s);
                        return pr && <ProfitLine profit={pr.profitCents / 100} percent={pr.percent} label="" className="block text-[11px]" />;
                      })()}
                      <StatusBadge sale={s} className="mt-1" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {sorted.length > shown.length && (
              <p className="t-caption border-t border-[var(--line-light)] px-5 py-3 text-ink-soft">
                Mostrando as {shown.length} mais recentes de {sorted.length}. Para ver tudo, use o{" "}
                <Link href="/relatorio-vendas" className="text-indigo underline underline-offset-4">
                  Relatório de Vendas
                </Link>
                .
              </p>
            )}
          </>
        )}
      </Card>

      <SaleForm open={formOpen} onClose={() => setFormOpen(false)} initialCustomerId={initialCustomer} />
      <SaleDetail sale={detail} onClose={() => setDetailId(null)} costCents={costs.data?.get(detail?.id ?? "")} />
    </div>
  );
}

export default function SalesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SalesInner />
    </Suspense>
  );
}
