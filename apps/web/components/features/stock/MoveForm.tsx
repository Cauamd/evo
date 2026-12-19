"use client";

import { useState } from "react";
import { toast } from "sonner";
import { adjustStockSchema, formatQuantity, quantityUnitError, unitAllowsFraction, type AdjustStockValues } from "@evo/core";
import { useAdjustStock, type Product } from "@evo/data";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { errorText } from "@/components/ui/LoadError";
import { cn } from "@/lib/format";

export type MoveKind = "entry" | "out" | "loss" | "count";

const TYPES: { id: MoveKind; label: string; hint: string; done: string }[] = [
  { id: "entry", label: "Entrada", hint: "Chegou mercadoria", done: "Entrada registrada" },
  { id: "out", label: "Saída", hint: "Saiu sem ser venda", done: "Saída registrada" },
  { id: "loss", label: "Perda", hint: "Quebrou, venceu, sumiu", done: "Perda registrada" },
  { id: "count", label: "Ajuste", hint: "Corrigir o saldo", done: "Ajuste registrado" },
];

/** Movimentação manual. Montado de novo a cada abertura (key no pai). A data é sempre a de agora: quem grava é o banco. */
export function MoveForm({ open, onClose, products, productId, type }: { open: boolean; onClose: () => void; products: Product[]; productId?: string | null; type?: MoveKind }) {
  const adjust = useAdjustStock();
  const [pid, setPid] = useState(productId ?? products[0]?.id ?? "");
  const [kind, setKind] = useState<MoveKind>(type ?? "entry");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  // ajuste não volta: pede confirmação. Entrada não.
  const [confirming, setConfirming] = useState<AdjustStockValues | null>(null);
  const p = products.find((x) => x.id === pid) ?? products[0];
  const n = Number(qty);
  const valid = qty !== "" && Number.isFinite(n) && n >= 0;
  const after = p && valid ? (kind === "count" ? n : kind === "entry" ? p.stock + n : p.stock - n) : null;

  const send = async (values: AdjustStockValues) => {
    if (!p) return;
    try {
      const balance = await adjust.mutateAsync({ productId: p.id, values });
      toast.success(TYPES.find((t) => t.id === kind)!.done, { description: `${p.name}: saldo agora ${formatQuantity(balance, p.unit)}` });
      onClose();
    } catch (e) {
      setConfirming(null);
      setError(errorText(e));
    }
  };

  const save = () => {
    if (!p || after === null) return;
    setError("");
    const unit = quantityUnitError(n, p.unit);
    if (unit) return setError(unit);
    // arredonda em 3 casas, como o banco (numeric 14,3)
    const delta = Math.round((after - p.stock) * 1000) / 1000;
    if (delta === 0) return setError(kind === "count" ? "O saldo já é esse. Nada para ajustar." : "A quantidade não pode ser zero");
    const values: AdjustStockValues =
      kind === "entry"
        ? { mode: "entry", quantity: delta, note }
        : { mode: "adjustment", quantity: delta, reason: kind === "loss" ? "loss" : kind === "count" ? "count" : "other", note: note.trim() || (kind === "out" ? "Saída sem venda" : "") };
    const check = adjustStockSchema.safeParse(values);
    if (!check.success) return setError(check.error.issues[0]?.message ?? "Confira os dados.");
    if (values.mode === "adjustment") setConfirming(values);
    else void send(values);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={confirming ? "Confirmar movimentação?" : "Movimentar estoque"}
      description={confirming ? undefined : "Entradas, saídas, perdas e ajustes ficam no histórico com motivo e data."}
      footer={
        confirming ? (
          <>
            <Button variant="secondary" onClick={() => setConfirming(null)} disabled={adjust.isPending}>
              Voltar
            </Button>
            <Button variant="danger" loading={adjust.isPending} onClick={() => void send(confirming)}>
              Confirmar
            </Button>
          </>
        ) : (
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={save} loading={adjust.isPending} disabled={!p || !valid}>
            Salvar movimentação
          </Button>
        </>
        )
      }
    >
      {confirming && p ? (
        <p className="text-[15px] text-ink">
          O saldo de <strong>{p.name}</strong> vai de {formatQuantity(p.stock, p.unit)} para <strong>{formatQuantity(p.stock + confirming.quantity, p.unit)}</strong>. Fica no histórico e não pode ser desfeito, só corrigido com outra movimentação.
        </p>
      ) : (
      <div className="space-y-4">
        <Field label="Produto" htmlFor="mv-product">
          <Select id="mv-product" value={p?.id ?? ""} onChange={(e) => setPid(e.target.value)} data-autofocus>
            {products.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {formatQuantity(x.stock, x.unit)}
              </option>
            ))}
          </Select>
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-[14px] font-medium text-ink">Tipo</legend>
          <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={kind === t.id}
                onClick={() => setKind(t.id)}
                className={cn(
                  "rounded-[12px] border px-3 py-2 text-left transition-colors",
                  kind === t.id ? "border-indigo bg-indigo text-lav-clara" : "border-[var(--line-light)] bg-white text-ink hover:border-[var(--line-light-hover)]",
                )}
              >
                <span className="block text-[14px] font-medium">{t.label}</span>
                <span className={cn("block text-[12px]", kind === t.id ? "text-lav-suave" : "text-ink-soft")}>{t.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <Field
          label={kind === "count" ? "Saldo certo (o que você contou)" : "Quantidade"}
          htmlFor="mv-qty"
          hint={p ? (after !== null ? `Saldo depois: ${formatQuantity(after, p.unit)}` : `Saldo atual: ${formatQuantity(p.stock, p.unit)}`) : undefined}
        >
          <Input id="mv-qty" type="number" inputMode="decimal" min={0} step={p && unitAllowsFraction(p.unit) ? "0.001" : "1"} className="t-data" value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        <Field label="Motivo" htmlFor="mv-reason" optional>
          <Input id="mv-reason" placeholder={kind === "loss" ? "Ex.: caixa amassada no transporte" : "Ex.: reposição do fornecedor"} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {error && (
          <p role="alert" className="animate-shake rounded-[12px] border border-erro/40 bg-erro/[0.08] px-3.5 py-2.5 text-[14px] text-ink">
            {error}
          </p>
        )}
      </div>
      )}
    </Modal>
  );
}
