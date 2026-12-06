"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Boxes, KanbanSquare, PieChart, Plus, Receipt, ShoppingBag, Trophy, Wallet } from "lucide-react";
import { useDB } from "@/lib/store/db";
import { useAuth } from "@/lib/store/auth";
import { useUI } from "@/lib/store/ui";
import { STAGES } from "@/lib/store/customers";
import { LOW_STOCK } from "@/lib/store/products";
import { dailyTotals, inMonth, monthlyProfit, monthlyTotals, sumSales, useAlerts, usePeriod } from "@/lib/insights";
import { profitPercent, sumSalesProfit } from "@/lib/profit";
import { ProfitLine, profitPct } from "@/components/ui/Profit";
import { MONTHS, MONTHS_SHORT, capitalize, firstName, greeting, int, money, moneyCompact, pct, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Callout, Card, CardHeader, CountUp, EmptyState, PageSkeleton, ProgressBar, Stagger, StaggerItem, Tabs, TwoTone, useSimulatedLoading } from "@/components/ui/primitives";
import { ToneProvider } from "@/components/ui/tone";
import { Donut, MonthBars, Sparkline } from "@/components/charts/Charts";
import { Checklist } from "@/components/features/onboarding/Checklist";
import { PeriodPicker } from "@/components/layout/Topbar";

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
          <Sparkline data={spark} dark={dark} height={44} color={sparkColor ?? (dark ? "#A39FFF" : "#5F63F2")} />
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

export default function DashboardPage() {
  const loading = useSimulatedLoading(420);
  const session = useAuth((s) => s.session);
  const sales = useDB((s) => s.sales);
  const customers = useDB((s) => s.customers);
  const products = useDB((s) => s.products);
  const purchases = useDB((s) => s.purchases);
  const dismissed = useUI((s) => s.dismissedTips);
  const dismissTip = useUI((s) => s.dismissTip);
  const { month, year, setPeriod } = usePeriod();
  const alerts = useAlerts();
  const [donutBy, setDonutBy] = useState<"categoria" | "cliente">("categoria");
  const [barMetric, setBarMetric] = useState<"faturamento" | "lucro">("faturamento");

  const d = useMemo(() => {
    const monthSales = sales.filter((s) => inMonth(s.date, month, year));
    const pm = month === 0 ? 11 : month - 1;
    const py = month === 0 ? year - 1 : year;
    // Mês em andamento: compara com o mesmo período do mês anterior (1 até o dia de hoje)
    const today = new Date();
    const ongoing = today.getMonth() === month && today.getFullYear() === year;
    const prevSales = sales.filter((s) => inMonth(s.date, pm, py) && (!ongoing || new Date(s.date).getDate() <= today.getDate()));
    const deltaSuffix = ongoing ? `vs. 1–${today.getDate()} ${MONTHS_SHORT[pm]}` : "vs. mês anterior";
    const monthTotal = sumSales(monthSales);
    const prevTotal = sumSales(prevSales);
    const yearMonthly = monthlyTotals(sales, year);
    const yearMonthlyProfit = monthlyProfit(sales, year);
    const yearTotal = yearMonthly.reduce((a, b) => a + b, 0);
    const monthsWithSales = yearMonthly.filter((v) => v > 0).length;

    const cutoff = new Date(year, month + 1, 0).getTime();
    const ninety = cutoff - 90 * 86_400_000;
    const active = new Set(sales.filter((s) => +new Date(s.date) > ninety && +new Date(s.date) <= cutoff).map((s) => s.customerId)).size;
    const custGrowth = Array.from({ length: 12 }, (_, i) => customers.filter((c) => new Date(c.createdAt) <= new Date(year, i + 1, 0)).length);

    const pending = purchases.filter((p) => p.status === "pendente");
    const payable = pending.reduce((s, p) => s + p.total, 0);
    const payTrend = Array.from({ length: 6 }, (_, k) => {
      const m = new Date(year, month - 5 + k, 1);
      return purchases.filter((p) => inMonth(p.date, m.getMonth(), m.getFullYear())).reduce((s, p) => s + p.total, 0);
    });

    // Top 5 por unidades no ano selecionado
    const yearSales = sales.filter((s) => new Date(s.date).getFullYear() === year);
    const byProduct = new Map<string, { name: string; qty: number; revenue: number; cost: number }>();
    const byCategory = new Map<string, number>();
    const byCustomer = new Map<string, number>();
    for (const s of yearSales) {
      byCustomer.set(s.customerId, (byCustomer.get(s.customerId) ?? 0) + s.total);
      for (const it of s.items) {
        const cur = byProduct.get(it.productId) ?? { name: it.name, qty: 0, revenue: 0, cost: 0 };
        cur.qty += it.qty;
        cur.revenue += it.qty * it.unitPrice;
        cur.cost += it.qty * (it.unitCost ?? 0);
        byProduct.set(it.productId, cur);
        const cat = products.find((p) => p.id === it.productId)?.category ?? "Outros";
        byCategory.set(cat, (byCategory.get(cat) ?? 0) + it.qty * it.unitPrice);
      }
    }
    const top = [...byProduct.values()]
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)
      .map((p) => ({ ...p, profit: p.revenue - p.cost, percent: profitPercent(p.revenue - p.cost, p.cost, p.revenue) }));
    const toDonut = (m: Map<string, number>, label: (k: string) => string) => {
      const arr = [...m.entries()].map(([k, v]) => ({ label: label(k), value: v })).sort((a, b) => b.value - a.value);
      if (arr.length <= 5) return arr;
      const rest = arr.slice(4).reduce((s, x) => s + x.value, 0);
      return [...arr.slice(0, 4), { label: "Outros", value: rest }];
    };
    const catDonut = toDonut(byCategory, (k) => k);
    const custDonut = toDonut(byCustomer, (k) => customers.find((c) => c.id === k)?.name ?? "Cliente excluído");

    const recent = [...sales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    const funnel = STAGES.map((s) => ({ ...s, count: customers.filter((c) => c.stage === s.id).length }));

    return {
      monthTotal,
      monthProfit: sumSalesProfit(monthSales),
      yearProfit: sumSalesProfit(yearSales),
      yearMonthlyProfit,
      delta: prevTotal > 0 ? ((monthTotal - prevTotal) / prevTotal) * 100 : null,
      daily: dailyTotals(sales, month, year),
      yearMonthly,
      yearTotal,
      yearAvg: monthsWithSales ? yearTotal / monthsWithSales : 0,
      deltaSuffix,
      active,
      custGrowth,
      payable,
      pendingCount: pending.length,
      payTrend,
      top,
      catDonut,
      custDonut,
      yearSalesTotal: sumSales(yearSales),
      recent,
      funnel,
      monthCount: monthSales.length,
    };
  }, [sales, customers, products, purchases, month, year]);

  const hello = `${greeting()}, ${firstName(session?.name ?? "")}.`;
  const lowCount = products.filter((p) => p.stock <= LOW_STOCK).length;
  const dueAlerts = alerts.filter((a) => a.id.startsWith("due-"));
  const tipId = `dash-${lowCount}-${dueAlerts.length}`;
  const showTip = (lowCount > 0 || dueAlerts.length > 0) && !dismissed.includes(tipId);

  if (loading) return <PageSkeleton variant="dashboard" />;

  const donutData = donutBy === "categoria" ? d.catDonut : d.custDonut;
  const custName = (id: string) => customers.find((c) => c.id === id)?.name ?? "Cliente excluído";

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
                [lowCount > 0 && `${lowCount} produto${lowCount > 1 ? "s" : ""} com estoque baixo`, dueAlerts.length > 0 && `${dueAlerts.length} conta${dueAlerts.length > 1 ? "s" : ""} vencendo`]
                  .filter(Boolean)
                  .join(" e ")
              }
              onDismiss={() => dismissTip(tipId)}
              action={
                <>
                  {lowCount > 0 && (
                    <Button size="sm" variant="secondary" href="/produtos?filtro=baixo">
                      Ver produtos
                    </Button>
                  )}
                  {dueAlerts.length > 0 && (
                    <Button size="sm" variant="ghost" href="/compras">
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
                {d.monthCount > 0 && <ProfitLine tone="dark" profit={d.monthProfit.profit} percent={d.monthProfit.percent} className="text-[13px]" />}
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
                {d.yearTotal > 0 && <ProfitLine profit={d.yearProfit.profit} percent={d.yearProfit.percent} className="text-[13px]" />}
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
            format={(v) => `${int(Math.round(v))} clientes`}
            spark={d.custGrowth}
            sub={
              <span className="t-caption text-ink-soft">
                <span className="t-data text-ink">{int(d.active)}</span> ativos em 90 dias · <span className="t-data text-ink">{int(products.length)}</span> produtos
              </span>
            }
          />
          <Kpi
            icon={<Receipt className="h-5 w-5" strokeWidth={1.75} />}
            label="Contas a pagar"
            value={d.payable}
            format={money}
            spark={d.payTrend}
            sparkColor="#A8A3E3"
            sub={
              <span className="t-caption text-ink-soft">
                {d.pendingCount === 0 ? (
                  "Nenhuma compra pendente"
                ) : (
                  <>
                    <span className="t-data text-ink">{d.pendingCount}</span> compra{d.pendingCount > 1 ? "s" : ""} pendente{d.pendingCount > 1 ? "s" : ""}
                  </>
                )}
              </span>
            }
          />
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
                  ? `Lucro de ${year}: ${money(d.yearProfit.profit)} · clique numa barra para ver o mês`
                  : `Total de ${year}: ${money(d.yearTotal)} · clique numa barra para ver o mês`
              }
              actions={
                <Tabs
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
                      value: v,
                      note: barMetric === "lucro" ? `Vendido ${money(rev)}` : rev > 0 ? `Lucro ${money(prof)} · ${profitPct(profitPercent(prof, cost, rev))}` : undefined,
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
              title={donutBy === "categoria" ? "Vendas por categoria" : "Vendas por cliente"}
              subtitle={`Em ${year}`}
            />
            <Tabs
              id="donut"
              className="mt-4"
              value={donutBy}
              onChange={setDonutBy}
              items={[
                { value: "categoria", label: "Categoria" },
                { value: "cliente", label: "Cliente" },
              ]}
            />
            <div className="mt-5">
              {donutData.length === 0 ? (
                <EmptyState illustration="chart" title="Sem vendas para dividir" className="py-6" />
              ) : (
                <Donut data={donutData} centerValue={moneyCompact(d.yearSalesTotal)} centerLabel="Total vendido" size={180} />
              )}
            </div>
          </Card>
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <Card className="p-5">
            <CardHeader icon={<Trophy className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Top 5 produtos" subtitle={`Em ${year}, por unidades`} actions={<Link href="/relatorio-vendas" className="inline-flex items-center gap-1 text-[14px] font-medium text-indigo hover:underline">Ver tudo <ArrowRight className="h-4 w-4" strokeWidth={1.75} /></Link>} />
            {d.top.length === 0 ? (
              <EmptyState illustration="box" title="Nenhum produto vendido ainda" className="py-8" />
            ) : (
              <ol className="mt-5 space-y-4">
                {d.top.map((p, i) => (
                  <li key={p.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-baseline gap-2.5">
                        <span className="t-data w-5 shrink-0 text-[12px] text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                        <span className="truncate text-[14px] text-ink">{p.name}</span>
                      </span>
                      <span className="t-data shrink-0 text-[13px] text-ink">{int(p.qty)} un.</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 pl-[30px]">
                      <ProgressBar value={p.qty} max={d.top[0].qty} color={i === 0 ? "#5F63F2" : "#A8A3E3"} />
                      <span className="t-data w-[92px] shrink-0 text-right text-[12px] text-ink-soft">{money(p.revenue)}</span>
                    </div>
                    <div className="mt-1 pl-[30px] text-right">
                      <ProfitLine profit={p.profit} percent={p.percent} className="text-[12px]" />
                    </div>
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
                    <Link href={`/clientes/${s.customerId}`} className="-mx-2 flex items-center gap-3 rounded-ctl px-2 py-2.5 transition-colors hover:bg-lav-clara/60">
                      <Avatar name={custName(s.customerId)} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] text-ink">{custName(s.customerId)}</span>
                        <span className="t-data block text-[12px] text-ink-soft">#{s.code}</span>
                      </span>
                      <span className="t-data text-[13px] text-ink">{money(s.total)}</span>
                      <Badge tone={s.status === "recebida" ? "sucesso" : "aviso"}>{s.status === "recebida" ? "Recebida" : "A receber"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5 lg:col-span-2 xl:col-span-1">
            <CardHeader icon={<KanbanSquare className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Funil em resumo" subtitle={`${customers.length} clientes no total`} actions={<Link href="/funil" className="inline-flex items-center gap-1 text-[14px] font-medium text-indigo hover:underline">Abrir funil <ArrowRight className="h-4 w-4" strokeWidth={1.75} /></Link>} />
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
              Arraste os cartões no funil para atualizar a etapa de cada cliente.
            </motion.p>
          </Card>
        </div>
      </StaggerItem>
    </Stagger>
  );
}
