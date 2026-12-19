"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, BellRing, Boxes, HandCoins, KanbanSquare, TrendingUp, UsersRound, Wallet, type LucideIcon } from "lucide-react";
import { cashSummary, isoDay, payrollDueDate, periodOf, stockStatus, type ModuleKey } from "@evo/core";
import { useBusinessProfile, useCashSessions, useCustomers, useDashboardMetrics, useEmployees, useModules, usePayrollPayments, usePermissions, useProducts, useReceivables, useVocab } from "@evo/data";
import { dashboardWidgets, webVocab, type WidgetId } from "@/lib/business";
import { STAGE_COLUMNS } from "@/lib/stages";
import { profitPercent } from "@/lib/profit";
import { brl, cn, firstName, int } from "@/lib/format";
import { profitPct } from "@/components/ui/Profit";
import { Callout } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";

interface W {
  id: WidgetId;
  module: ModuleKey;
  icon: LucideIcon;
  title: string;
  value: string;
  sub: string;
  href: string;
  tone?: "aviso" | "ok";
}

const addDay = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** "Para o seu negócio": widgets escolhidos pelas dores do onboarding */
export function ProfileWidgets() {
  const reduce = useReducedMotion();
  const vocab = webVocab(useVocab());
  const { isOwner, can } = usePermissions();
  const { has } = useModules();
  const { data: perfil } = useBusinessProfile();
  const today = isoDay();
  const period = periodOf(today);
  const { data: products = [] } = useProducts();
  const { data: customers = [] } = useCustomers();
  const { data: receivables = [] } = useReceivables(has("sales"));
  const { data: sessions = [] } = useCashSessions();
  const { data: employees = [] } = useEmployees();
  const { data: payments = [] } = usePayrollPayments(period);
  const { data: month } = useDashboardMetrics(Number(period.slice(0, 4)), Number(period.slice(5)));

  const ids = dashboardWidgets({ pains: perfil?.pains ?? [], salesChannels: perfil?.salesChannels ?? [], teamSize: perfil?.teamSize ?? null }).filter((id) => {
    if (id === "equipe") return isOwner;
    if (id === "lucro") return can("see_costs");
    return true;
  });

  const tomorrow = addDay(today);
  const reminders = has("payroll")
    ? employees
        .filter((e) => e.active && !payments.some((p) => p.employeeId === e.id && p.status === "paid"))
        .map((e) => ({ employee: e, due: payrollDueDate(period, e.payDay) }))
        .filter((r) => r.due === today || r.due === tomorrow)
    : [];

  const build: Record<WidgetId, () => W> = {
    estoque: () => {
      const tracked = products.filter((p) => p.active && p.trackStock);
      const low = tracked.filter((p) => stockStatus(p.stock, p.minStock) !== "ok");
      return { id: "estoque", module: "stock", icon: Boxes, title: "Estoque", value: low.length ? `${low.length} abaixo do mínimo` : "Tudo em dia", sub: low.length ? low.slice(0, 2).map((p) => p.name).join(", ") : `${int(tracked.length)} ${tracked.length === 1 ? "item controlado" : "itens controlados"}`, href: "/estoque", tone: low.length ? "aviso" : "ok" };
    },
    lucro: () => {
      const total = month?.monthTotalCents ?? 0;
      const profit = month?.monthProfitCents ?? 0;
      return { id: "lucro", module: "reports", icon: TrendingUp, title: "Lucro do mês", value: brl(profit), sub: `${profitPct(profitPercent(profit, total - profit, total))} sobre ${brl(total)} vendidos`, href: "/relatorio-vendas" };
    },
    "a-receber": () => ({
      id: "a-receber",
      module: "sales",
      icon: HandCoins,
      title: "A receber",
      value: brl(receivables.reduce((s, r) => s + r.remainingCents, 0)),
      sub: receivables.length ? `${receivables.length} venda${receivables.length > 1 ? "s" : ""} esperando pagamento` : "Ninguém devendo",
      href: "/receber",
      tone: receivables.length ? "aviso" : "ok",
    }),
    funil: () => ({ id: "funil", module: "funnel", icon: KanbanSquare, title: `Funil de ${vocab.customers}`, value: `${customers.filter((c) => c.stage === "talking").length} conversando`, sub: `${customers.length} ${vocab.customers} no total · ${STAGE_COLUMNS.length} etapas`, href: "/funil" }),
    equipe: () => {
      const next = payments.filter((p) => p.status === "scheduled").sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
      const active = employees.filter((e) => e.active).length;
      const name = next && employees.find((e) => e.id === next.employeeId)?.name;
      return { id: "equipe", module: "payroll", icon: UsersRound, title: "Equipe", value: next ? brl(next.totalCents) : `${active} ${active === 1 ? "ativo" : "ativos"}`, sub: name ? `Próximo: ${firstName(name)}` : "Nenhum pagamento na agenda", href: "/equipe" };
    },
    caixa: () => {
      const open = sessions.find((s) => !s.closedAt);
      if (!open) return { id: "caixa", module: "cash", icon: Wallet, title: "Caixa", value: "Fechado", sub: "Abra para as vendas caírem sozinhas", href: "/caixa?abrir=1", tone: "aviso" };
      const s = cashSummary(open.openingCents, open.entries);
      return { id: "caixa", module: "cash", icon: Wallet, title: "Caixa aberto", value: brl(s.salesCents - s.refundsCents), sub: `Gaveta ${brl(s.expectedCashCents)}`, href: "/caixa" };
    },
  };
  const widgets = ids.map((id) => build[id]());
  if (!widgets.length) return null;

  return (
    <div className="space-y-3">
      {reminders.slice(0, 2).map((r) => (
        <Callout
          key={r.employee.id}
          tone="aviso"
          title={`${r.due === today ? "Hoje" : "Amanhã"} é dia de pagar ${firstName(r.employee.name)}. Quer que eu prepare?`}
          action={
            <Button size="sm" variant="secondary" href="/equipe" icon={<BellRing className="h-4 w-4" strokeWidth={1.75} />}>
              Preparar pagamento
            </Button>
          }
        />
      ))}
      <section aria-labelledby="pw-title">
        <h2 id="pw-title" className="t-caption mb-2 text-ink-soft">
          Para o seu negócio
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {widgets.map((w, i) => (
            <motion.div key={w.id} initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.05 }}>
              <WidgetCard w={w} allowed={has(w.module)} />
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}

function WidgetCard({ w, allowed }: { w: W; allowed: boolean }) {
  const Icon = w.icon;
  return (
    <Link
      href={allowed ? w.href : "/planos"}
      className="group flex h-full items-start gap-3 rounded-card border border-[var(--line-light)] bg-white p-4 shadow-[var(--shadow-soft-sm)] transition-[border-color,box-shadow] hover:border-[var(--line-light-hover)] hover:shadow-[var(--shadow-soft-md)]"
    >
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl", w.tone === "aviso" ? "bg-[#FFF8E5] text-aviso-ink" : "bg-lav-clara text-indigo")}>
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-caption block text-ink-soft">{w.title}</span>
        <span className="t-data block truncate text-[17px] text-ink">{allowed ? w.value : "Disponível no plano"}</span>
        <span className="t-caption block truncate text-ink-soft">{allowed ? w.sub : "Toque para ver os planos"}</span>
      </span>
      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
