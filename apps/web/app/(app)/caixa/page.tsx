"use client";

import { Suspense, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownCircle, ArrowUpCircle, Lock, LockOpen } from "lucide-react";
import { toast } from "sonner";
import { cashDifference, cashSign, cashSummary, type CashEntryKind, type CashMethod, type CashSummary, withdrawalLimitMessage } from "@evo/core";
import { useCashMove, useCashSessions, useCloseCash, useModuleLevel, useOpenCash, usePermissions, useSaleCosts, useSales, type CashSession, type Sale } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { brl, cn, dateTimeBR } from "@/lib/format";
import { profitPercent } from "@/lib/profit";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input } from "@/components/ui/Field";
import { CentsInput } from "@/components/ui/CentsInput";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { Badge, Callout, Card, CountUp, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { ProfitLine } from "@/components/ui/Profit";
import { useCanSeeCost } from "@/lib/access";
import { LevelGate } from "@/components/layout/LockedModuleModal";

const money = (cents: number) => brl(Math.round(cents));
const ENTRY_LABEL: Record<CashEntryKind, string> = { sale: "Venda", refund: "Estorno", withdrawal: "Sangria", deposit: "Suprimento", receivable: "Fiado recebido" };
const ENTRY_TONE: Record<CashEntryKind, "sucesso" | "erro" | "aviso" | "info"> = { sale: "sucesso", refund: "erro", withdrawal: "aviso", deposit: "info", receivable: "sucesso" };
const METHOD: Record<CashMethod, string> = { cash: "Dinheiro", pix: "Pix", card: "Cartão" };

interface Profit {
  profit: number;
  percent: number;
}

/** Lucro (em reais) das vendas que caíram em cada caixa, pelo custo gravado na venda. Cancelada não conta. */
function useSessionProfit(sessions: CashSession[]) {
  const seeCost = useCanSeeCost();
  const list = sessions.slice(0, 11);
  const oldest = list.at(-1)?.openedAt ?? null;
  const { data: sales = [] } = useSales({ from: oldest, limit: 1000 });
  const inCash = new Set(list.flatMap((c) => c.entries.filter((e) => e.kind === "sale" && e.saleId).map((e) => e.saleId!)));
  const byId = new Map<string, Sale>(sales.filter((s) => s.status === "confirmed" && inCash.has(s.id)).map((s) => [s.id, s]));
  const { data: costs } = useSaleCosts(seeCost ? [...byId.keys()] : []);
  return (c: CashSession): Profit => {
    const ids = new Set(c.entries.filter((e) => e.kind === "sale" && e.saleId).map((e) => e.saleId!));
    let sold = 0;
    let cost = 0;
    for (const id of ids) {
      const s = byId.get(id);
      if (!s) continue;
      sold += s.totalCents;
      cost += costs?.get(id) ?? 0;
    }
    return { profit: (sold - cost) / 100, percent: profitPercent(sold - cost, cost, sold) };
  };
}

function Diff({ value }: { value: number }) {
  if (value === 0) return <span className="t-data text-sucesso-ink">Bateu certinho</span>;
  return <span className={cn("t-data", value > 0 ? "text-info-ink" : "text-erro-ink")}>{value > 0 ? `Sobrou ${money(value)}` : `Faltou ${money(-value)}`}</span>;
}

function OpenCash() {
  const [abrir, clearAbrir] = useQueryParam("abrir");
  const [amount, setAmount] = useState(0);
  const openCash = useOpenCash();
  const open = async () => {
    try {
      await openCash.mutateAsync(amount);
      toast.success("Caixa aberto. Boas vendas!", { description: `Troco inicial: ${money(amount)}` });
      if (abrir) clearAbrir();
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <Card className="overflow-hidden p-0">
      <div className="grid gap-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col justify-center bg-[linear-gradient(160deg,#0A0B1E_0%,#12143A_100%)] p-6 text-lav-clara sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-ctl border border-[var(--line)] bg-surface-2 text-lav-deco">
            <Lock className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          </span>
          <h2 className="t-h4 mt-4">O caixa está fechado</h2>
          <p className="mt-2 text-[15px] leading-6 text-lav-suave">Abra com o troco que tem na gaveta. A partir daí, toda venda recebida cai aqui sozinha.</p>
        </div>
        <form
          className="space-y-4 p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            void open();
          }}
        >
          <Field label="Valor inicial (troco)" htmlFor="cx-open" hint="Pode ser zero">
            <CentsInput id="cx-open" value={amount} onChange={setAmount} />
          </Field>
          <Button type="submit" variant="primary" size="lg" loading={openCash.isPending} className="w-full" icon={<LockOpen className="h-4 w-4" strokeWidth={1.75} />}>
            Abrir caixa
          </Button>
        </form>
      </div>
    </Card>
  );
}

function MoveModal({ type, drawerCents, onClose }: { type: "withdrawal" | "deposit" | null; drawerCents: number; onClose: () => void }) {
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const move = useCashMove();
  const save = async () => {
    if (!type) return;
    const over = type === "withdrawal" ? withdrawalLimitMessage(drawerCents, amount) : null;
    if (over) return setError(over);
    try {
      await move.mutateAsync({ kind: type, amountCents: amount, note });
      toast.success(type === "withdrawal" ? `Sangria de ${money(amount)} registrada` : `Suprimento de ${money(amount)} registrado`);
      setAmount(0);
      setNote("");
      setError("");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Modal
      open={!!type}
      onClose={onClose}
      size="sm"
      title={type === "withdrawal" ? "Sangria (tirar dinheiro)" : "Suprimento (colocar dinheiro)"}
      description={type === "withdrawal" ? "Ex.: levar o excesso para o banco ou pagar um fornecedor com dinheiro da gaveta." : "Ex.: reforçar o troco no meio do dia."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => void save()} loading={move.isPending} disabled={!(amount > 0) || note.trim().length < 3}>
            Registrar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Valor" htmlFor="cx-mv" hint={type === "withdrawal" ? `Na gaveta agora: ${money(Math.max(0, drawerCents))}` : undefined}>
          <CentsInput
            id="cx-mv"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setError("");
            }}
          />
        </Field>
        <Field label="Motivo" htmlFor="cx-note">
          <Input id="cx-note" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === "withdrawal" ? "Depósito no banco" : "Reforço de troco"} />
        </Field>
        {error && (
          <p role="alert" className="t-caption text-erro-ink">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

function CloseModal({ open, onClose, session, profit }: { open: boolean; onClose: () => void; session: CashSession; profit: Profit }) {
  const advanced = useModuleLevel("cash", "avancado");
  const seeCost = useCanSeeCost();
  const closeCash = useCloseCash();
  const [counted, setCounted] = useState<number | null>(null);
  const s = cashSummary(session.openingCents, session.entries);
  const close = async () => {
    try {
      const r = await closeCash.mutateAsync(advanced ? counted : null);
      toast.success("Caixa fechado", {
        description: `Vendas ${money(s.salesCents - s.refundsCents)}${seeCost ? ` · lucro ${money(profit.profit * 100)}` : ""}${r.differenceCents ? ` · ${r.differenceCents > 0 ? "sobrou" : "faltou"} ${money(Math.abs(r.differenceCents))}` : ""}`,
      });
      setCounted(null);
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Fechar o caixa"
      description="Confira o resumo do dia antes de fechar."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Ainda não
          </Button>
          <Button variant="primary" onClick={() => void close()} loading={closeCash.isPending} icon={<Lock className="h-4 w-4" strokeWidth={1.75} />}>
            Fechar caixa
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SummaryGrid s={s} profit={profit} />
        <LevelGate module="cash" level="avancado" title="Conferir o dinheiro contado (esperado x contado)">
          <div className="rounded-[14px] border border-[var(--line-light)] bg-white p-4">
            <Field label="Quanto tem na gaveta agora?" htmlFor="cx-count" hint={`Esperado em dinheiro: ${money(s.expectedCashCents)}`}>
              <CentsInput id="cx-count" value={counted ?? 0} onChange={setCounted} />
            </Field>
            <AnimatePresence>
              {counted !== null && (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-[15px]" aria-live="polite">
                  <Diff value={cashDifference(counted, s.expectedCashCents)} />
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </LevelGate>
      </div>
    </Modal>
  );
}

function SummaryGrid({ s, profit }: { s: CashSummary; profit: Profit }) {
  const seeCost = useCanSeeCost();
  const methods = (Object.entries(s.byMethod) as [CashMethod, number][]).filter(([, v]) => v !== 0);
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-3 text-[14px]">
        {[
          ["Abertura", s.openingCents],
          ["Vendas recebidas", s.salesCents - s.refundsCents],
          ["Fiado recebido", s.receivablesCents],
          ["Suprimentos", s.depositsCents],
          ["Sangrias", -s.withdrawalsCents || 0],
        ]
          .filter(([l, v]) => l !== "Fiado recebido" || v !== 0)
          .map(([l, v]) => (
          <div key={l as string} className="rounded-[12px] bg-lav-clara/60 px-3 py-2.5">
            <dt className="t-caption text-ink-soft">{l}</dt>
            <dd className="t-data mt-0.5 text-ink">{money(v as number)}</dd>
          </div>
        ))}
      </dl>
      {methods.length > 0 && (
        <div>
          <p className="t-caption mb-1.5 text-ink-soft">Por forma de pagamento</p>
          <ul className="space-y-1.5">
            {methods.map(([m, v]) => {
              const max = Math.max(...methods.map(([, x]) => Math.abs(x)));
              return (
                <li key={m} className="flex items-center gap-3 text-[14px]">
                  <span className="w-32 shrink-0 truncate text-ink">{METHOD[m]}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-indigo/[0.08]">
                    <motion.span className="block h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${(Math.abs(v) / max) * 100}%` }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />
                  </span>
                  <span className="t-data w-28 text-right text-ink">{money(v)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {seeCost && <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--line-light)] px-3 py-2.5">
        <span className="text-[14px] text-ink-soft">Lucro das vendas deste caixa</span>
        <ProfitLine profit={profit.profit} percent={profit.percent} label="Lucro" className="text-[14px]" />
      </div>}
    </div>
  );
}

function History({ sessions, profitOf }: { sessions: CashSession[]; profitOf: (c: CashSession) => Profit }) {
  const seeCost = useCanSeeCost();
  const closed = sessions.filter((c) => c.closedAt).slice(0, 10);
  if (!closed.length) return null;
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="t-h5 text-ink">Caixas anteriores</h2>
      <ul className="mt-4 divide-y divide-[var(--line-light)]">
        {closed.map((c) => {
          const s = cashSummary(c.openingCents, c.entries);
          const p = profitOf(c);
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-[14px]">
              <span className="min-w-[180px] flex-1 text-ink">
                {dateTimeBR(c.openedAt)}
                <span className="t-caption block text-ink-soft">fechado {dateTimeBR(c.closedAt!)}</span>
              </span>
              <span className="t-data text-ink">{money(s.salesCents - s.refundsCents)}</span>
              {seeCost && <ProfitLine profit={p.profit} percent={p.percent} className="text-[13px]" />}
              {c.countedCents !== null && c.expectedCents !== null && <Diff value={cashDifference(c.countedCents, c.expectedCents)} />}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function CashInner() {
  const { data: sessions, isLoading, isError, error, refetch } = useCashSessions();
  const advanced = useModuleLevel("cash", "avancado");
  const reduce = useReducedMotion();
  const seeCost = useCanSeeCost();
  const { can } = usePermissions();
  const canClose = can("close_cash");
  const profitOf = useSessionProfit(sessions ?? []);
  const open = sessions?.find((c) => !c.closedAt);
  const [move, setMove] = useState<"withdrawal" | "deposit" | null>(null);
  const [closing, setClosing] = useState(false);
  const s = open ? cashSummary(open.openingCents, open.entries) : null;
  const profit = open ? profitOf(open) : { profit: 0, percent: 0 };

  if (isLoading) return <PageSkeleton variant="dashboard" />;
  if (isError || !sessions) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Caixa</SectionTag>}
        first="Meu caixa."
        second={open ? `Aberto desde ${dateTimeBR(open.openedAt)}.` : "Abra de manhã, feche à noite."}
        actions={
          open && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon={<ArrowUpCircle className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setMove("withdrawal")}>
                Sangria
              </Button>
              <Button variant="secondary" icon={<ArrowDownCircle className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setMove("deposit")}>
                Suprimento
              </Button>
              {canClose && (
                <Button variant="primary" icon={<Lock className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setClosing(true)}>
                  Fechar caixa
                </Button>
              )}
            </div>
          )
        }
      />

      {!open || !s ? (
        <OpenCash />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Dinheiro esperado na gaveta", value: s.expectedCashCents, dark: true },
              { label: "Vendas recebidas", value: s.salesCents - s.refundsCents },
              { label: "Lucro das vendas", value: profit.profit * 100 },
              { label: "Saldo total (todas as formas)", value: s.netTotalCents },
            ]
              .filter((k) => seeCost || k.label !== "Lucro das vendas")
              .map((k, i) => (
              <motion.div key={k.label} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.05 }}>
                <Card className={cn("h-full p-5", k.dark && "border-[var(--line)] bg-[linear-gradient(160deg,#0A0B1E_0%,#12143A_100%)] text-lav-clara")}>
                  <p className={cn("text-[14px]", k.dark ? "text-lav-suave" : "text-ink-soft")}>{k.label}</p>
                  <p className="t-kpi mt-1">
                    <CountUp value={k.value} format={money} duration={0.6} />
                  </p>
                  {k.label === "Lucro das vendas" && <p className="t-caption mt-1 text-ink-soft">Pelo custo gravado em cada venda</p>}
                </Card>
              </motion.div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <Card className="p-5 sm:p-6">
              <h2 className="t-h5 text-ink">Resumo</h2>
              <div className="mt-4">
                <SummaryGrid s={s} profit={profit} />
              </div>
            </Card>
            <Card className="p-5 sm:p-6">
              <h2 className="t-h5 text-ink">Lançamentos</h2>
              {open.entries.length === 0 ? (
                <EmptyState illustration="receipt" title="Nada lançado ainda" description="As vendas recebidas entram aqui sozinhas. Sangria e suprimento você lança nos botões acima." className="py-8" />
              ) : (
                <ol className="mt-4 space-y-2">
                  <AnimatePresence initial={false}>
                    {open.entries
                      .slice()
                      .reverse()
                      .map((e) => (
                        <motion.li
                          key={e.id}
                          layout={!reduce}
                          initial={{ opacity: 0, y: reduce ? 0 : -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex items-center gap-3 rounded-[14px] border border-[var(--line-light)] bg-white px-3.5 py-2.5"
                        >
                          <Badge tone={ENTRY_TONE[e.kind]}>{ENTRY_LABEL[e.kind]}</Badge>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] text-ink">{e.note || ENTRY_LABEL[e.kind]}</span>
                            <span className="t-caption block text-ink-soft">
                              {METHOD[e.method]} · {dateTimeBR(e.createdAt)}
                            </span>
                          </span>
                          <span className={cn("t-data text-[14px]", cashSign(e.kind) > 0 ? "text-sucesso-ink" : "text-erro-ink")}>
                            {cashSign(e.kind) > 0 ? "+" : "−"}
                            {money(e.amountCents)}
                          </span>
                        </motion.li>
                      ))}
                  </AnimatePresence>
                </ol>
              )}
            </Card>
          </div>
          <Callout tone="info" title="Toda venda recebida cai aqui sozinha">
            Venda cancelada ou que volta para “a receber” sai como estorno.{advanced ? " No fechamento você confere o dinheiro contado e vê a diferença." : " Para conferir o dinheiro contado e ver a diferença no fechamento, use o nível Avançado."}
          </Callout>
          <MoveModal type={move} drawerCents={s.expectedCashCents} onClose={() => setMove(null)} />
          <CloseModal open={closing} onClose={() => setClosing(false)} session={open} profit={profit} />
        </>
      )}
      <History sessions={sessions} profitOf={profitOf} />
      <span className="sr-only" aria-live="polite">
        {open ? "Caixa aberto" : "Caixa fechado"}
      </span>
    </div>
  );
}

export default function CashPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CashInner />
    </Suspense>
  );
}
