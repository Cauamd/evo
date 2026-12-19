"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PAYMENT_METHODS, addDays, changeFor, checkSale, formatQuantity, isoDay, lineTotal, mascararTelefone, remainingToPay, quantityUnitError, saleDiscountWarning, saleProblemMessage, saleTotals, unitAllowsFraction, type PaymentMethod } from "@evo/core";
import { useCompanyProfile, useCreateSale, useCustomers, useModules, usePermissions, useProducts, sellableProducts, type Product } from "@evo/data";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Combobox } from "@/components/ui/Combobox";
import { CentsInput } from "@/components/ui/CentsInput";
import { CountUp } from "@/components/ui/primitives";
import { CustomerForm } from "@/components/features/customers/CustomerForm";
import { errorText } from "@/components/ui/LoadError";
import { brl, cn } from "@/lib/format";

interface Line {
  key: string;
  productId: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  surchargeCents: number;
}

interface Pay {
  key: string;
  method: PaymentMethod;
  amountCents: number;
  receivedCents: number;
  dueDate: string;
}

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export function SaleForm({ open, onClose, initialCustomerId }: { open: boolean; onClose: () => void; initialCustomerId?: string | null }) {
  const router = useRouter();
  const { has } = useModules();
  const { data: customers = [] } = useCustomers();
  const { data: products = [] } = useProducts({ paraVenda: true });
  const { data: profile } = useCompanyProfile();
  // Sem a permissão "Dar desconto e mudar preço", preço e desconto ficam só para leitura (o banco também confere).
  const livre = usePermissions().can("discount_prices");
  const create = useCreateSale();
  const [saleId, setSaleId] = useState(uid);
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [discountCents, setDiscount] = useState(0);
  const [surchargeCents, setSurcharge] = useState(0);
  const [showAdjust, setShowAdjust] = useState(false);
  const [pays, setPays] = useState<Pay[]>([]);
  const [split, setSplit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newCustomer, setNewCustomer] = useState(false);
  const [picker, setPicker] = useState("");

  const blockNoStock = profile?.settings.stockPolicy === "block";
  const sellable = useMemo(() => sellableProducts(products), [products]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  useEffect(() => {
    if (!open) return;
    setSaleId(uid());
    setCustomerId(initialCustomerId && customers.some((c) => c.id === initialCustomerId) ? initialCustomerId : "");
    setLines([]);
    setDiscount(0);
    setSurcharge(0);
    setShowAdjust(false);
    setPays([
      {
        key: uid(),
        method: "pix",
        amountCents: 0,
        receivedCents: 0,
        dueDate: addDays(isoDay(), 30),
      },
    ]);
    setSplit(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCustomerId]);

  const totals = useMemo(() => saleTotals(lines, discountCents, surchargeCents), [lines, discountCents, surchargeCents]);
  // Desconto maior que o item ou que o total: avisa na hora e o total mostrado nunca fica negativo.
  const discountWarning = useMemo(() => saleDiscountWarning({ lines, discountCents, surchargeCents }), [lines, discountCents, surchargeCents]);
  const shownTotal = Math.max(0, totals.totalCents);

  // Pagamento único acompanha o total sozinho.
  const effectivePays = useMemo(() => (split ? pays : pays.slice(0, 1).map((p) => ({ ...p, amountCents: Math.max(0, totals.totalCents) }))), [split, pays, totals.totalCents]);

  const requested = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines) m.set(l.productId, (m.get(l.productId) ?? 0) + (l.quantity || 0));
    return m;
  }, [lines]);
  const shortages = useMemo(() => [...requested.entries()].map(([id, q]) => ({ p: byId.get(id), q })).filter((x): x is { p: Product; q: number } => !!x.p && x.p.trackStock && x.q > x.p.stock), [requested, byId]);

  const addProduct = (id: string) => {
    const p = byId.get(id);
    if (!p) return;
    // "Bloquear a venda sem estoque": recusa já no toque, sem esperar o "Confirmar".
    if (blockNoStock && p.trackStock && (requested.get(id) ?? 0) + 1 > p.stock) {
      setPicker("");
      return setError(`Sem saldo de ${p.name}. Sua empresa bloqueia venda sem estoque.`);
    }
    setLines((ls) => {
      const found = ls.find((l) => l.productId === id && l.unitPriceCents === p.priceCents && !l.discountCents);
      if (found) return ls.map((l) => (l.key === found.key ? { ...l, quantity: l.quantity + 1 } : l));
      return [
        ...ls,
        {
          key: uid(),
          productId: id,
          quantity: 1,
          unitPriceCents: p.priceCents,
          discountCents: 0,
          surchargeCents: 0,
        },
      ];
    });
    setPicker("");
    setError(null);
  };
  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const updatePay = (key: string, patch: Partial<Pay>) => setPays((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const remaining = remainingToPay(totals.totalCents, effectivePays);
  const methods = PAYMENT_METHODS.filter((m) => m.value !== "store_credit" || has("customers"));

  const submit = async () => {
    const payments = effectivePays
      .filter((p) => p.amountCents > 0)
      .map((p) => ({
        method: p.method,
        amountCents: p.amountCents,
        receivedCents: p.method === "cash" && p.receivedCents ? p.receivedCents : null,
        dueDate: p.method === "store_credit" ? p.dueDate : null,
      }));
    const problems = checkSale({
      lines,
      discountCents,
      surchargeCents,
      payments,
      customerId: customerId || null,
    });
    if (problems.length) return setError(saleProblemMessage(problems[0]));
    for (const l of lines) {
      const prod = byId.get(l.productId);
      const erroUnidade = prod ? quantityUnitError(l.quantity, prod.unit) : null;
      if (erroUnidade) return setError(`${prod?.name}: ${erroUnidade}`);
    }
    if (blockNoStock && shortages.length) return setError(`Sem saldo de ${shortages[0].p.name}. Sua empresa bloqueia venda sem estoque.`);
    setError(null);
    try {
      const r = await create.mutateAsync({
        id: saleId,
        customerId: customerId || null,
        discountCents,
        surchargeCents,
        lines: lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          unitPriceCents: l.unitPriceCents,
          discountCents: l.discountCents,
          surchargeCents: l.surchargeCents,
        })),
        payments,
      });
      const c = customers.find((x) => x.id === customerId);
      toast.success(`Venda #${r.number} registrada`, {
        description: `${brl(r.totalCents)}${c ? ` para ${c.name}` : ""}${r.changeCents ? ` · troco ${brl(r.changeCents)}` : ""}. Estoque atualizado.`,
        action: c && has("customer_history") ? { label: "Ver cliente", onClick: () => router.push(`/clientes/${c.id}`) } : undefined,
      });
      for (const w of r.warnings)
        toast.warning(`${w.name} ficou com saldo ${formatQuantity(w.quantity)}`, {
          description: "Registre uma entrada quando chegar mercadoria.",
        });
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const productOptions = sellable.map((p) => ({
    value: p.id,
    label: p.name,
    hint: (
      <span className="t-data">
        {brl(p.priceCents)}
        {p.trackStock ? ` · ${p.stock <= 0 ? "sem estoque" : formatQuantity(p.stock, p.unit)}` : ""}
      </span>
    ),
    keywords: `${p.categoryName} ${p.sku ?? ""}`,
  }));

  const cash = effectivePays.find((p) => p.method === "cash");
  const change = cash ? changeFor(cash.receivedCents || null, cash.amountCents) : 0;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title="Registrar venda"
        description="O estoque baixa sozinho e a compra entra no histórico do cliente."
        footer={
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={() => void submit()} loading={create.isPending} disabled={lines.length === 0 || !!discountWarning}>
              Confirmar {shownTotal > 0 ? brl(shownTotal) : "venda"}
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          <Field label="Adicionar item" htmlFor="sale-product">
            <Combobox
              id="sale-product"
              value={picker}
              onChange={addProduct}
              options={productOptions}
              placeholder="Buscar produto ou serviço"
              searchPlaceholder="Nome, código ou categoria"
              emptyText={sellable.length ? "Nada com esse nome." : "Cadastre produtos primeiro."}
            />
          </Field>

          {lines.length > 0 && (
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {lines.map((l, idx) => {
                  const p = byId.get(l.productId);
                  const short = p && p.trackStock && (requested.get(p.id) ?? 0) > p.stock;
                  const step = p && unitAllowsFraction(p.unit) ? "0.001" : "1";
                  return (
                    <motion.li key={l.key} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-[14px] border border-[var(--line-light)] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-ink">{p?.name ?? "Item"}</p>
                          {p?.trackStock && (
                            <p className={cn("t-caption", short ? "text-erro-ink" : "text-ink-soft")}>
                              {short ? `Só tem ${formatQuantity(p.stock, p.unit)} em estoque` : `Em estoque: ${formatQuantity(p.stock, p.unit)}`}
                            </p>
                          )}
                        </div>
                        <Button variant="ghost" size="icon-sm" className="hover:text-erro-ink" aria-label={`Remover ${p?.name ?? "item"}`} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[96px_1fr_1fr_110px] sm:items-end">
                        <Field label="Qtd." htmlFor={`q-${l.key}`}>
                          <Input
                            id={`q-${l.key}`}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step={step}
                            className="t-data"
                            invalid={!!short || !(l.quantity > 0)}
                            value={Number.isNaN(l.quantity) ? "" : l.quantity}
                            onChange={(e) => update(l.key, { quantity: e.target.valueAsNumber })}
                          />
                        </Field>
                        <Field label="Preço unit." htmlFor={`p-${l.key}`}>
                          <CentsInput id={`p-${l.key}`} disabled={!livre} value={l.unitPriceCents} onChange={(v) => update(l.key, { unitPriceCents: v })} aria-label={`Preço da linha ${idx + 1}`} />
                        </Field>
                        <Field label="Desconto" htmlFor={`d-${l.key}`} optional>
                          <CentsInput id={`d-${l.key}`} disabled={!livre} value={l.discountCents} onChange={(v) => update(l.key, { discountCents: v })} />
                        </Field>
                        <p className="t-data self-center text-right text-[15px] text-ink sm:self-end sm:pb-2.5">{brl(Math.max(0, lineTotal(l)))}</p>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}

          {has("customers") && (
            <Field label="Cliente" htmlFor="sale-customer" optional>
              <Combobox
                id="sale-customer"
                value={customerId}
                onChange={setCustomerId}
                options={[
                  { value: "", label: "Sem cliente" },
                  ...customers
                    .filter((c) => c.active)
                    .map((c) => ({
                      value: c.id,
                      label: c.name,
                      hint: c.phone ? mascararTelefone(c.phone) : undefined,
                      keywords: `${c.document ?? ""} ${c.phone ?? ""}`,
                    })),
                ]}
                placeholder="Sem cliente"
                searchPlaceholder="Buscar por nome, telefone ou documento"
                emptyText="Nenhum cliente com esse nome."
                footer={
                  <button type="button" onClick={() => setNewCustomer(true)} className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-[14px] text-indigo hover:bg-lav-clara">
                    <UserPlus className="h-4 w-4" strokeWidth={1.75} /> Cadastrar cliente novo
                  </button>
                }
              />
            </Field>
          )}

          <div>
            <button type="button" className="text-[14px] text-indigo underline underline-offset-4" onClick={() => setShowAdjust((v) => !v)} aria-expanded={showAdjust}>
              {showAdjust ? "Esconder desconto e acréscimo" : "Desconto ou acréscimo no total"}
            </button>
            {showAdjust && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Desconto no total" htmlFor="sale-disc">
                  <CentsInput id="sale-disc" disabled={!livre} value={discountCents} onChange={setDiscount} />
                </Field>
                <Field label="Acréscimo (ex.: entrega)" htmlFor="sale-sur">
                  <CentsInput id="sale-sur" value={surchargeCents} onChange={setSurcharge} />
                </Field>
              </div>
            )}
          </div>

          <fieldset className="space-y-3">
            <legend className="mb-2 text-[14px] font-medium text-ink">Pagamento</legend>
            {effectivePays.map((p, i) => (
              <div key={p.key} className="rounded-[14px] border border-[var(--line-light)] p-3">
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Forma de pagamento ${i + 1}`}>
                  {methods.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      role="radio"
                      aria-checked={p.method === m.value}
                      onClick={() => updatePay(p.key, { method: m.value })}
                      className={cn(
                        "min-h-[44px] rounded-ctl border px-4 text-[15px] transition-colors",
                        p.method === m.value ? "border-indigo bg-indigo text-white" : "border-[var(--line-light)] text-ink hover:bg-lav-clara",
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                  {split && effectivePays.length > 1 && (
                    <Button variant="ghost" size="icon-sm" aria-label="Tirar esta forma de pagamento" onClick={() => setPays((ps) => ps.filter((x) => x.key !== p.key))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {split && (
                    <Field label="Valor" htmlFor={`pv-${p.key}`}>
                      <CentsInput id={`pv-${p.key}`} value={p.amountCents} onChange={(v) => updatePay(p.key, { amountCents: v })} />
                    </Field>
                  )}
                  {p.method === "cash" && (
                    <Field label="Recebi em dinheiro" htmlFor={`pr-${p.key}`} hint={change > 0 ? `Troco: ${brl(change)}` : "Para calcular o troco"} optional>
                      <CentsInput id={`pr-${p.key}`} value={p.receivedCents} onChange={(v) => updatePay(p.key, { receivedCents: v })} />
                    </Field>
                  )}
                  {p.method === "store_credit" && (
                    <Field label="Vence em" htmlFor={`pd-${p.key}`} hint={customerId ? undefined : "Fiado precisa de cliente"}>
                      <Input id={`pd-${p.key}`} type="date" value={p.dueDate} onChange={(e) => updatePay(p.key, { dueDate: e.target.value })} />
                    </Field>
                  )}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => {
                  const base = effectivePays;
                  setSplit(true);
                  setPays([
                    ...base,
                    {
                      key: uid(),
                      method: "cash",
                      amountCents: Math.max(0, remainingToPay(totals.totalCents, base)),
                      receivedCents: 0,
                      dueDate: addDays(isoDay(), 30),
                    },
                  ]);
                }}
              >
                Dividir em outra forma
              </Button>
              {split && remaining !== 0 && <p className={cn("t-caption", remaining > 0 ? "text-aviso-ink" : "text-erro-ink")}>{remaining > 0 ? `Falta ${brl(remaining)}` : `Passou ${brl(-remaining)}`}</p>}
            </div>
          </fieldset>

          <AnimatePresence>
            {(error || (shortages.length > 0 && !blockNoStock)) && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                role="alert"
                className={cn("flex items-start gap-3 rounded-[14px] border px-4 py-3 text-[14px] text-ink", error ? "animate-shake border-erro/40 bg-erro/[0.08]" : "border-aviso/40 bg-aviso/[0.10]")}
              >
                <AlertTriangle className={cn("mt-0.5 h-5 w-5 shrink-0", error ? "text-erro-ink" : "text-aviso-ink")} strokeWidth={1.75} aria-hidden />
                {error ?? `Sem saldo suficiente de ${shortages.map((s) => s.p.name).join(", ")}. A venda passa e o estoque fica negativo.`}
              </motion.div>
            )}
          </AnimatePresence>

          {discountWarning && (
            <p role="alert" className="flex items-start gap-2 rounded-[14px] border border-erro/40 bg-erro/[0.08] px-4 py-3 text-[14px] text-erro-ink">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
              {discountWarning}
            </p>
          )}

          <div className="flex items-center justify-between gap-4 rounded-[14px] bg-lav-clara px-4 py-3.5">
            <span className="text-[15px] text-ink-soft">Total da venda</span>
            <span className="t-data text-[22px] font-medium text-ink">
              <CountUp value={shownTotal} format={brl} duration={0.4} />
            </span>
          </div>
        </div>
      </Modal>
      <CustomerForm open={newCustomer} onClose={() => setNewCustomer(false)} quick onSaved={(c) => setCustomerId(c.id)} />
    </>
  );
}
