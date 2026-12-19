"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Boxes, KanbanSquare, PieChart, Plus, HandCoins, Receipt, ShoppingBag, Trophy, Wallet } from "lucide-react";
import { deltaPercent, isoDay, periodKeys } from "@evo/core";
import { useAccountsPayable, useCustomerStats, useCustomers, useDashboardMetrics, useFeature, useModules, usePermissions, useProducts, usePurchasesBreakdown, useReceivables, useSales, useSalesBreakdown, useVocab } from "@evo/data";
import { useAuth } from "@/lib/store/auth";
import { useUI } from "@/lib/store/ui";
import { STAGE_COLUMNS } from "@/lib/stages";
import { usePeriod } from "@/lib/insights";
import { profitPercent } from "@/lib/profit";
import { webVocab } from "@/lib/business";
import { ProfitLine, profitPct } from "@/components/ui/Profit";
import { useCanSeeCost } from "@/lib/access";
import { MONTHS, MONTHS_SHORT, brl, capitalize, cn, firstName, greeting, int, moneyCompact, pct } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Callout, Card, CardHeader, CountUp, EmptyState, PageSkeleton, ProgressBar, Stagger, StaggerItem, Tabs, TwoTone } from "@/components/ui/primitives";
import { ToneProvider } from "@/components/ui/tone";
import { Donut, MonthBars, Sparkline } from "@/components/charts/Charts";
import { Checklist } from "@/components/features/onboarding/Checklist";
import { ProfileWidgets } from "@/components/features/dashboard/ProfileWidgets";
import { FeatureGate } from "@/components/layout/LockedModuleModal";
import { PeriodPicker } from "@/components/layout/Topbar";
import { LoadError, errorText } from "@/components/ui/LoadError";

const money = (cents: number) => brl(Math.round(cents));
const DAY = 86_400_000;

function Delta({ value, dark, suffix = "vs. mês anterior" }: { value: number | null; dark?: boolean; suffix?: string }) {
  if (value === null) return <span className={cn("t-caption", dark ? "text-lav-suave/70" : "text-ink-soft")}>Sem mês anterior para comparar</span>;
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const color = dark ? (up ? "text-sucesso" : "text-erro") : up ? "text-sucesso-ink" : "text-erro-ink";
  return (
    <span className="t-caption inline-flex items-center gap-1">
      <span className={cn("inline-flex items-center gap-0.5 font-medium", color)}>
        <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
        <span className="sr-only">{up ? "subiu" : "caiu"}</span>
        {pct(Math.abs(value))}
      </span>
      <span className={dark ? "text-lav-suave/70" : "text-ink-soft"}>{suffix}</span>
    </span>
  );
}

function Kpi({ icon, label, value, format, sub, spark, dark, sparkColor }: { icon: React.ReactNode; label: string; value: number; format: (v: number) => string; sub: React.ReactNode; spark: number[]; dark?: boolean; sparkColor?: string }) {
  return (
    <div
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-card p-5 transition-[box-shadow,border-color] duration-200",
        dark
          ? "border border-[var(--line)] bg-[linear-gradient(160deg,#0A0B1E_0%,#12143A_100%)] text-lav-clara shadow-[var(--shadow-md)]"
          : "border border-[var(--line-light)] bg-white shadow-[var(--shadow-soft-sm)] hover:border-[var(--line-light-hover)] hover:shadow-[var(--shadow-soft-md)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl", dark ? "border border-[var(--line)] bg-surface-2 text-lav-deco" : "bg-lav-clara text-indigo")}>{icon}</span>
        <div className="w-[52%] max-w-[140px]">
          <Sparkline data={spark} dark={dark} height={44} color={sparkColor ?? (dark ? "var(--brand-chart-dark)" : "var(--brand)")} />
        </div>
      </div>
      <p className={cn("mt-4 text-[14px]", dark ? "text-lav-suave" : "text-ink-soft")}>{label}</p>
      <p className="t-kpi mt-1 whitespace-nowrap">
        <CountUp value={value} format={format} />
      </p>
      <div className="mt-auto pt-2">{sub}</div>
    </div>
  );
}

/** Até 5 fatias: as quatro maiores e o resto em "Outros". Valores em reais, como o gráfico mostra. */
function toDonut(list: { name: string; totalCents: number }[]) {
  const arr = list.map((x) => ({ label: x.name, value: x.totalCents / 100 }));
  if (arr.length <= 5) return arr;
  return [...arr.slice(0, 4), { label: "Outros", value: arr.slice(4).reduce((s, x) => s + x.value, 0) }];
}

export default function DashboardPage() {
  const session = useAuth((s) => s.session);
  const dismissed = useUI((s) => s.dismissedTips);
  const dismissTip = useUI((s) => s.dismissTip);
  const { month, year, setPeriod } = usePeriod();
  const [donutBy, setDonutBy] = useState<"categoria" | "cliente">("categoria");
  const [barMetric, setBarMetric] = useState<"faturamento" | "lucro">("faturamento");
  const [now] = useState(() => Date.now());
  const seeCost = useCanSeeCost();
  const vocab = webVocab(useVocab());
  const { has } = useModules();
  const { isOwner, can } = usePermissions();
  const comContas = useFeature("contas-pagar") && isOwner;

  const { data: m, isLoading, isError, error, refetch } = useDashboardMetrics(year, month + 1);
  const { data: y } = useSalesBreakdown({ from: `${year}-01-01`, to: `${year}-12-31`, group: "month" });
  const { data: customers = [] } = useCustomers();
  const { data: stats } = useCustomerStats();
  const { data: products = [] } = useProducts();
  const { data: recent = [] } = useSales({ limit: 5 });
  const { data: receivables = [] } = useReceivables(has("sales"));
  const { data: contas = [] } = useAccountsPayable();
  const seeBuy = has("purchases") && has("reports") && seeCost && can("see_reports");
  const trendFrom = isoDay(new Date(year, month - 5, 1, 12));
  const trendTo = isoDay(new Date(year, month + 1, 0, 12));
  const { data: buy } = usePurchasesBreakdown({ from: trendFrom, to: trendTo, group: "month" }, seeBuy);

  const custGrowth = useMemo(() => Array.from({ length: 12 }, (_, i) => customers.filter((c) => new Date(c.createdAt) < new Date(year, i + 1, 1)).length), [customers, year]);
  const payTrend = useMemo(() => {
    const by = new Map((buy?.byPeriod ?? []).map((p) => [p.period, p.totalCents]));
    return periodKeys(trendFrom, trendTo, "month").map((k) => by.get(k) ?? 0);
  }, [buy, trendFrom, trendTo]);

  if (isLoading) return <PageSkeleton variant="dashboard" />;
  if (isError || !m) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const today = new Date(now);
  const ongoing = today.getMonth() === month && today.getFullYear() === year;
  // ProfitLine e os gráficos mostram reais.
  const profitOf = (total: number, profit: number | null) => ({ profit: (profit ?? 0) / 100, percent: profitPercent(profit ?? 0, total - (profit ?? 0), total) });
  const costBy = new Map((y?.byPeriod ?? []).map((p) => [Number(p.period.slice(5, 7)) - 1, p.costCents ?? 0]));
  const monthsWithSales = m.yearByMonth.filter((v) => v > 0).length;
  const open = contas.filter((c) => !c.paidAt);
  const d = {
    monthTotal: m.monthTotalCents,
    monthProfit: profitOf(m.monthTotalCents, m.monthProfitCents),
    yearProfit: profitOf(m.yearTotalCents, m.yearProfitCents),
    yearMonthlyProfit: m.yearByMonth.map((v, i) => v - (costBy.get(i) ?? 0)),
    delta: deltaPercent(m.monthTotalCents, m.prevTotalCents),
    deltaSuffix: ongoing ? `vs. 1–${today.getDate()} ${MONTHS_SHORT[(month + 11) % 12]}` : "vs. mês anterior",
    daily: m.monthByDay.map((p) => p.totalCents),
    yearMonthly: m.yearByMonth,
    yearTotal: m.yearTotalCents,
    yearAvg: monthsWithSales ? m.yearTotalCents / monthsWithSales : 0,
    active: [...(stats?.values() ?? [])].filter((s) => s.lastPurchaseAt && now - +new Date(s.lastPurchaseAt) < 90 * DAY).length,
    custGrowth,
    payable: m.payableCents,
    pendingCount: open.length,
    top: (y?.topProducts ?? []).slice(0, 5).map((p) => ({ ...p, qty: p.quantity, revenue: p.totalCents, ...profitOf(p.totalCents, p.costCents == null ? null : p.totalCents - p.costCents) })),
    catDonut: toDonut(y?.byCategory ?? []),
    custDonut: toDonut(y?.byCustomer ?? []),
    recent,
    funnel: STAGE_COLUMNS.map((s) => ({ ...s, count: customers.filter((c) => c.stage === s.id).length })),
    monthCount: m.monthCount,
  };
  const abertas = new Set(receivables.map((r) => r.saleId));

  const hello = `${greeting()}, ${firstName(session?.name ?? "")}.`;
  const lowCount = has("stock") ? (m.lowStockCount ?? 0) : 0;
  const soon = isoDay(new Date(now + 3 * DAY));
  const dueCount = open.filter((c) => c.dueOn <= soon).length;
  const tipId = `dash-${lowCount}-${dueCount}`;
  const showTip = (lowCount > 0 || dueCount > 0) && !dismissed.includes(tipId);

  const donutData = donutBy === "categoria" ? d.catDonut : d.custDonut;

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="t-tag mb-3 inline-flex rounded-[4px] border border-indigo/25 px-1.5 py-0.5 text-indigo">
              [01] {capitalize(MONTHS[month])} de {year}
            </p>
            <TwoTone first={hello} second="Veja como está o seu negócio." className="[text-wrap:balance]" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ToneProvider value="dark">
              <div className="sm:hidden">
                <PeriodPicker />
              </div>
            </ToneProvider>
            <Button variant="primary" href="/vendas?nova=1" icon={<Plus className="h-4 w-4" strokeWidth={2} />}>
              Registrar venda
            </Button>
          </div>
        </div>
      </StaggerItem>

      <AnimatePresence>
        {showTip && (
          <StaggerItem>
            <Callout
              tone="aviso"
              title={
                [lowCount > 0 && `${lowCount} produto${lowCount > 1 ? "s" : ""} com estoque baixo`, dueCount > 0 && `${dueCount} conta${dueCount > 1 ? "s" : ""} vencendo`]
                  .filter(Boolean)
                  .join(" e ")
              }
              onDismiss={() => dismissTip(tipId)}
              action={
                <>
                  {lowCount > 0 && (
                    <Button size="sm" variant="secondary" href="/estoque?aba=repor">
                      Ver produtos
                    </Button>
                  )}
                  {dueCount > 0 && (
                    <Button size="sm" variant="ghost" href={comContas ? "/pagar" : "/compras"}>
                      Ver contas a pagar
                    </Button>
                  )}
                </>
              }
            >
              Dá uma olhada antes que falte produto ou atrase um pagamento.
            </Callout>
          </StaggerItem>
        )}
      </AnimatePresence>

      <StaggerItem>
        <Checklist />
      </StaggerItem>

      <StaggerItem>
        <FeatureGate feature="dashboard-completo" title="Painel completo: lucro, estoque e caixa">
          <ProfileWidgets />
        </FeatureGate>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="kpis">
          <Kpi
            dark
            icon={<Wallet className="h-5 w-5" strokeWidth={1.75} />}
            label="Arrecadado no mês"
            value={d.monthTotal}
            format={money}
            spark={d.daily}
            sub={
              <div className="flex flex-col gap-1">
                {seeCost && d.monthCount > 0 && <ProfitLine tone="dark" profit={d.monthProfit.profit} percent={d.monthProfit.percent} className="text-[13px]" />}
                <Delta value={d.delta} dark suffix={d.deltaSuffix} />
              </div>
            }
          />
          <Kpi
            icon={<BarChart3 className="h-5 w-5" strokeWidth={1.75} />}
            label={`Arrecadado em ${year}`}
            value={d.yearTotal}
            format={money}
            spark={d.yearMonthly}
            sub={
              <div className="flex flex-col gap-1">
                {seeCost && d.yearTotal > 0 && <ProfitLine profit={d.yearProfit.profit} percent={d.yearProfit.percent} className="text-[13px]" />}
                <span className="t-caption text-ink-soft">
                  Média de <span className="t-data text-ink">{money(d.yearAvg)}</span> por mês
                </span>
              </div>
            }
          />
          <Kpi
            icon={<Boxes className="h-5 w-5" strokeWidth={1.75} />}
            label="Base de cadastros"
            value={customers.length}
            format={(v) => `${int(Math.round(v))} ${vocab.customers}`}
            spark={d.custGrowth}
            sub={
              <span className="t-caption text-ink-soft">
                <span className="t-data text-ink">{int(d.active)}</span> ativos em 90 dias · <span className="t-data text-ink">{int(products.filter((p) => p.active && !p.parentId).length)}</span> {vocab.products}
              </span>
            }
          />
          {d.payable != null ? (
            <Kpi
              icon={<Receipt className="h-5 w-5" strokeWidth={1.75} />}
              label="Contas a pagar"
              value={d.payable}
              format={money}
              spark={payTrend}
              sparkColor="#A8A3E3"
              sub={
                <span className="t-caption flex flex-col gap-1 text-ink-soft">
                  <Link href={comContas ? "/pagar" : "/compras"} className="hover:underline">
                    {d.pendingCount === 0 ? (
                      "Nenhuma conta pendente"
                    ) : (
                      <>
                        <span className="t-data text-ink">{d.pendingCount}</span> conta{d.pendingCount > 1 ? "s" : ""} pendente{d.pendingCount > 1 ? "s" : ""}
                      </>
                    )}
                  </Link>
                  <Link href="/receber" className="hover:underline">
                    A receber (fiado): <span className="t-data text-ink">{money(m.receivableCents)}</span>
                  </Link>
                </span>
              }
            />
          ) : (
            <Kpi
              icon={<HandCoins className="h-5 w-5" strokeWidth={1.75} />}
              label="A receber (fiado)"
              value={m.receivableCents}
              format={money}
              spark={d.yearMonthly}
              sub={
                <Link href="/receber" className="t-caption text-ink-soft hover:underline">
                  Ver quem ainda vai pagar
                </Link>
              }
            />
          )}
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="p-5 xl:col-span-2">
            <CardHeader
              icon={<BarChart3 className="h-[18px] w-[18px]" strokeWidth={1.75} />}
              title={barMetric === "lucro" ? "Lucro em cada mês" : "Vendas em cada mês"}
              subtitle={
                barMetric === "lucro"
                  ? `Lucro de ${year}: ${money(d.yearProfit.profit * 100)} · clique numa barra para ver o mês`
                  : `Total de ${year}: ${money(d.yearTotal)} · clique numa barra para ver o mês`
              }
              actions={
                seeCost && <Tabs
                  id="bar-metric"
                  value={barMetric}
                  onChange={setBarMetric}
                  items={[
                    { value: "faturamento", label: "Faturamento" },
                    { value: "lucro", label: "Lucro" },
                  ]}
                />
              }
            />
            <div className="mt-5">
              {d.yearTotal === 0 ? (
                <EmptyState illustration="chart" title="Nenhuma venda neste ano" description="Registre a primeira venda e o gráfico começa a se desenhar." action={<Button variant="secondary" href="/vendas?nova=1">Registrar venda</Button>} />
              ) : (
                <MonthBars
                  data={(barMetric === "lucro" ? d.yearMonthlyProfit : d.yearMonthly).map((v, i) => {
                    const rev = d.yearMonthly[i];
                    const prof = d.yearMonthlyProfit[i];
                    const cost = rev - prof;
                    return {
                      label: MONTHS_SHORT[i],
                      value: v / 100,
                      note: barMetric === "lucro" ? `Vendido ${money(rev)}` : rev > 0 && seeCost ? `Lucro ${money(prof)} · ${profitPct(profitPercent(prof, cost, rev))}` : undefined,
                    };
                  })}
                  selected={month}
                  onSelect={(i) => setPeriod(i, year)}
                  height={340}
                />
              )}
            </div>
          </Card>
          <Card className="p-5">
            <CardHeader
              icon={<PieChart className="h-[18px] w-[18px]" strokeWidth={1.75} />}
              title={donutBy === "categoria" ? "Vendas por categoria" : `Vendas por ${vocab.customer}`}
              subtitle={`Em ${year}`}
            />
            <Tabs
              id="donut"
              className="mt-4"
              value={donutBy}
              onChange={setDonutBy}
              items={[
                { value: "categoria", label: "Categoria" },
                { value: "cliente", label: vocab.Customer },
              ]}
            />
            <div className="mt-5">
              {donutData.length === 0 ? (
                <EmptyState illustration="chart" title="Sem vendas para dividir" className="py-6" />
              ) : (
                <Donut data={donutData} centerValue={moneyCompact(d.yearTotal / 100)} centerLabel="Total vendido" size={180} />
              )}
            </div>
          </Card>
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <Card className="p-5">
            <CardHeader icon={<Trophy className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={`Top 5 ${vocab.products}`} subtitle={`Em ${year}, por unidades`} actions={<Link href="/relatorio-vendas" className="inline-flex items-center gap-1 text-[14px] font-medium text-indigo hover:underline">Ver tudo <ArrowRight className="h-4 w-4" strokeWidth={1.75} /></Link>} />
            {d.top.length === 0 ? (
              <EmptyState illustration="box" title="Nenhum produto vendido ainda" className="py-8" />
            ) : (
              <ol className="mt-5 space-y-4">
                {d.top.map((p, i) => (
                  <li key={p.productId}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-baseline gap-2.5">
                        <span className="t-data w-5 shrink-0 text-[12px] text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                        <span className="truncate text-[14px] text-ink">{p.name}</span>
                      </span>
                      <span className="t-data shrink-0 text-[13px] text-ink">{int(p.qty)} un.</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 pl-[30px]">
                      <ProgressBar value={p.qty} max={d.top[0].qty} color={i === 0 ? "var(--brand)" : "var(--brand-hover)"} />
                      <span className="t-data w-[92px] shrink-0 text-right text-[12px] text-ink-soft">{money(p.revenue)}</span>
                    </div>
                    {seeCost && <div className="mt-1 pl-[30px] text-right">
                      <ProfitLine profit={p.profit} percent={p.percent} className="text-[12px]" />
                    </div>}
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card className="p-5">
            <CardHeader icon={<ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Últimas vendas" subtitle={`${d.monthCount} venda${d.monthCount === 1 ? "" : "s"} em ${MONTHS[month]}`} actions={<Link href="/vendas" className="inline-flex items-center gap-1 text-[14px] font-medium text-indigo hover:underline">Ver tudo <ArrowRight className="h-4 w-4" strokeWidth={1.75} /></Link>} />
            {d.recent.length === 0 ? (
              <EmptyState illustration="receipt" title="Nenhuma venda ainda" description="Sua primeira venda aparece aqui." className="py-8" />
            ) : (
              <ul className="mt-4 divide-y divide-[var(--line-light)]">
                {d.recent.map((s) => (
                  <li key={s.id}>
                    <Link href={s.customerId ? `/clientes/${s.customerId}` : "/vendas"} className="-mx-2 flex items-center gap-3 rounded-ctl px-2 py-2.5 transition-colors hover:bg-lav-clara/60">
                      <Avatar name={(s.customerName ?? "Venda de balcão")} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] text-ink">{(s.customerName ?? "Venda de balcão")}</span>
                        <span className="t-data block text-[12px] text-ink-soft">#{s.number}</span>
                      </span>
                      <span className="t-data text-[13px] text-ink">{money(s.totalCents)}</span>
                      {s.status === "canceled" ? <Badge tone="erro">Cancelada</Badge> : <Badge tone={abertas.has(s.id) ? "aviso" : "sucesso"}>{abertas.has(s.id) ? "A receber" : "Recebida"}</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5 lg:col-span-2 xl:col-span-1">
            <CardHeader icon={<KanbanSquare className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Funil em resumo" subtitle={`${customers.length} ${vocab.customers} no total`} actions={<Link href="/funil" className="inline-flex items-center gap-1 text-[14px] font-medium text-indigo hover:underline">Abrir funil <ArrowRight className="h-4 w-4" strokeWidth={1.75} /></Link>} />
            <ul className="mt-5 space-y-3">
              {d.funnel.map((s) => (
                <li key={s.id}>
                  <Link href="/funil" className="block rounded-[14px] border border-[var(--line-light)] p-3.5 transition-colors hover:border-[var(--line-light-hover)] hover:bg-[#f7f8ff]">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2.5 text-[14px] text-ink">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
                        {s.label}
                      </span>
                      <span className="t-data text-[15px] text-ink">{s.count}</span>
                    </div>
                    <ProgressBar value={s.count} max={customers.length || 1} className="mt-2.5" color={s.color} />
                  </Link>
                </li>
              ))}
            </ul>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="t-caption mt-4 text-ink-soft">
              Arraste os cartões no funil para atualizar a etapa de cada {vocab.customer}.
            </motion.p>
          </Card>
        </div>
      </StaggerItem>
    </Stagger>
  );
}
