"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ChevronDown, FileText, Mail, MapPin, MessageCircle, Pencil, Phone, Plus, ShoppingBag } from "lucide-react";
import { useCustomer, stageLabel, stageTone } from "@/lib/store/customers";
import { useSales } from "@/lib/store/sales";
import { dateBR, dateShort, int, money, relativeDays, whatsappLink, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card, CardHeader, CountUp, EmptyState, PageSkeleton, SectionTag, Stagger, StaggerItem, TwoTone, useSimulatedLoading } from "@/components/ui/primitives";
import { CustomerForm } from "@/components/features/customers/CustomerForm";
import type { Sale } from "@/lib/types";
import { ProfitCell, ProfitLine, profitPct } from "@/components/ui/Profit";
import { sumProfit, sumSalesProfit } from "@/lib/profit";

function Info({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value?: string; mono?: boolean }) {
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

function SaleRow({ sale, defaultOpen }: { sale: Sale; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const units = sale.items.reduce((s, i) => s + i.qty, 0);
  const sp = sumProfit(sale.items);
  return (
    <li className="overflow-hidden rounded-[14px] border border-[var(--line-light)] transition-colors hover:border-[var(--line-light-hover)]">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 px-4 py-3.5 text-left focus-ring-inset">
        <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-ctl bg-lav-clara text-indigo">
          <span className="t-data text-[11px] leading-3">{dateShort(sale.date).split(" ")[1]}</span>
          <span className="text-[15px] font-semibold leading-4">{dateShort(sale.date).split(" ")[0]}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] text-ink">
            Venda <span className="t-data">#{sale.code}</span>
          </span>
          <span className="t-caption block text-ink-soft">
            {dateBR(sale.date)} · {sale.items.length} {sale.items.length === 1 ? "item" : "itens"} · <span className="t-data">{int(units)} un.</span>
          </span>
        </span>
        <Badge tone={sale.status === "recebida" ? "sucesso" : "aviso"} className="hidden sm:inline-flex">
          {sale.status === "recebida" ? "Recebida" : "A receber"}
        </Badge>
        <span className="flex flex-col items-end">
          <span className="t-data text-[14px] font-medium text-ink">{money(sale.total)}</span>
          <ProfitLine profit={sp.profit} percent={sp.percent} label="" className="text-[11px]" />
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-ink-soft">
          <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
            <div className="scroll-thin overflow-x-auto border-t border-[var(--line-light)] bg-[#fafbff] px-4 pb-3">
              <table className="w-full min-w-[480px] text-[14px]">
                <thead>
                  <tr className="text-[12px] text-ink-soft">
                    <th scope="col" className="py-2.5 text-left font-normal">Produto</th>
                    <th scope="col" className="py-2.5 text-right font-normal">Qtd.</th>
                    <th scope="col" className="py-2.5 text-right font-normal">Preço unit.</th>
                    <th scope="col" className="py-2.5 text-right font-normal">Subtotal</th>
                    <th scope="col" className="py-2.5 text-right font-normal">Lucro</th>
                  </tr>
                </thead>
                <tbody>
                  {sale.items.map((it, i) => (
                    <tr key={i} className="border-t border-[var(--line-light)]">
                      <td className="py-2 pr-3 text-ink">{it.name}</td>
                      <td className="t-data py-2 text-right text-[13px] text-ink">{int(it.qty)} un.</td>
                      <td className="t-data py-2 text-right text-[13px] text-ink">{money(it.unitPrice)}</td>
                      <td className="t-data py-2 text-right text-[13px] text-ink">{money(it.qty * it.unitPrice)}</td>
                      <td className="py-2 pl-3 text-right text-[13px]">
                        {(() => {
                          const p = sumProfit([it]);
                          return <ProfitCell profit={p.profit} percent={p.percent} />;
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-indigo/20">
                    <td colSpan={3} className="pt-2.5 text-right text-[13px] text-ink-soft">
                      Total
                    </td>
                    <td className="t-data pt-2.5 text-right text-[14px] font-medium text-ink">{money(sale.total)}</td>
                    <td className="pt-2.5 pl-3 text-right text-[13px]">
                      <ProfitCell profit={sp.profit} percent={sp.percent} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export default function CustomerPage() {
  const { id } = useParams<{ id: string }>();
  const loading = useSimulatedLoading();
  const customer = useCustomer(id);
  const allSales = useSales();
  const [editOpen, setEditOpen] = useState(false);
  const sales = useMemo(() => allSales.filter((s) => s.customerId === id).sort((a, b) => b.date.localeCompare(a.date)), [allSales, id]);
  const total = sales.reduce((s, x) => s + x.total, 0);
  const profit = useMemo(() => sumSalesProfit(sales), [sales]);

  if (loading) return <PageSkeleton />;
  if (!customer)
    return (
      <EmptyState
        illustration="people"
        title="Não achei esse cliente"
        description="Ele pode ter sido excluído. Volte para a lista e procure de novo."
        action={<Button variant="secondary" href="/clientes" icon={<ArrowLeft className="h-4 w-4" />}>Voltar para clientes</Button>}
      />
    );

  const address = [customer.street && `${customer.street}${customer.number ? `, ${customer.number}` : ""}`, customer.district, customer.city, customer.cep].filter(Boolean).join(" · ");

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <Link href="/clientes" className="inline-flex items-center gap-1.5 rounded-ctl text-[14px] text-ink-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} /> Clientes
        </Link>
        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={customer.name} size={64} className="hidden sm:inline-flex" />
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <SectionTag>Cliente</SectionTag>
                <Badge tone={stageTone(customer.stage)} dot>
                  {stageLabel(customer.stage)}
                </Badge>
              </div>
              <TwoTone first={`${customer.name}.`} second={customer.city || undefined} className="[text-wrap:balance]" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setEditOpen(true)}>
              Editar
            </Button>
            {customer.phone && (
              <Button variant="secondary" href={whatsappLink(customer.phone, `Olá, ${customer.name.split(" ")[0]}!`)} external icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}>
                WhatsApp
              </Button>
            )}
            <Button variant="primary" href={`/vendas?nova=1&cliente=${customer.id}`} icon={<Plus className="h-4 w-4" strokeWidth={2} />}>
              Registrar venda
            </Button>
          </div>
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Compras",
              value: sales.length,
              fmt: (v: number) => int(Math.round(v)),
              sub: sales.length ? (
                <span className="t-caption text-ink-soft">
                  Ticket médio <span className="t-data text-ink">{money(total / sales.length)}</span>
                </span>
              ) : null,
            },
            { label: "Total gasto", value: total, fmt: money, sub: sales.length ? <ProfitLine profit={profit.profit} percent={profit.percent} className="text-[13px]" /> : null },
            {
              label: "Lucro gerado",
              value: profit.profit,
              fmt: money,
              sub: sales.length ? <span className="t-data text-[13px] text-ink-soft">{profitPct(profit.percent)} sobre o custo</span> : null,
            },
          ].map((k) => (
            <Card key={k.label} className="p-5">
              <p className="text-[14px] text-ink-soft">{k.label}</p>
              <p className="t-kpi mt-1">
                <CountUp value={k.value} format={k.fmt} />
              </p>
              {k.sub && <div className="mt-1">{k.sub}</div>}
            </Card>
          ))}
          <Card className="p-5">
            <p className="text-[14px] text-ink-soft">Última compra</p>
            <p className="t-kpi mt-1">{sales[0] ? relativeDays(sales[0].date) : "—"}</p>
          </Card>
        </div>
      </StaggerItem>

      <div className="grid gap-4 xl:grid-cols-3">
        <StaggerItem className="space-y-4">
          <Card className="p-5">
            <CardHeader title="Contato" />
            <div className="mt-2 divide-y divide-[var(--line-light)]">
              <Info icon={<Phone className="h-4 w-4" strokeWidth={1.75} />} label="Telefone" value={customer.phone} mono />
              <Info icon={<Mail className="h-4 w-4" strokeWidth={1.75} />} label="E-mail" value={customer.email} />
              <Info icon={<FileText className="h-4 w-4" strokeWidth={1.75} />} label={customer.cnpj ? "CNPJ" : "CPF"} value={customer.cnpj || customer.cpf} mono />
            </div>
          </Card>
          <Card className="p-5">
            <CardHeader title="Endereço" />
            <div className="mt-2">
              <Info icon={<MapPin className="h-4 w-4" strokeWidth={1.75} />} label="Entrega" value={address} />
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem className="xl:col-span-2">
          <Card className="p-5">
            <CardHeader icon={<ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Histórico de compras" subtitle={sales.length ? `${sales.length} venda${sales.length > 1 ? "s" : ""}, da mais recente para a mais antiga` : undefined} />
            {sales.length === 0 ? (
              <EmptyState
                illustration="receipt"
                title="Nenhuma compra ainda"
                description="Quando você registrar uma venda para este cliente, ela aparece aqui com itens e preços."
                action={<Button variant="secondary" href={`/vendas?nova=1&cliente=${customer.id}`}>Registrar venda</Button>}
              />
            ) : (
              <ul className="mt-5 space-y-2.5">
                {sales.map((s, i) => (
                  <SaleRow key={s.id} sale={s} defaultOpen={i === 0} />
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>
      </div>

      <CustomerForm open={editOpen} onClose={() => setEditOpen(false)} customer={customer} />
    </Stagger>
  );
}
