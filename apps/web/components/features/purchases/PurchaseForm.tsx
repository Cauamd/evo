"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, Select } from "@/components/ui/Field";
import { Combobox } from "@/components/ui/Combobox";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { useSuppliers } from "@/lib/store/suppliers";
import { useProducts } from "@/lib/store/products";
import { purchasesApi } from "@/lib/store/purchases";
import { usePaymentMethods } from "@/lib/store/lists";
import { CreatableSelect } from "@/components/ui/CreatableSelect";
import { fromInputDate, money, toInputDate, uid } from "@/lib/format";
import type { PurchaseStatus } from "@/lib/types";

interface Line {
  key: string;
  name: string;
  productId: string;
  qty: number;
  unitPrice: number;
}
const newLine = (): Line => ({ key: uid("pl"), name: "", productId: "", qty: 1, unitPrice: 0 });

export function PurchaseForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const suppliers = useSuppliers();
  const products = useProducts();
  const [supplierId, setSupplierId] = useState("");
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [date, setDate] = useState(toInputDate(new Date().toISOString()));
  const [due, setDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return toInputDate(d.toISOString());
  });
  const [status, setStatus] = useState<PurchaseStatus>("pendente");
  const [received, setReceived] = useState(false);
  const [updateCost, setUpdateCost] = useState(true);
  const paymentMethods = usePaymentMethods();
  const [payment, setPayment] = useState("Pix");
  const [installments, setInstallments] = useState(1);
  const [err, setErr] = useState<{ supplier?: string; lines?: string; due?: string; payment?: string; installments?: string }>({});

  useEffect(() => {
    if (!open) return;
    setSupplierId("");
    setLines([newLine()]);
    setStatus("pendente");
    setReceived(false);
    setUpdateCost(true);
    setPayment("Pix");
    setInstallments(1);
    setErr({});
  }, [open]);

  const isCredit = payment === "Cartão de crédito";
  // itens ligados a produto com valor pago diferente do custo cadastrado
  const costChanges = lines.filter((l) => {
    const p = products.find((x) => x.id === l.productId);
    return p && l.unitPrice > 0 && Math.abs(p.cost - l.unitPrice) >= 0.005;
  });

  const total = useMemo(() => lines.reduce((s, l) => s + (l.qty || 0) * l.unitPrice, 0), [lines]);
  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = () => {
    const e: typeof err = {};
    if (!supplierId) e.supplier = "Escolha o fornecedor";
    const valid = lines.filter((l) => l.name.trim() && l.qty > 0 && l.unitPrice > 0);
    if (!valid.length) e.lines = "Adicione pelo menos um item com quantidade e valor";
    if (due < date) e.due = "O vencimento não pode ser antes da compra";
    if (!payment.trim()) e.payment = "Escolha ou escreva a forma de pagamento";
    if (isCredit && (!Number.isInteger(installments) || installments < 1 || installments > 24)) e.installments = "De 1 a 24 parcelas";
    setErr(e);
    if (Object.keys(e).length) return;
    const p = purchasesApi.create({
      supplierId,
      items: valid.map((l) => ({ name: l.name.trim(), qty: Math.round(l.qty), unitPrice: l.unitPrice, productId: l.productId || undefined })),
      date: fromInputDate(date),
      dueDate: fromInputDate(due),
      status,
      received,
      payment,
      installments: isCredit ? installments : undefined,
    }, received && updateCost && costChanges.length > 0);
    toast.success("Compra registrada", {
      description: `${money(p.total)} · ${p.payment}${received ? " · estoque atualizado" : ""}${received && updateCost && costChanges.length ? " · custo atualizado" : ""}`,
    });
    onClose();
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
          <span className="t-data text-[18px] font-medium text-ink">Total: {money(total)}</span>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={submit}>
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
            options={suppliers.map((s) => ({ value: s.id, label: s.name, hint: s.phone, keywords: s.items.map((i) => i.name).join(" ") }))}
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
              {lines.map((l, i) => (
                <motion.li key={l.key} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-[14px] border border-[var(--line-light)] p-3">
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_90px_140px_36px]">
                    <Input aria-label={`Nome do item ${i + 1}`} placeholder="Ex.: Caixa de papelão M" value={l.name} onChange={(e) => update(l.key, { name: e.target.value })} />
                    <Input aria-label={`Quantidade do item ${i + 1}`} type="number" min={1} className="t-data" value={Number.isNaN(l.qty) ? "" : l.qty} onChange={(e) => update(l.key, { qty: e.target.valueAsNumber })} />
                    <MoneyInput aria-label={`Valor unitário do item ${i + 1}`} value={l.unitPrice} onChange={(v) => update(l.key, { unitPrice: v })} />
                    <Button variant="ghost" size="icon-sm" className="self-center justify-self-end hover:text-erro-ink" aria-label={`Remover item ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </Button>
                  </div>
                  <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:items-center">
                    <span className="t-caption shrink-0 text-ink-soft">Somar no estoque de</span>
                    <Select
                      aria-label={`Produto do estoque para o item ${i + 1}`}
                      value={l.productId}
                      onChange={(e) => {
                        const p = products.find((x) => x.id === e.target.value);
                        update(l.key, { productId: e.target.value, name: l.name || p?.name || "" });
                      }}
                      className="h-9 text-[14px]"
                    >
                      <option value="">Nenhum (não é produto de venda)</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </motion.li>
              ))}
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
            <CreatableSelect
              key={String(open)}
              id="pf-pay"
              value={payment}
              onChange={setPayment}
              options={paymentMethods}
              invalid={!!err.payment}
              writeLabel="Nome da forma de pagamento"
              writePlaceholder="Ex.: Crediário da loja"
            />
          </Field>
          <AnimatePresence initial={false}>
            {isCredit && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Field label="Nº de parcelas" htmlFor="pf-inst" error={err.installments} hint={installments > 1 && total > 0 ? `${installments}× de ${money(total / installments)}` : undefined}>
                  <Input
                    id="pf-inst"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={24}
                    className="t-data"
                    value={Number.isNaN(installments) ? "" : installments}
                    onChange={(e) => setInstallments(e.target.valueAsNumber)}
                    invalid={!!err.installments}
                  />
                </Field>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Data da compra" htmlFor="pf-date">
            <Input id="pf-date" type="date" className="t-data" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Vencimento" htmlFor="pf-due" error={err.due}>
            <Input id="pf-due" type="date" className="t-data" value={due} onChange={(e) => setDue(e.target.value)} invalid={!!err.due} />
          </Field>
          <Field label="Status" htmlFor="pf-status">
            <Select id="pf-status" value={status} onChange={(e) => setStatus(e.target.value as PurchaseStatus)}>
              <option value="pendente">Pendente</option>
              <option value="pago">Pago</option>
            </Select>
          </Field>
        </div>
        <div className="space-y-2.5">
          <Checkbox checked={received} onChange={setReceived} label="Já recebi a mercadoria: dar entrada no estoque agora" />
          {received && costChanges.length > 0 && (
            <div className="ml-7">
              <Checkbox
                checked={updateCost}
                onChange={setUpdateCost}
                label={`Atualizar o preço de compra para o valor pago (${costChanges.length === 1 ? products.find((p) => p.id === costChanges[0].productId)!.name : `${costChanges.length} produtos`})`}
              />
              <p className="t-caption mt-1 pl-7 text-ink-soft">As próximas vendas usam o novo custo no lucro. As vendas antigas não mudam.</p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
