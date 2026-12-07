"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CreditCard, PackageCheck, Plus, Trash2 } from "lucide-react";
import { usePaymentMethods } from "@/lib/store/lists";
import { toast } from "sonner";
import { purchasesApi, usePurchases } from "@/lib/store/purchases";
import { useSuppliers } from "@/lib/store/suppliers";
import { useProducts } from "@/lib/store/products";
import { useQueryParam } from "@/lib/useQuery";
import { dateBR, daysBetween, int, money, relativeDays, cn } from "@/lib/format";
import type { Purchase } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Checkbox, Select } from "@/components/ui/Field";
import { Badge, Card, ConfirmDialog, CountUp, EmptyState, PageHeader, PageSkeleton, SectionTag, useSimulatedLoading } from "@/components/ui/primitives";
import { FilterChips } from "@/components/ui/Table";
import { PurchaseForm } from "@/components/features/purchases/PurchaseForm";

function PayButton({ p }: { p: Purchase }) {
  const paid = p.status === "pago";
  return (
    <motion.button
      layout
      onClick={() => {
        if (paid) return;
        purchasesApi.setStatus(p.id, "pago");
        toast.success("Compra paga", { description: `#${p.code} · ${money(p.total)}`, action: { label: "Desfazer", onClick: () => purchasesApi.setStatus(p.id, "pendente") } });
      }}
      disabled={paid}
      aria-label={paid ? `Compra ${p.code} paga` : `Marcar compra ${p.code} como paga`}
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
  const products = useProducts();
  const [add, setAdd] = useState(true);
  const [updateCost, setUpdateCost] = useState(false);
  useEffect(() => {
    setAdd(true);
    setUpdateCost(false);
  }, [p]);
  const linked = p?.items.filter((i) => i.productId) ?? [];
  // itens cujo valor pago é diferente do custo cadastrado do produto
  const costDiff = linked.filter((i) => {
    const prod = products.find((x) => x.id === i.productId);
    return prod && Math.abs(prod.cost - i.unitPrice) >= 0.005;
  });
  return (
    <Modal
      open={!!p}
      onClose={onClose}
      size="sm"
      title="Mercadoria chegou?"
      description="Marque como recebida. Se quiser, as quantidades entram no estoque na hora."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              if (!p) return;
              const n = purchasesApi.receive(p.id, add, updateCost && costDiff.length > 0);
              const parts = [add && n ? `${int(n)} un. entraram no estoque` : "Estoque não mudou"];
              if (updateCost && costDiff.length) parts.push("preço de compra atualizado");
              toast.success("Compra recebida", { description: parts.join(" · ") });
              onClose();
            }}
          >
            Confirmar recebimento
          </Button>
        </>
      }
    >
      {p && (
        <div className="space-y-4">
          <ul className="divide-y divide-[var(--line-light)] rounded-[14px] border border-[var(--line-light)]">
            {p.items.map((it, i) => {
              const prod = products.find((x) => x.id === it.productId);
              return (
                <li key={i} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[14px]">
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{it.name}</span>
                    <span className="t-caption block text-ink-soft">{prod ? `Estoque hoje: ${int(prod.stock)} un.` : "Não ligado a um produto"}</span>
                  </span>
                  <span className="t-data shrink-0 text-[13px] text-ink">+{int(it.qty)} un.</span>
                </li>
              );
            })}
          </ul>
          {linked.length > 0 ? <Checkbox checked={add} onChange={setAdd} label="Dar entrada no estoque" /> : <p className="t-caption text-ink-soft">Nenhum item está ligado a um produto, então o estoque não muda.</p>}
          {costDiff.length > 0 && (
            <div className="rounded-[14px] border border-[var(--line-light)] bg-lav-clara/50 p-3.5">
              <p className="text-[14px] font-medium text-ink">Atualizar o preço de compra do produto para o valor pago?</p>
              <ul className="mt-2 space-y-1">
                {costDiff.map((it, i) => {
                  const prod = products.find((x) => x.id === it.productId)!;
                  return (
                    <li key={i} className="flex justify-between gap-3 text-[13px]">
                      <span className="truncate text-ink-soft">{prod.name}</span>
                      <span className="t-data shrink-0 text-ink">
                        {money(prod.cost)} → {money(it.unitPrice)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3">
                <Checkbox checked={updateCost} onChange={setUpdateCost} label="Sim, usar o valor pago como novo custo" />
              </div>
              <p className="t-caption mt-1.5 text-ink-soft">O lucro das próximas vendas usa o novo custo. As vendas antigas não mudam.</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function PurchasesInner() {
  const loading = useSimulatedLoading();
  const purchases = usePurchases();
  const suppliers = useSuppliers();
  const [nova, clearNova] = useQueryParam("nova");
  const [formOpen, setFormOpen] = useState(false);
  const [status, setStatus] = useState<"todas" | "pendente" | "pago">("todas");
  const [supplier, setSupplier] = useState("");
  const [payment, setPayment] = useState("");
  const paymentMethods = usePaymentMethods();
  const payOptions = useMemo(() => [...new Set([...paymentMethods, ...purchases.map((p) => p.payment).filter(Boolean)])], [paymentMethods, purchases]);
  const [receiving, setReceiving] = useState<Purchase | null>(null);
  const [toDelete, setToDelete] = useState<Purchase | null>(null);

  useEffect(() => {
    if (nova) {
      setFormOpen(true);
      clearNova();
    }
  }, [nova, clearNova]);

  const supName = (id: string) => suppliers.find((s) => s.id === id)?.name ?? "Fornecedor excluído";
  const filtered = useMemo(
    () =>
      purchases
        .filter((p) => (status === "todas" || p.status === status) && (!supplier || p.supplierId === supplier) && (!payment || p.payment === payment))
        .sort((a, b) => (a.status === b.status ? (a.status === "pendente" ? a.dueDate.localeCompare(b.dueDate) : b.date.localeCompare(a.date)) : a.status === "pendente" ? -1 : 1)),
    [purchases, status, supplier, payment],
  );
  const pending = purchases.filter((p) => p.status === "pendente");
  const pendingTotal = pending.reduce((s, p) => s + p.total, 0);
  const dueSoon = pending.filter((p) => daysBetween(new Date(), p.dueDate) <= 7);
  const now = new Date();
  const paidMonth = purchases.filter((p) => p.status === "pago" && new Date(p.date).getMonth() === now.getMonth() && new Date(p.date).getFullYear() === now.getFullYear()).reduce((s, p) => s + p.total, 0);

  if (loading) return <PageSkeleton />;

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
            <CountUp value={pendingTotal} format={money} />
          </p>
          <p className="t-caption mt-1 text-ink-soft">
            {pending.length} compra{pending.length === 1 ? "" : "s"} pendente{pending.length === 1 ? "" : "s"}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[14px] text-ink-soft">Vence em até 7 dias</p>
          <p className={cn("t-kpi mt-1", dueSoon.length && "text-aviso-ink")}>
            <CountUp value={dueSoon.reduce((s, p) => s + p.total, 0)} format={money} />
          </p>
          <p className="t-caption mt-1 text-ink-soft">{dueSoon.length ? `${dueSoon.length} conta${dueSoon.length > 1 ? "s" : ""} para olhar` : "Nada vencendo"}</p>
        </Card>
        <Card className="p-5">
          <p className="text-[14px] text-ink-soft">Pago neste mês</p>
          <p className="t-kpi mt-1">
            <CountUp value={paidMonth} format={money} />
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
              { value: "todas", label: "Todas", count: purchases.length },
              { value: "pendente", label: "Pendentes", count: pending.length },
              { value: "pago", label: "Pagas", count: purchases.length - pending.length },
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

        {purchases.length === 0 ? (
          <EmptyState illustration="receipt" title="Nenhuma compra ainda" description="Registre o que comprou e eu te aviso antes de vencer." action={<Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setFormOpen(true)}>Registrar compra</Button>} />
        ) : filtered.length === 0 ? (
          <EmptyState illustration="search" title="Nenhuma compra nesse filtro" action={<Button variant="secondary" onClick={() => (setStatus("todas"), setSupplier(""), setPayment(""))}>Limpar filtros</Button>} />
        ) : (
          <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)]">
            <AnimatePresence initial={false}>
              {filtered.map((p) => {
                const d = daysBetween(new Date(), p.dueDate);
                const late = p.status === "pendente" && d < 0;
                const soon = p.status === "pendente" && d >= 0 && d <= 7;
                return (
                  <motion.li key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-medium text-ink">{supName(p.supplierId)}</span>
                        <span className="t-data text-[12px] text-ink-soft">#{p.code}</span>
                        {p.received ? <Badge tone="neutral">Recebida</Badge> : <Badge tone="info">A caminho</Badge>}
                        <span className="inline-flex items-center gap-1 text-[12px] text-ink-soft">
                          <CreditCard className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
                          {p.payment || "Sem forma"}
                          {p.installments && p.installments > 1 ? <span className="t-data">· {p.installments}×</span> : null}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[14px] text-ink-soft">{p.items.map((i) => `${int(i.qty)}× ${i.name}`).join(", ")}</p>
                      <p className="t-caption mt-1 text-ink-soft">
                        Compra em <span className="t-data">{dateBR(p.date)}</span> · Vence <span className="t-data">{dateBR(p.dueDate)}</span>
                        {p.status === "pendente" && (
                          <span className={cn("ml-1 font-medium", late ? "text-erro-ink" : soon ? "text-aviso-ink" : "text-ink-soft")}>({late ? `venceu ${relativeDays(p.dueDate)}` : relativeDays(p.dueDate)})</span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      <span className="t-data mr-2 text-[15px] font-medium text-ink">{money(p.total)}</span>
                      <PayButton p={p} />
                      {!p.received && (
                        <Button variant="secondary" size="sm" icon={<PackageCheck className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setReceiving(p)}>
                          Recebi
                        </Button>
                      )}
                      <Button variant="ghost" size="icon-sm" aria-label={`Excluir compra ${p.code}`} onClick={() => setToDelete(p)} className="hover:text-erro-ink">
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </Button>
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
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (!toDelete) return;
          const snap = purchasesApi.remove(toDelete.id);
          toast("Compra excluída", { description: `#${toDelete.code}`, action: { label: "Desfazer", onClick: () => purchasesApi.restore(snap) } });
        }}
        title={`Excluir compra #${toDelete?.code ?? ""}?`}
        description="A compra sai da lista e dos relatórios."
        impact={toDelete?.received ? "O estoque que já entrou com ela continua como está." : "Se ela estava pendente, sai das contas a pagar."}
        confirmLabel="Excluir compra"
      />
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
