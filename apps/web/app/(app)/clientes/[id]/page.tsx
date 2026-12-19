"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Cake, ChevronDown, FileText, Mail, MapPin, MessageCircle, NotebookPen, Pencil, Phone, Plus, ShoppingBag } from "lucide-react";
import { customerIndicators, formatAddress, formatDate, formatDocument, formatQuantity, mascararTelefone, paymentLabel, whatsappLink, profitOf } from "@evo/core";
import { useCustomer, useCustomerTopProducts, useModules, usePermissions, useSaleCosts, useSales, type Sale } from "@evo/data";
import { brl, cn, relativeDays } from "@/lib/format";
import { stageLabel, stageTone } from "@/lib/stages";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card, CardHeader, CountUp, EmptyState, PageSkeleton, SectionTag, Skeleton, Stagger, StaggerItem, TwoTone } from "@/components/ui/primitives";
import { CustomerReminders } from "@/components/features/charges/CustomerReminders";
import { CustomerForm } from "@/components/features/customers/CustomerForm";
import { CustomerNotes } from "@/components/features/customers/CustomerNotes";
import { CustomerPendencies } from "@/components/features/customers/CustomerPendencies";
import { ProfitLine, profitPct } from "@/components/ui/Profit";
import { LoadError } from "@/components/ui/LoadError";

function Info({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value?: string | null; mono?: boolean }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 text-ink-soft">{icon}</span>
      <div className="min-w-0">
        <p className="t-caption text-ink-soft">{label}</p>
        <p className={cn("break-words text-[15px] text-ink", mono && "t-data text-[14px]", !value && "text-ink-soft")}>{value || "Não informado"}</p>
      </div>
    </div>
  );
}

function TopProducts({ customerId }: { customerId: string }) {
  const { data = [] } = useCustomerTopProducts(customerId);
  if (data.length === 0) return null;
  return (
    <Card className="p-5">
      <CardHeader title="Mais comprados" subtitle="Por quantidade" />
      <ol className="mt-3 divide-y divide-[var(--line-light)]">
        {data.map((p) => (
          <li key={p.productId} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
            <span className="truncate text-ink">{p.name}</span>
            <span className="t-data shrink-0 text-ink-soft">{formatQuantity(p.quantity, "un")}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function SaleRow({ sale, defaultOpen, costCents }: { sale: Sale; defaultOpen: boolean; costCents?: number }) {
  const [open, setOpen] = useState(defaultOpen);
  const canceled = sale.status === "canceled";
  const pr = costCents != null ? profitOf(sale.totalCents, costCents) : null;
  const owing = sale.payments.some((p) => p.method === "store_credit" && !p.paidAt);
  const [dia, mes] = formatDate(sale.soldAt).split("/");
  return (
    <li className={cn("overflow-hidden rounded-[14px] border border-[var(--line-light)] transition-colors hover:border-[var(--line-light-hover)]", canceled && "opacity-70")}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 px-4 py-3.5 text-left focus-ring-inset">
        <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-ctl bg-lav-clara text-indigo">
          <span className="t-data text-[11px] leading-3">{mes}</span>
          <span className="text-[15px] font-semibold leading-4">{dia}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] text-ink">
            Venda <span className="t-data">#{sale.number}</span>
          </span>
          <span className="t-caption block text-ink-soft">
            {formatDate(sale.soldAt)} · {sale.items.length} {sale.items.length === 1 ? "item" : "itens"} · {sale.payments.map((p) => paymentLabel(p.method)).join(" + ") || "sem pagamento"}
          </span>
        </span>
        {canceled ? (
          <Badge tone="neutral">Cancelada</Badge>
        ) : (
          <Badge tone={owing ? "aviso" : "sucesso"} className="hidden sm:inline-flex">
            {owing ? "A receber" : "Recebida"}
          </Badge>
        )}
        <span className="flex flex-col items-end">
          <span className={cn("t-data text-[14px] font-medium text-ink", canceled && "line-through")}>{brl(sale.totalCents)}</span>
          {pr && !canceled && <ProfitLine profit={pr.profitCents / 100} percent={pr.percent} label="" className="text-[11px]" />}
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-ink-soft">
          <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
            <div className="scroll-thin overflow-x-auto border-t border-[var(--line-light)] bg-[#fafbff] px-4 pb-3">
              <table className="w-full min-w-[420px] text-[14px]">
                <thead>
                  <tr className="text-[12px] text-ink-soft">
                    <th scope="col" className="py-2.5 text-left font-normal">
                      Item
                    </th>
                    <th scope="col" className="py-2.5 text-right font-normal">
                      Qtd.
                    </th>
                    <th scope="col" className="py-2.5 text-right font-normal">
                      Preço unit.
                    </th>
                    <th scope="col" className="py-2.5 text-right font-normal">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sale.items.map((it) => (
                    <tr key={it.id} className="border-t border-[var(--line-light)]">
                      <td className="py-2 pr-3 text-ink">{it.description}</td>
                      <td className="t-data py-2 text-right text-[13px] text-ink">{formatQuantity(it.quantity, it.unit)}</td>
                      <td className="t-data py-2 text-right text-[13px] text-ink">{brl(it.unitPriceCents)}</td>
                      <td className="t-data py-2 text-right text-[13px] text-ink">{brl(it.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-indigo/20">
                    <td colSpan={3} className="pt-2.5 text-right text-[13px] text-ink-soft">
                      Total
                    </td>
                    <td className="t-data pt-2.5 text-right text-[14px] font-medium text-ink">{brl(sale.totalCents)}</td>
                  </tr>
                </tfoot>
              </table>
              {canceled && <p className="t-caption pt-2 text-erro-ink">Cancelada: {sale.cancelReason}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export default function CustomerPage() {
  const { id } = useParams<{ id: string }>();
  const { has } = useModules();
  const history = has("customer_history") && has("sales");
  const { can } = usePermissions();
  const customer = useCustomer(id);
  const salesQ = useSales({ customerId: history ? id : null, limit: 500 });
  const sales = useMemo(() => (history ? (salesQ.data ?? []) : []), [history, salesQ.data]);
  const costs = useSaleCosts(can("see_costs") ? sales.map((s) => s.id) : []);
  const [editOpen, setEditOpen] = useState(false);
  const ind = useMemo(() => customerIndicators(sales), [sales]);
  const profit = useMemo(() => {
    if (!costs.data) return null;
    const ok = sales.filter((s) => s.status === "confirmed");
    return profitOf(
      ok.reduce((s, x) => s + x.totalCents, 0),
      ok.reduce((s, x) => s + (costs.data.get(x.id) ?? 0), 0),
    );
  }, [sales, costs.data]);

  if (customer.isLoading) return <PageSkeleton />;
  if (customer.isError) return <LoadError message="Não deu para carregar o cliente." onRetry={() => void customer.refetch()} />;
  const c = customer.data;
  if (!c)
    return (
      <EmptyState
        illustration="people"
        title="Não achei esse cliente"
        description="Ele pode ter sido excluído. Volte para a lista e procure de novo."
        action={
          <Button variant="secondary" href="/clientes" icon={<ArrowLeft className="h-4 w-4" />}>
            Voltar para clientes
          </Button>
        }
      />
    );

  const wa = whatsappLink(c.phone, `Olá, ${c.name.split(" ")[0]}!`);
  const canSell = has("sales");

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <Link href="/clientes" className="inline-flex items-center gap-1.5 rounded-ctl text-[14px] text-ink-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} /> Clientes
        </Link>
        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={c.name} size={64} className="hidden sm:inline-flex" />
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <SectionTag>Cliente</SectionTag>
                {has("funnel") && (
                  <Badge tone={stageTone(c.stage)} dot>
                    {stageLabel(c.stage)}
                  </Badge>
                )}
                {!c.active && <Badge tone="neutral">Inativo</Badge>}
                {c.tags.map((t) => (
                  <Badge key={t} tone="neutral">
                    {t}
                  </Badge>
                ))}
              </div>
              <TwoTone first={`${c.name}.`} second={c.address.city || undefined} className="[text-wrap:balance]" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setEditOpen(true)}>
              Editar
            </Button>
            {wa && (
              <Button variant="secondary" href={wa} external icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}>
                WhatsApp
              </Button>
            )}
            {canSell && c.active && (
              <Button variant="primary" href={`/vendas?nova=1&cliente=${c.id}`} icon={<Plus className="h-4 w-4" strokeWidth={2} />}>
                Registrar venda
              </Button>
            )}
          </div>
        </div>
      </StaggerItem>

      {history && (
        <StaggerItem>
          {salesQ.isLoading ? (
            <Skeleton className="h-28 w-full" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Card className="p-5">
                <p className="text-[14px] text-ink-soft">Compras</p>
                <p className="t-kpi mt-1">
                  <CountUp value={ind.purchases} />
                </p>
                {profit && ind.purchases > 0 && (
                  <p className="t-caption mt-1 text-ink-soft">
                    Ticket médio <span className="t-data text-ink">{brl(ind.avgTicketCents)}</span>
                  </p>
                )}
              </Card>
              <Card className="p-5">
                <p className="text-[14px] text-ink-soft">Total gasto</p>
                <p className="t-kpi mt-1">
                  <CountUp value={ind.totalCents} format={brl} />
                </p>
                {profit && ind.purchases > 0 && <ProfitLine profit={profit.profitCents / 100} percent={profit.percent} className="mt-1 text-[13px]" />}
              </Card>
              <Card className="p-5">
                <p className="text-[14px] text-ink-soft">{profit ? "Lucro gerado" : "Ticket médio"}</p>
                <p className="t-kpi mt-1">
                  <CountUp value={profit ? profit.profitCents : ind.avgTicketCents} format={brl} />
                </p>
                {profit && ind.purchases > 0 && <p className="t-data mt-1 text-[13px] text-ink-soft">{profitPct(profit.percent)} sobre o vendido</p>}
              </Card>
              <Card className="p-5">
                <p className="text-[14px] text-ink-soft">Última compra</p>
                <p className="t-kpi mt-1">{ind.lastPurchaseAt ? relativeDays(ind.lastPurchaseAt) : "—"}</p>
                {ind.lastPurchaseAt && <p className="t-caption text-ink-soft">{formatDate(ind.lastPurchaseAt)}</p>}
              </Card>
            </div>
          )}
        </StaggerItem>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <StaggerItem className="space-y-4">
          <Card className="p-5">
            <CardHeader title="Contato" />
            <div className="mt-2 divide-y divide-[var(--line-light)]">
              <Info icon={<Phone className="h-4 w-4" strokeWidth={1.75} />} label="Telefone" value={c.phone ? mascararTelefone(c.phone) : null} mono />
              <Info icon={<Mail className="h-4 w-4" strokeWidth={1.75} />} label="E-mail" value={c.email} />
              <Info icon={<FileText className="h-4 w-4" strokeWidth={1.75} />} label="CPF ou CNPJ" value={formatDocument(c.document)} mono />
              <Info icon={<Cake className="h-4 w-4" strokeWidth={1.75} />} label="Aniversário" value={c.birthday ? formatDate(c.birthday).slice(0, 5) : null} />
            </div>
          </Card>
          <Card className="p-5">
            <CardHeader title="Endereço" />
            <div className="mt-2">
              <Info icon={<MapPin className="h-4 w-4" strokeWidth={1.75} />} label="Endereço" value={formatAddress(c.address)} />
            </div>
          </Card>
          <CustomerPendencies customerId={c.id} />
          <CustomerReminders customerId={c.id} paused={c.remindersPaused} />
          {history && <TopProducts customerId={c.id} />}
          {c.notes && (
            <Card className="p-5">
              <CardHeader title="Anotações" />
              <div className="mt-2">
                <Info icon={<NotebookPen className="h-4 w-4" strokeWidth={1.75} />} label="Sobre o cliente" value={c.notes} />
              </div>
            </Card>
          )}
        </StaggerItem>

        {history && (
          <StaggerItem className="space-y-4 xl:col-span-2">
            <CustomerNotes customerId={c.id} canWrite />
            <Card className="p-5">
              <CardHeader
                icon={<ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                title="Histórico de compras"
                subtitle={sales.length ? `${sales.length} venda${sales.length > 1 ? "s" : ""}, da mais recente para a mais antiga` : undefined}
              />
              {salesQ.isLoading ? (
                <Skeleton className="mt-5 h-40 w-full" />
              ) : salesQ.isError ? (
                <LoadError onRetry={() => void salesQ.refetch()} />
              ) : sales.length === 0 ? (
                <EmptyState
                  illustration="receipt"
                  title="Nenhuma compra ainda"
                  description="Quando você registrar uma venda para este cliente, ela aparece aqui com itens e preços."
                  action={
                    canSell && (
                      <Button variant="secondary" href={`/vendas?nova=1&cliente=${c.id}`}>
                        Registrar venda
                      </Button>
                    )
                  }
                />
              ) : (
                <ul className="mt-5 space-y-2.5">
                  {sales.map((s, i) => (
                    <SaleRow key={s.id} sale={s} defaultOpen={i === 0} costCents={costs.data?.get(s.id)} />
                  ))}
                </ul>
              )}
            </Card>
          </StaggerItem>
        )}
      </div>

      <CustomerForm open={editOpen} onClose={() => setEditOpen(false)} customer={c} />
    </Stagger>
  );
}
