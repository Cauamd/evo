"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Ban, CreditCard, PackageCheck, Plus } from "lucide-react";
import { toast } from "sonner";
import { formatDate, formatQuantity, isoDay } from "@evo/core";
import { useCancelPurchase, useModules, usePermissions, useProducts, usePurchases, useReceivePurchase, useSetPurchasePaid, useSuppliers, type Purchase } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Checkbox, Field, Select, Textarea } from "@/components/ui/Field";
import { Badge, Card, CountUp, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { FilterChips } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { CostUpdate, PurchaseForm, costChanges } from "@/components/features/purchases/PurchaseForm";

/** Dias de hoje até a data (YYYY-MM-DD), no fuso de São Paulo. */
const diasAte = (dia: string) => Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${isoDay()}T12:00:00Z`)) / 86_400_000);
const relativo = (d: number) => (d === 0 ? "hoje" : d === 1 ? "amanhã" : d === -1 ? "ontem" : d > 0 ? `em ${d} dias` : `há ${-d} dias`);

function PayButton({ p }: { p: Purchase }) {
  const setPaid = useSetPurchasePaid();
  const paid = !!p.paidAt;
  const toggle = (v: boolean) =>
    setPaid.mutate(
      { id: p.id, paid: v },
      {
        onSuccess: () => (v ? toast.success("Compra paga", { description: `#${p.number} · ${brl(p.totalCents)}`, action: { label: "Desfazer", onClick: () => toggle(false) } }) : toast("Compra voltou para a pagar")),
        onError: (e) => toast.error(errorText(e)),
      },
    );
  return (
    <motion.button
      layout
      onClick={() => !paid && toggle(true)}
      disabled={paid || setPaid.isPending}
      aria-label={paid ? `Compra ${p.number} paga` : `Marcar compra ${p.number} como paga`}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-ctl border px-3 text-[14px] font-medium transition-colors",
        paid ? "border-sucesso/40 bg-sucesso/15 text-sucesso-ink" : "border-[var(--line-light)] bg-white text-ink hover:border-sucesso/60 hover:bg-sucesso/10",
      )}
    >
      <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border", paid ? "border-sucesso-ink bg-sucesso-ink" : "border-indigo/30")}>
        <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden>
          <motion.path d="M3.5 8.5l3 3 6-7" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: paid ? 1 : 0 }} transition={{ duration: 0.35, ease: "easeOut" }} />
        </svg>
      </span>
      {paid ? "Pago" : "Marcar como pago"}
    </motion.button>
  );
}

function ReceiveModal({ p, onClose }: { p: Purchase | null; onClose: () => void }) {
  const { data: products = [] } = useProducts();
  const receive = useReceivePurchase();
  const [updateCost, setUpdateCost] = useState(true);
  const [atual, setAtual] = useState(p);
  if (atual !== p) {
    setAtual(p);
    setUpdateCost(true);
  }
  const linked = p?.items.filter((i) => i.productId) ?? [];
  const changes = useMemo(() => (p ? costChanges(p.items, products) : []), [p, products]);
  const confirm = async () => {
    if (!p) return;
    try {
      await receive.mutateAsync({ id: p.id, updateCost: updateCost && changes.length > 0 });
      const partes = [linked.length ? "Estoque atualizado" : "Estoque não mudou"];
      if (updateCost && changes.length) partes.push("custo médio atualizado");
      toast.success("Compra recebida", { description: partes.join(" · ") });
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <Modal
      open={!!p}
      onClose={onClose}
      size="sm"
      title="Mercadoria chegou?"
      description="Confirme e as quantidades entram no estoque na hora."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => void confirm()} loading={receive.isPending}>
            Confirmar recebimento
          </Button>
        </>
      }
    >
      {p && (
        <div className="space-y-4">
          <ul className="divide-y divide-[var(--line-light)] rounded-[14px] border border-[var(--line-light)]">
            {p.items.map((it) => {
              const prod = products.find((x) => x.id === it.productId);
              return (
                <li key={it.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[14px]">
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{it.description}</span>
                    <span className="t-caption block text-ink-soft">{prod ? (prod.trackStock ? `Estoque hoje: ${formatQuantity(prod.stock, prod.unit)}` : "Sem controle de estoque") : "Não ligado a um produto"}</span>
                  </span>
                  <span className="t-data shrink-0 text-[13px] text-ink">+{formatQuantity(it.quantity, prod?.unit)}</span>
                </li>
              );
            })}
          </ul>
          {linked.length === 0 && <p className="t-caption text-ink-soft">Nenhum item está ligado a um produto, então o estoque não muda.</p>}
          {changes.length > 0 && <CostUpdate changes={changes} checked={updateCost} onChange={setUpdateCost} />}
        </div>
      )}
    </Modal>
  );
}

function CancelModal({ p, onClose }: { p: Purchase | null; onClose: () => void }) {
  const cancel = useCancelPurchase();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [atual, setAtual] = useState(p);
  if (atual !== p) {
    setAtual(p);
    setReason("");
    setErr("");
  }
  const confirm = async () => {
    if (!p) return;
    if (reason.trim().length < 3) return setErr("Escreva o motivo do cancelamento");
    try {
      await cancel.mutateAsync({ id: p.id, reason });
      toast("Compra cancelada", { description: p.receivedAt ? `#${p.number} · o estoque voltou` : `#${p.number}` });
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal
      open={!!p}
      onClose={onClose}
      size="sm"
      title={`Cancelar compra #${p?.number ?? ""}?`}
      description="A compra fica no histórico como cancelada e sai das contas a pagar."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button variant="danger" onClick={() => void confirm()} loading={cancel.isPending}>
            Cancelar compra
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {p?.receivedAt && <p className="rounded-[12px] bg-aviso/15 px-3 py-2 text-[14px] text-aviso-ink">Ela já entrou no estoque: as quantidades saem de novo. O custo médio não volta.</p>}
        <Field label="Motivo" htmlFor="pc-reason" error={err}>
          <Textarea id="pc-reason" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} invalid={!!err} placeholder="Ex.: fornecedor mandou errado" />
        </Field>
      </div>
    </Modal>
  );
}

type Filtro = "todas" | "apagar" | "pagas" | "canceladas";

function PurchasesInner() {
  const { data: products = [] } = useProducts();
  const unitOf = (id: string | null) => products.find((x) => x.id === id)?.unit;
  const { data: purchases = [], isLoading, error, refetch } = usePurchases();
  const { data: suppliers = [] } = useSuppliers();
  const { can, loading: permLoading } = usePermissions();
  const { has } = useModules();
  const podeVer = can("see_costs");
  const [nova, clearNova] = useQueryParam("nova");
  const [formOpen, setFormOpen] = useState(false);
  const [status, setStatus] = useState<Filtro>("todas");
  const [supplier, setSupplier] = useState("");
  const [payment, setPayment] = useState("");
  const [showCanceled, setShowCanceled] = useState(false);
  const [receiving, setReceiving] = useState<Purchase | null>(null);
  const [toCancel, setToCancel] = useState<Purchase | null>(null);

  useEffect(() => {
    if (nova && podeVer) {
      setFormOpen(true);
      clearNova();
    }
  }, [nova, clearNova, podeVer]);

  const ativas = useMemo(() => purchases.filter((p) => p.status !== "canceled"), [purchases]);
  const payOptions = useMemo(() => [...new Set(purchases.map((p) => p.paymentMethod).filter((m): m is string => !!m))], [purchases]);
  const filtered = useMemo(
    () =>
      purchases
        .filter((p) => {
          if (status === "canceladas") return p.status === "canceled";
          if (p.status === "canceled") return status === "todas" && showCanceled;
          if (status === "apagar") return !p.paidAt;
          if (status === "pagas") return !!p.paidAt;
          return true;
        })
        .filter((p) => (!supplier || p.supplierId === supplier) && (!payment || p.paymentMethod === payment))
        .sort((a, b) => {
          const pa = a.status !== "canceled" && !a.paidAt;
          const pb = b.status !== "canceled" && !b.paidAt;
          if (pa !== pb) return pa ? -1 : 1;
          if (pa) return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
          return b.purchasedAt.localeCompare(a.purchasedAt) || b.number - a.number;
        }),
    [purchases, status, supplier, payment, showCanceled],
  );

  if (isLoading || permLoading) return <PageSkeleton />;
  if (!podeVer)
    return (
      <Card>
        <EmptyState illustration="receipt" title="Compras mostram custo" description="Só o dono, ou quem tem a permissão de ver custos, vê e registra compras. Fale com o dono da empresa." />
      </Card>
    );
  if (error) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const pending = ativas.filter((p) => !p.paidAt);
  const pendingTotal = pending.reduce((s, p) => s + p.totalCents, 0);
  const dueSoon = pending.filter((p) => p.dueDate && diasAte(p.dueDate) <= 7);
  const mes = isoDay().slice(0, 7);
  const paidMonth = ativas.filter((p) => p.paidAt && p.purchasedAt.startsWith(mes)).reduce((s, p) => s + p.totalCents, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag n={8}>Compras</SectionTag>}
        first="Minhas compras."
        second="Contas a pagar e entrada no estoque."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setFormOpen(true)}>
            Registrar compra
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-[14px] text-ink-soft">A pagar</p>
          <p className="t-kpi mt-1">
            <CountUp value={pendingTotal} format={brl} />
          </p>
          <p className="t-caption mt-1 text-ink-soft">
            {pending.length} compra{pending.length === 1 ? "" : "s"} pendente{pending.length === 1 ? "" : "s"}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[14px] text-ink-soft">Vence em até 7 dias</p>
          <p className={cn("t-kpi mt-1", dueSoon.length > 0 && "text-aviso-ink")}>
            <CountUp value={dueSoon.reduce((s, p) => s + p.totalCents, 0)} format={brl} />
          </p>
          <p className="t-caption mt-1 text-ink-soft">{dueSoon.length ? `${dueSoon.length} conta${dueSoon.length > 1 ? "s" : ""} para olhar` : "Nada vencendo"}</p>
        </Card>
        <Card className="p-5">
          <p className="text-[14px] text-ink-soft">Comprado e pago neste mês</p>
          <p className="t-kpi mt-1">
            <CountUp value={paidMonth} format={brl} />
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <FilterChips
            label="Filtrar por status"
            value={status}
            onChange={setStatus}
            items={[
              { value: "todas", label: "Todas", count: ativas.length },
              { value: "apagar", label: "A pagar", count: pending.length },
              { value: "pagas", label: "Pagas", count: ativas.length - pending.length },
              { value: "canceladas", label: "Canceladas", count: purchases.length - ativas.length },
            ]}
          />
          <div className="grid w-full gap-2 sm:grid-cols-2 lg:w-[480px]">
            <Select aria-label="Filtrar por fornecedor" value={supplier} onChange={(e) => setSupplier(e.target.value)}>
              <option value="">Todos os fornecedores</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select aria-label="Filtrar por forma de pagamento" value={payment} onChange={(e) => setPayment(e.target.value)}>
              <option value="">Todas as formas de pagamento</option>
              {payOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
        </div>
        {status === "todas" && purchases.length > ativas.length && (
          <div className="px-4 pb-3 sm:px-5">
            <Checkbox checked={showCanceled} onChange={setShowCanceled} label="Mostrar canceladas" />
          </div>
        )}

        {purchases.length === 0 ? (
          <EmptyState illustration="receipt" title="Nenhuma compra ainda" description="Registre o que comprou: o estoque sobe quando a mercadoria chega e você vê o que tem a pagar." action={<Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setFormOpen(true)}>Registrar compra</Button>} />
        ) : filtered.length === 0 ? (
          <EmptyState illustration="search" title="Nenhuma compra nesse filtro" action={<Button variant="secondary" onClick={() => (setStatus("todas"), setSupplier(""), setPayment(""))}>Limpar filtros</Button>} />
        ) : (
          <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)]">
            <AnimatePresence initial={false}>
              {filtered.map((p) => {
                const canceled = p.status === "canceled";
                const d = p.dueDate ? diasAte(p.dueDate) : null;
                const aberta = !canceled && !p.paidAt;
                const late = aberta && d !== null && d < 0;
                const soon = aberta && d !== null && d >= 0 && d <= 7;
                return (
                  <motion.li key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className={cn("flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-center", canceled && "opacity-70")}>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-medium text-ink">{p.supplierName ?? "Sem fornecedor"}</span>
                        <span className="t-data text-[12px] text-ink-soft">#{p.number}</span>
                        {canceled ? <Badge tone="erro">Cancelada</Badge> : p.receivedAt ? <Badge tone="neutral">Recebida</Badge> : <Badge tone="info">A caminho</Badge>}
                        <span className="inline-flex items-center gap-1 text-[12px] text-ink-soft">
                          <CreditCard className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
                          {p.paymentMethod || "Sem forma"}
                          {p.installments && p.installments > 1 ? <span className="t-data">· {p.installments}×</span> : null}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[14px] text-ink-soft">{p.items.map((i) => `${formatQuantity(i.quantity, unitOf(i.productId))}× ${i.description}`).join(", ")}</p>
                      <p className="t-caption mt-1 text-ink-soft">
                        Compra em <span className="t-data">{formatDate(p.purchasedAt)}</span>
                        {p.dueDate && (
                          <>
                            {" "}
                            · Vence <span className="t-data">{formatDate(p.dueDate)}</span>
                          </>
                        )}
                        {aberta && d !== null && <span className={cn("ml-1 font-medium", late ? "text-erro-ink" : soon ? "text-aviso-ink" : "text-ink-soft")}>({late ? `venceu ${relativo(d)}` : relativo(d)})</span>}
                      </p>
                      {canceled && p.cancelReason && <p className="t-caption mt-1 text-erro-ink">Cancelada: {p.cancelReason}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      <span className={cn("t-data mr-2 text-[15px] font-medium text-ink", canceled && "line-through")}>{brl(p.totalCents)}</span>
                      {!canceled && <PayButton p={p} />}
                      {!canceled && !p.receivedAt && has("stock") && (
                        <Button variant="secondary" size="sm" icon={<PackageCheck className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setReceiving(p)}>
                          Recebi
                        </Button>
                      )}
                      {!canceled && (
                        <Button variant="ghost" size="icon-sm" aria-label={`Cancelar compra ${p.number}`} onClick={() => setToCancel(p)} className="hover:text-erro-ink">
                          <Ban className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </Card>

      <PurchaseForm open={formOpen} onClose={() => setFormOpen(false)} />
      <ReceiveModal p={receiving} onClose={() => setReceiving(null)} />
      <CancelModal p={toCancel} onClose={() => setToCancel(null)} />
    </div>
  );
}

export default function PurchasesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PurchasesInner />
    </Suspense>
  );
}
