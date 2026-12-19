"use client";

import { useSubmitError } from "@/lib/useSubmitError";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PURCHASE_PAYMENTS, addDays, checkPurchase, formatQuantity, isoDay, purchaseTotal, quantityUnitError, unitInfo, weightedAverageCost, type PurchaseLineInput } from "@evo/core";
import { useCreatePurchase, useModules, useProducts, useSuppliers, type Product } from "@evo/data";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, Select } from "@/components/ui/Field";
import { Combobox } from "@/components/ui/Combobox";
import { CentsInput } from "@/components/ui/CentsInput";
import { CreatableSelect } from "@/components/ui/CreatableSelect";
import { errorText } from "@/components/ui/LoadError";
import { brl } from "@/lib/format";

interface Line extends PurchaseLineInput {
  key: string;
}
let seq = 0;
const newLine = (p?: Partial<PurchaseLineInput>): Line => ({ key: `pl-${++seq}`, productId: null, description: "", quantity: 1, unitCostCents: 0, ...p });

export interface PurchasePrefill {
  supplierId?: string;
  lines?: Partial<PurchaseLineInput>[];
}

/** Produtos cujo custo muda se a compra atualizar o custo (custo médio). */
export function costChanges(lines: PurchaseLineInput[], products: Product[]) {
  const out: { product: Product; from: number; to: number }[] = [];
  const custo = new Map<string, number>();
  const saldo = new Map<string, number>();
  for (const l of lines) {
    const p = products.find((x) => x.id === l.productId);
    if (!p || p.costCents === null || !(l.quantity > 0) || l.unitCostCents <= 0) continue;
    const antes = custo.get(p.id) ?? p.costCents;
    const qtd = saldo.get(p.id) ?? (p.trackStock ? p.stock : 0);
    const depois = weightedAverageCost(qtd, antes, l.quantity, l.unitCostCents);
    custo.set(p.id, depois);
    saldo.set(p.id, Math.max(qtd, 0) + l.quantity);
  }
  for (const [id, to] of custo) {
    const product = products.find((x) => x.id === id)!;
    if (to !== product.costCents) out.push({ product, from: product.costCents ?? 0, to });
  }
  return out;
}

export function PurchaseForm({ open, onClose, prefill }: { open: boolean; onClose: () => void; prefill?: PurchasePrefill | null }) {
  const { data: suppliers = [] } = useSuppliers();
  const { data: products = [] } = useProducts();
  const { has } = useModules();
  const stockOn = has("stock");
  const create = useCreatePurchase();
  const [purchaseId, setPurchaseId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [date, setDate] = useState(isoDay());
  const [due, setDue] = useState(addDays(isoDay(), 30));
  const [paid, setPaid] = useState(false);
  const [received, setReceived] = useState(false);
  const [updateCost, setUpdateCost] = useState(true);
  const [payment, setPayment] = useState("Pix");
  const [installments, setInstallments] = useState(1);
  const [err, setErr] = useSubmitError<ReturnType<typeof checkPurchase>>({ supplierId, lines, date, due, payment, installments }, {});

  // Ao abrir, começa uma compra nova (padrão do React para reiniciar estado quando a prop muda).
  const [aberto, setAberto] = useState<{ open: boolean; prefill?: PurchasePrefill | null }>({ open: false });
  if (aberto.open !== open || aberto.prefill !== prefill) {
    setAberto({ open, prefill });
    if (open) {
      setPurchaseId(crypto.randomUUID());
      setSupplierId(prefill?.supplierId ?? "");
      setLines(prefill?.lines?.length ? prefill.lines.map((l) => newLine(l)) : [newLine()]);
      setDate(isoDay());
      setDue(addDays(isoDay(), 30));
      setPaid(false);
      setReceived(false);
      setUpdateCost(true);
      setPayment("Pix");
      setInstallments(1);
      setErr({});
    }
  }

  const isCredit = payment === "Cartão de crédito";
  const vendaveis = useMemo(() => products.filter((p) => p.active && p.kind !== "service"), [products]);
  const total = useMemo(() => purchaseTotal(lines), [lines]);
  const changes = useMemo(() => costChanges(lines, products), [lines, products]);
  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = async () => {
    const e = checkPurchase({ supplierId, lines, purchasedAt: date, dueDate: due, payment, installments: isCredit ? installments : null });
    setErr(e);
    if (Object.keys(e).length) return;
    for (const l of lines) {
      const prod = l.productId ? products.find((p) => p.id === l.productId) : undefined;
      const erroUnidade = prod ? quantityUnitError(l.quantity, prod.unit) : null;
      if (erroUnidade) return void toast.error(`${prod?.name}: ${erroUnidade}`);
    }
    try {
      await create.mutateAsync({
        id: purchaseId,
        supplierId,
        purchasedAt: date,
        dueDate: due || null,
        payment,
        installments: isCredit ? installments : null,
        paid,
        receive: received,
        updateCost: received && updateCost,
        lines: lines.filter((l) => (l.productId || l.description.trim()) && l.quantity > 0 && l.unitCostCents > 0),
      });
      const partes = [brl(total), payment];
      if (received) partes.push("estoque atualizado");
      if (received && updateCost && changes.length) partes.push("custo médio atualizado");
      toast.success("Compra registrada", { description: partes.join(" · ") });
      onClose();
    } catch (er) {
      toast.error(errorText(er));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Registrar compra"
      description="O que você comprou, de quem e quando vence."
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="t-data text-[18px] font-medium text-ink">Total: {brl(total)}</span>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={() => void submit()} loading={create.isPending}>
              Registrar compra
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="Fornecedor" htmlFor="pf-supplier" error={err.supplier}>
          <Combobox
            id="pf-supplier"
            value={supplierId}
            onChange={setSupplierId}
            options={suppliers.filter((s) => s.active || s.id === supplierId).map((s) => ({ value: s.id, label: s.name, hint: s.phone ?? undefined, keywords: s.links.map((i) => i.name).join(" ") }))}
            placeholder="Escolha o fornecedor"
            searchPlaceholder="Buscar fornecedor ou item"
            emptyText="Nenhum fornecedor. Cadastre em Fornecedores."
            invalid={!!err.supplier}
          />
        </Field>

        <div>
          <p className="mb-2 text-[14px] font-medium text-ink">Itens</p>
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {lines.map((l, i) => {
                const prod = products.find((p) => p.id === l.productId);
                const decimais = prod ? unitInfo(prod.unit).decimals : 3;
                return (
                  <motion.li key={l.key} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-[14px] border border-[var(--line-light)] p-3">
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_90px_140px_36px]">
                      <Input aria-label={`Nome do item ${i + 1}`} placeholder={prod ? prod.name : "Ex.: Caixa de papelão M"} value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} />
                      <Input
                        aria-label={`Quantidade do item ${i + 1}`}
                        type="number"
                        min={0}
                        step={decimais ? 1 / 10 ** decimais : 1}
                        className="t-data"
                        value={Number.isNaN(l.quantity) ? "" : l.quantity}
                        onChange={(e) => update(l.key, { quantity: e.target.valueAsNumber })}
                      />
                      <CentsInput aria-label={`Valor unitário do item ${i + 1}`} value={l.unitCostCents} onChange={(v) => update(l.key, { unitCostCents: v })} />
                      <Button variant="ghost" size="icon-sm" className="self-center justify-self-end hover:text-erro-ink" aria-label={`Remover item ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </Button>
                    </div>
                    <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:items-center">
                      <span className="t-caption shrink-0 text-ink-soft">Somar no estoque de</span>
                      <Select
                        aria-label={`Produto do estoque para o item ${i + 1}`}
                        value={l.productId ?? ""}
                        onChange={(e) => {
                          const p = products.find((x) => x.id === e.target.value);
                          update(l.key, { productId: e.target.value || null, unitCostCents: l.unitCostCents || p?.costCents || 0 });
                        }}
                        className="h-9 text-[14px]"
                      >
                        <option value="">Nenhum (não é produto de venda)</option>
                        {vendaveis.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                            {p.trackStock ? ` · tem ${formatQuantity(p.stock, p.unit)}` : ""}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          <Button variant="ghost" size="sm" className="mt-2" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setLines((ls) => [...ls, newLine()])}>
            Adicionar item
          </Button>
          {err.lines && (
            <p role="alert" className="t-caption animate-shake mt-1 text-erro-ink">
              {err.lines}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Forma de pagamento" htmlFor="pf-pay" error={err.payment}>
            <CreatableSelect key={String(open)} id="pf-pay" value={payment} onChange={setPayment} options={[...PURCHASE_PAYMENTS]} invalid={!!err.payment} writeLabel="Nome da forma de pagamento" writePlaceholder="Ex.: Crediário da loja" />
          </Field>
          <AnimatePresence initial={false}>
            {isCredit && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Field label="Nº de parcelas" htmlFor="pf-inst" error={err.installments} hint={installments > 1 && total > 0 ? `${installments}× de ${brl(Math.round(total / installments))}` : undefined}>
                  <Input id="pf-inst" type="number" inputMode="numeric" min={1} max={48} className="t-data" value={Number.isNaN(installments) ? "" : installments} onChange={(e) => setInstallments(e.target.valueAsNumber)} invalid={!!err.installments} />
                </Field>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Data da compra" htmlFor="pf-date">
            <Input id="pf-date" type="date" className="t-data" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Vencimento" htmlFor="pf-due" error={err.due} optional>
            <Input id="pf-due" type="date" className="t-data" value={due} onChange={(e) => setDue(e.target.value)} invalid={!!err.due} />
          </Field>
          <Field label="Status" htmlFor="pf-status">
            <Select id="pf-status" value={paid ? "pago" : "pendente"} onChange={(e) => setPaid(e.target.value === "pago")}>
              <option value="pendente">A pagar</option>
              <option value="pago">Pago</option>
            </Select>
          </Field>
        </div>
        {stockOn && (
          <div className="space-y-2.5">
            <Checkbox checked={received} onChange={setReceived} label="Já recebi a mercadoria: dar entrada no estoque agora" />
            {received && changes.length > 0 && <CostUpdate changes={changes} checked={updateCost} onChange={setUpdateCost} />}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function CostUpdate({ changes, checked, onChange }: { changes: ReturnType<typeof costChanges>; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="rounded-[14px] border border-[var(--line-light)] bg-lav-clara/50 p-3.5">
      <p className="text-[14px] font-medium text-ink">Atualizar o custo do produto com o custo médio?</p>
      <ul className="mt-2 space-y-1">
        {changes.map((c) => (
          <li key={c.product.id} className="flex justify-between gap-3 text-[13px]">
            <span className="truncate text-ink-soft">{c.product.name}</span>
            <span className="t-data shrink-0 text-ink">
              {brl(c.from)} → {brl(c.to)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <Checkbox checked={checked} onChange={onChange} label="Sim, usar o custo médio como novo custo" />
      </div>
      <p className="t-caption mt-1.5 text-ink-soft">Custo médio: o que você já tinha no estoque com o custo antigo, mais o que chegou com o valor pago. O lucro das próximas vendas usa o novo custo; as vendas antigas não mudam.</p>
    </div>
  );
}
