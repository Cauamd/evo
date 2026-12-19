"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { CHARGE_METHOD_LABEL, CHARGE_STATUS_LABEL, chargeStatus, formatDate, isoDay, type ChargeStatus } from "@evo/core";
import { useCharges, useGatewayAccount, useReceivables, type Charge } from "@evo/data";
import { MONTHS, brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Badge, Callout, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { FilterChips, SearchInput, TableShell, Th, matches, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { FeaturePreview } from "@/components/layout/LockedModuleModal";
import { ChargeBadge, ChargeDetail, ChargeModal } from "@/components/features/charges/ChargeParts";
import { RemindersPanel } from "@/components/features/charges/RemindersPanel";

const NONE: Charge[] = [];

function ChargesList({ charges, onOpen }: { charges: Charge[]; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [f, setF] = useState<ChargeStatus | "all">("all");
  const today = isoDay();
  const counts = useMemo(() => {
    const r: Record<string, number> = { all: charges.length };
    for (const c of charges) {
      const s = chargeStatus(c, today);
      r[s] = (r[s] ?? 0) + 1;
    }
    return r;
  }, [charges, today]);
  const rows = charges.filter((c) => (f === "all" || chargeStatus(c, today) === f) && matches(q, c.customerName, c.description, String(c.number)));
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-5">
        <FilterChips
          value={f}
          onChange={setF}
          label="Filtrar por status"
          items={(["all", "pending", "overdue", "paid", "canceled", ...(counts.refunded ? (["refunded"] as const) : [])] as const).map((s) => ({ value: s, label: s === "all" ? "Todas" : CHARGE_STATUS_LABEL[s], count: counts[s] ?? 0 }))}
        />
        <SearchInput id="ch-busca" value={q} onChange={setQ} placeholder="Buscar cliente ou nº" className="ml-auto w-full sm:w-64" />
      </div>
      {rows.length === 0 ? (
        <EmptyState illustration="receipt" title={charges.length ? "Nada com esse filtro" : "Nenhuma cobrança ainda"} description={charges.length ? undefined : "Em Vendas, use “Cobrar” numa venda a receber. Ou crie uma avulsa aqui."} className="py-10" />
      ) : (
        <TableShell minWidth={720}>
          <thead>
            <tr>
              <Th className="pl-5">Nº</Th>
              <Th>Cliente</Th>
              <Th>Forma</Th>
              <Th>Vencimento</Th>
              <Th>Status</Th>
              <Th align="right" className="pr-5">
                Valor
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className={cn(trClass, "cursor-pointer")} onClick={() => onOpen(c.id)}>
                <td className={cn(tdClass, "t-data pl-5")}>
                  <button className="underline-offset-2 hover:underline" onClick={() => onOpen(c.id)} aria-label={`Abrir cobrança ${c.number}`}>
                    #{c.number}
                  </button>
                </td>
                <td className={tdClass}>
                  <span className="block text-ink">{c.customerName}</span>
                  <span className="t-caption text-ink-soft">{c.description}</span>
                </td>
                <td className={tdClass}>{CHARGE_METHOD_LABEL[c.method]}</td>
                <td className={cn(tdClass, "t-data text-[13px]")}>{formatDate(c.dueOn)}</td>
                <td className={tdClass}>
                  <ChargeBadge charge={c} />
                </td>
                <td className={cn(tdClass, "t-data pr-5 text-right font-medium")}>{brl(c.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}
    </Card>
  );
}

interface Due {
  id: string;
  customer: string;
  label: string;
  dueOn: string;
  cents: number;
  overdue: boolean;
  chargeId: string | null;
}

/** Calendário do que entra: fiados em aberto e cobranças avulsas (a cobrança de um fiado não conta duas vezes). */
function Receivables({ charges, onOpen }: { charges: Charge[]; onOpen: (id: string) => void }) {
  const fiados = useReceivables();
  const today = isoDay();
  const list = useMemo<Due[]>(() => {
    const open = charges.filter((c) => c.status === "pending");
    const credit = fiados.data ?? [];
    return [
      ...credit
        .filter((r) => r.remainingCents > 0)
        .map((r) => ({
          id: r.salePaymentId,
          customer: r.customerName ?? "Cliente",
          label: `Venda #${r.saleNumber}`,
          dueOn: r.dueDate,
          cents: r.remainingCents,
          overdue: r.dueDate < today,
          chargeId: open.find((c) => c.salePaymentId === r.salePaymentId)?.id ?? null,
        })),
      ...open
        .filter((c) => !c.salePaymentId || !credit.some((r) => r.salePaymentId === c.salePaymentId))
        .map((c) => ({ id: c.id, customer: c.customerName, label: `Cobrança #${c.number}`, dueOn: c.dueOn, cents: c.amountCents, overdue: c.dueOn < today, chargeId: c.id })),
    ].sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  }, [charges, fiados.data, today]);
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [day, setDay] = useState<number | null>(null);

  if (fiados.isLoading) return <PageSkeleton />;
  if (fiados.isError) return <LoadError message={errorText(fiados.error)} onRetry={() => void fiados.refetch()} />;

  const month = `${ym.y}-${String(ym.m + 1).padStart(2, "0")}`;
  const inMonth = list.filter((r) => r.dueOn.startsWith(month));
  const byDay = new Map<number, Due[]>();
  for (const r of inMonth) {
    const d = Number(r.dueOn.slice(8));
    byDay.set(d, [...(byDay.get(d) ?? []), r]);
  }
  const overdue = list.filter((r) => r.overdue);
  const shown = day ? (byDay.get(day) ?? []) : inMonth;
  const daysIn = new Date(ym.y, ym.m + 1, 0).getDate();
  const sum = (rows: Due[]) => rows.reduce((a, r) => a + r.cents, 0);
  const move = (d: number) => {
    setDay(null);
    setYm(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));
  };

  return (
    <div className="space-y-5">
      {overdue.length > 0 && (
        <Callout tone="erro" title={`${overdue.length} ${overdue.length === 1 ? "conta vencida" : "contas vencidas"}: ${brl(sum(overdue))}.`}>
          Na aba Lembretes, a mensagem já está pronta para mandar no WhatsApp. Se quiser, abra a cobrança e mande o link de novo.
        </Callout>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <Button size="sm" variant="ghost" aria-label="Mês anterior" icon={<ChevronLeft className="h-4 w-4" strokeWidth={1.75} />} onClick={() => move(-1)} />
            <p className="t-h6 text-ink" aria-live="polite">
              {MONTHS[ym.m]} {ym.y}
            </p>
            <Button size="sm" variant="ghost" aria-label="Próximo mês" icon={<ChevronRight className="h-4 w-4" strokeWidth={1.75} />} onClick={() => move(1)} />
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[12px] text-ink-soft" aria-hidden>
            {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label="Calendário de recebimentos">
            {Array.from({ length: new Date(ym.y, ym.m, 1).getDay() }, (_, i) => (
              <span key={`e${i}`} />
            ))}
            {Array.from({ length: daysIn }, (_, i) => {
              const d = i + 1;
              const items = byDay.get(d) ?? [];
              const total = sum(items);
              const late = items.some((r) => r.overdue);
              const isToday = today === `${month}-${String(d).padStart(2, "0")}`;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={day === d}
                  aria-label={`${d} de ${MONTHS[ym.m]}${items.length ? `: ${items.length} a receber, ${brl(total)}` : ""}`}
                  onClick={() => setDay(day === d ? null : d)}
                  className={cn(
                    "flex min-h-[54px] min-w-0 flex-col items-start rounded-[10px] border p-1.5 text-left text-[12px] transition-colors",
                    day === d ? "border-brand-solid bg-brand-solid text-brand-solid-contrast" : "border-[var(--line-light)] bg-white hover:border-[var(--line-light-hover)]",
                    isToday && day !== d && "ring-2 ring-indigo/40",
                  )}
                >
                  <span className="t-data">{d}</span>
                  {items.length > 0 && <span className={cn("t-data mt-auto w-full truncate text-[10px] font-medium", day === d ? "text-lav-clara" : late ? "text-erro-ink" : "text-sucesso-ink")}>{brl(total).replace("R$", "").trim()}</span>}
                </button>
              );
            })}
          </div>
        </Card>
        <Card className="p-5">
          <CardHeader title={day ? `Dia ${day}` : `A receber em ${MONTHS[ym.m]}`} subtitle={brl(sum(shown))} />
          {shown.length === 0 ? (
            <p className="mt-4 text-[14px] text-ink-soft">Nada para receber {day ? "nesse dia" : "nesse mês"}.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--line-light)]">
              {shown.map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-ink">{r.customer}</span>
                    <span className="t-caption text-ink-soft">
                      {r.label} · {formatDate(r.dueOn)}
                    </span>
                  </span>
                  {r.overdue && <Badge tone="erro">Vencida</Badge>}
                  <span className="t-data text-[14px]">{brl(r.cents)}</span>
                  {r.chargeId && (
                    <Button size="sm" variant="ghost" onClick={() => onOpen(r.chargeId!)}>
                      Abrir
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Button size="sm" variant="ghost" className="mt-3" href="/receber">
            Dar baixa nos fiados
          </Button>
        </Card>
      </div>
    </div>
  );
}

type Tab = "lista" | "receber" | "lembretes";

function ChargesInner() {
  const params = useSearchParams();
  const router = useRouter();
  const account = useGatewayAccount();
  const list = useCharges();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const aba = params.get("aba");
  const tab: Tab = aba === "receber" || aba === "lembretes" ? aba : "lista";
  if (list.isLoading) return <PageSkeleton />;
  if (list.isError) return <LoadError message={errorText(list.error)} onRetry={() => void list.refetch()} />;

  const charges = list.data ?? NONE;
  const today = isoDay();
  const opened = charges.find((c) => c.id === openId);
  const pend = charges.filter((c) => c.status === "pending");
  const late = pend.filter((c) => chargeStatus(c, today) === "overdue");
  const paidMonth = charges.filter((c) => c.status === "paid" && c.paidAt && isoDay(new Date(c.paidAt)).slice(0, 7) === today.slice(0, 7));
  const n = (k: number) => `${k} ${k === 1 ? "cobrança" : "cobranças"}`;

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Financeiro</SectionTag>}
        first="Cobranças."
        second="Pix, boleto e cartão, com baixa automática."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setCreating(true)}>
            Nova cobrança
          </Button>
        }
      />
      {!account.isLoading && !account.data && (
        <Callout tone="info" title="Ligue a sua conta Asaas para cobrar" action={<Button size="sm" variant="primary" href="/configuracoes?aba=cobranca">Ligar o Asaas</Button>}>
          O dinheiro cai direto na conta do seu negócio. O Evo só cria a cobrança e dá baixa quando o cliente paga.
        </Callout>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { l: "Em aberto", v: pend.reduce((a, c) => a + c.amountCents, 0), s: n(pend.length), bad: false },
          { l: "Vencidas", v: late.reduce((a, c) => a + c.amountCents, 0), s: n(late.length), bad: late.length > 0 },
          { l: "Recebido no mês", v: paidMonth.reduce((a, c) => a + (c.paidCents ?? c.amountCents), 0), s: `${paidMonth.length} ${paidMonth.length === 1 ? "paga" : "pagas"}`, bad: false },
        ].map((k) => (
          <Card key={k.l} className="p-5">
            <p className="text-[14px] text-ink-soft">{k.l}</p>
            <p className={cn("t-kpi mt-1", k.bad && "text-erro-ink")}>{brl(k.v)}</p>
            <p className="t-caption text-ink-soft">{k.s}</p>
          </Card>
        ))}
      </div>
      <Tabs
        id="ch-tab"
        value={tab}
        onChange={(v: Tab) => router.replace(v === "lista" ? "/cobrancas" : `/cobrancas?aba=${v}`, { scroll: false })}
        items={[
          { value: "lista", label: "Cobranças" },
          { value: "receber", label: "A receber" },
          { value: "lembretes", label: "Lembretes no WhatsApp" },
        ]}
      />
      {tab === "lista" && <ChargesList charges={charges} onOpen={setOpenId} />}
      {tab === "receber" && <Receivables charges={charges} onOpen={setOpenId} />}
      {tab === "lembretes" && (
        <FeaturePreview feature="lembretes-whatsapp">
          <RemindersPanel />
        </FeaturePreview>
      )}
      <p className="t-caption text-ink-soft">O dinheiro vai direto para a sua conta. A Evo não recebe nem repassa valores.</p>
      {creating && <ChargeModal onClose={() => setCreating(false)} />}
      {opened && <ChargeDetail charge={opened} onClose={() => setOpenId(null)} />}
    </div>
  );
}

export default function ChargesPage() {
  return (
    <FeaturePreview feature="cobranca">
      <Suspense fallback={<PageSkeleton />}>
        <ChargesInner />
      </Suspense>
    </FeaturePreview>
  );
}
