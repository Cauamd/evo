"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Boxes, HandCoins, Plus, Receipt, ShoppingBag, Trophy, Users, Wallet } from "lucide-react";
import { deltaPercent, vocabLabel } from "@evo/core";
import { useDashboardMetrics, useFeature, useModules, usePermissions, useVocab } from "@evo/data";
import { useAuth } from "@/lib/store/auth";
import { usePeriod } from "@/lib/insights";
import { MONTHS, MONTHS_SHORT, brl, capitalize, cn, firstName, greeting, int, moneyCompact, pct } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CountUp, EmptyState, PageSkeleton, ProgressBar, Stagger, StaggerItem, TwoTone } from "@/components/ui/primitives";
import { ToneProvider } from "@/components/ui/tone";
import { MonthBars, Sparkline } from "@/components/charts/Charts";
import { Checklist } from "@/components/features/onboarding/Checklist";
import { ProfileWidgets } from "@/components/features/dashboard/ProfileWidgets";
import { PeriodPicker } from "@/components/layout/Topbar";
import { LoadError, errorText } from "@/components/ui/LoadError";

const money = (v: number) => brl(Math.round(v));

function Delta({ value, dark }: { value: number | null; dark?: boolean }) {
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
      <span className={dark ? "text-lav-suave/70" : "text-ink-soft"}>vs. mês anterior</span>
    </span>
  );
}

function Kpi({ icon, label, value, format = money, sub, spark, dark, href }: { icon: React.ReactNode; label: string; value: number; format?: (v: number) => string; sub?: React.ReactNode; spark?: number[]; dark?: boolean; href?: string }) {
  const body = (
    <div
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-card p-5 transition-[box-shadow,border-color] duration-200",
        dark ? "border border-[var(--line)] bg-[linear-gradient(160deg,#0A0B1E_0%,#12143A_100%)] text-lav-clara shadow-[var(--shadow-md)]" : "border border-[var(--line-light)] bg-white shadow-[var(--shadow-soft-sm)] hover:border-[var(--line-light-hover)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl", dark ? "border border-[var(--line)] bg-surface-2 text-lav-deco" : "bg-lav-clara text-indigo")}>{icon}</span>
        {spark && spark.length > 1 && (
          <div className="w-[52%] max-w-[140px]">
            <Sparkline data={spark} dark={dark} height={44} color={dark ? "var(--brand-chart-dark)" : "var(--brand)"} />
          </div>
        )}
      </div>
      <p className={cn("mt-4 text-[14px]", dark ? "text-lav-suave" : "text-ink-soft")}>{label}</p>
      <p className="t-kpi mt-1 whitespace-nowrap">
        <CountUp value={value} format={format} />
      </p>
      {sub && <div className="mt-auto pt-2">{sub}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

export default function DashboardPage() {
  const session = useAuth((s) => s.session);
  const { has } = useModules();
  const vocab = useVocab();
  const { month, year, setPeriod } = usePeriod();
  const { data: d, isLoading, isError, error, refetch } = useDashboardMetrics(year, month + 1);
  // P2: dono com Contas a pagar vê compras + contas lançadas (o banco já soma) e o card leva para lá.
  const { isOwner } = usePermissions();
  const comContas = useFeature("contas-pagar") && isOwner;

  if (isLoading) return <PageSkeleton variant="dashboard" />;
  if (isError || !d) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const hello = `${greeting()}, ${firstName(session?.name ?? "")}.`;
  const delta = deltaPercent(d.monthTotalCents, d.prevTotalCents);
  const daily = d.monthByDay.map((p) => p.totalCents);
  const showProfit = d.monthProfitCents != null;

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

      <StaggerItem>
        <Checklist />
      </StaggerItem>

      <StaggerItem>
        <ProfileWidgets />
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="kpis">
          <Kpi dark icon={<Wallet className="h-5 w-5" strokeWidth={1.75} />} label="Vendido no mês" value={d.monthTotalCents} spark={daily} sub={<div className="flex flex-col gap-1">{showProfit && <span className="t-caption text-lav-suave">Lucro estimado <span className="t-data text-lav-clara">{brl(d.monthProfitCents!)}</span></span>}<Delta value={delta} dark /></div>} />
          <Kpi icon={<BarChart3 className="h-5 w-5" strokeWidth={1.75} />} label={`Vendido em ${year}`} value={d.yearTotalCents} spark={d.yearByMonth} sub={showProfit && d.yearProfitCents != null ? <span className="t-caption text-ink-soft">Lucro estimado <span className="t-data text-ink">{brl(d.yearProfitCents)}</span></span> : undefined} />
          <Kpi icon={<HandCoins className="h-5 w-5" strokeWidth={1.75} />} label="A receber (fiado)" value={d.receivableCents} href="/receber" sub={<span className="t-caption text-ink-soft">Ver quem ainda vai pagar</span>} />
          {d.payableCents != null ? (
            <Kpi icon={<Receipt className="h-5 w-5" strokeWidth={1.75} />} label="Contas a pagar" value={d.payableCents} href={comContas ? "/pagar" : "/compras"} sub={<span className="t-caption text-ink-soft">{comContas ? "Contas e compras ainda não pagas" : "Compras ainda não pagas"}</span>} />
          ) : d.customersCount != null ? (
            <Kpi icon={<Users className="h-5 w-5" strokeWidth={1.75} />} label={vocabLabel("Clientes", vocab).replace(/^./, (c) => c.toUpperCase())} value={d.customersCount} format={(v) => `${int(Math.round(v))} ${vocab.customers}`} href="/clientes" />
          ) : null}
          {has("stock") && d.lowStockCount != null && (
            <Kpi icon={<Boxes className="h-5 w-5" strokeWidth={1.75} />} label="Estoque baixo" value={d.lowStockCount} format={(v) => `${int(Math.round(v))} ${Math.round(v) === 1 ? "item" : "itens"}`} href="/estoque?aba=repor" sub={<span className="t-caption text-ink-soft">{d.lowStockCount ? "Veja o que repor" : "Tudo em dia"}</span>} />
          )}
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="p-5 xl:col-span-2">
            <CardHeader
              icon={<BarChart3 className="h-[18px] w-[18px]" strokeWidth={1.75} />}
              title="Vendas em cada mês"
              subtitle={`Total de ${year}: ${money(d.yearTotalCents)} · clique numa barra para ver o mês`}
            />
            <div className="mt-5">
              {d.yearTotalCents === 0 ? (
                <EmptyState illustration="chart" title="Nenhuma venda neste ano" description="Registre a primeira venda e o gráfico começa a se desenhar." action={<Button variant="secondary" href="/vendas?nova=1">Registrar venda</Button>} />
              ) : (
                <MonthBars data={d.yearByMonth.map((v, i) => ({ label: MONTHS_SHORT[i], value: v }))} selected={month} onSelect={(i) => setPeriod(i, year)} height={320} formatter={(v) => moneyCompact(v / 100)} />
              )}
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader icon={<Trophy className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={`Top 5 ${vocab.products}`} subtitle={`Em ${year}, por unidades`} actions={has("reports") ? <Link href="/relatorio-vendas" className="inline-flex items-center gap-1 text-[14px] font-medium text-indigo hover:underline">Ver resumo <ArrowRight className="h-4 w-4" strokeWidth={1.75} /></Link> : undefined} />
            {d.topProducts.length === 0 ? (
              <EmptyState illustration="box" title="Nenhum produto vendido ainda" className="py-8" />
            ) : (
              <ol className="mt-5 space-y-4">
                {d.topProducts.map((p, i) => (
                  <li key={p.productId}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-baseline gap-2.5">
                        <span className="t-data w-5 shrink-0 text-[12px] text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                        <span className="truncate text-[14px] text-ink">{p.name}</span>
                      </span>
                      <span className="t-data shrink-0 text-[13px] text-ink">{int(p.quantity)} un.</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 pl-[30px]">
                      <ProgressBar value={p.quantity} max={d.topProducts[0]?.quantity || 1} color={i === 0 ? "var(--brand)" : "var(--brand-hover)"} />
                      <span className="t-data w-[92px] shrink-0 text-right text-[12px] text-ink-soft">{brl(p.totalCents)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </StaggerItem>

      <StaggerItem>
        <Card className="p-5">
          <CardHeader icon={<ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={`${capitalize(MONTHS[month])}`} subtitle={`${d.monthCount} venda${d.monthCount === 1 ? "" : "s"} no mês`} actions={<Link href="/vendas" className="inline-flex items-center gap-1 text-[14px] font-medium text-indigo hover:underline">Ver vendas <ArrowRight className="h-4 w-4" strokeWidth={1.75} /></Link>} />
        </Card>
      </StaggerItem>
    </Stagger>
  );
}
