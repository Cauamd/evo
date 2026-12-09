"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatQuantity, variantKey, variantLabel, variantSchema } from "@evo/core";
import { useProducts, usePermissions, useSaveVariations, type Product } from "@evo/data";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { CentsInput } from "@/components/ui/CentsInput";
import { errorText } from "@/components/ui/LoadError";
import { brl } from "@/lib/format";

interface Row {
  key: number;
  tamanho: string;
  cor: string;
  priceCents: number;
  costCents: number;
  initialStock: string;
}

/** Variações (tamanho e cor) de um produto: cada uma tem preço, estoque e custo próprios. */
export function VariationsModal({ open, onClose, parent }: { open: boolean; onClose: () => void; parent: Product | null }) {
  const { data: products = [] } = useProducts();
  const { can } = usePermissions();
  const seeCost = can("see_costs");
  const save = useSaveVariations();
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [seq, setSeq] = useState(1);

  const existing = useMemo(() => products.filter((p) => parent && p.parentId === parent.id), [products, parent]);

  const novaLinha = (key: number): Row => ({ key, tamanho: "", cor: "", priceCents: parent?.priceCents ?? 0, costCents: parent?.costCents ?? 0, initialStock: "" });

  // Ao abrir outro produto, começa com uma linha em branco (padrão do React para reiniciar estado quando a prop muda).
  const [aberto, setAberto] = useState<string | null>(null);
  if ((open ? (parent?.id ?? null) : null) !== aberto) {
    setAberto(open ? (parent?.id ?? null) : null);
    if (open && parent) {
      setRows([novaLinha(1)]);
      setSeq(2);
      setErr(null);
    }
  }

  if (!parent) return null;
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = async () => {
    const usadas = new Set(existing.map((p) => variantKey(p.variant ?? {})));
    for (const [i, r] of rows.entries()) {
      const ok = variantSchema.safeParse({ tamanho: r.tamanho, cor: r.cor });
      if (!ok.success) return setErr(`Linha ${i + 1}: ${ok.error.issues[0]?.message ?? "confira os dados"}`);
      const k = variantKey({ tamanho: r.tamanho, cor: r.cor });
      if (usadas.has(k)) return setErr(`Linha ${i + 1}: essa combinação de tamanho e cor já existe.`);
      usadas.add(k);
    }
    setErr(null);
    try {
      const n = await save.mutateAsync({
        parent,
        withCost: seeCost,
        rows: rows.map((r) => ({ tamanho: r.tamanho, cor: r.cor, priceCents: r.priceCents, costCents: r.costCents, initialStock: Number(r.initialStock.replace(",", ".")) || 0 })),
      });
      toast.success(n === 1 ? "Variação criada" : `${n} variações criadas`, { description: parent.name });
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Variações de ${parent.name}`}
      description="Cada tamanho ou cor vira um item com preço e estoque próprios. Na venda, a pessoa escolhe a variação."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          <Button variant="primary" loading={save.isPending} onClick={() => void submit()}>
            {rows.length === 1 ? "Criar variação" : `Criar ${rows.length} variações`}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {existing.length > 0 && (
          <section aria-label="Variações que já existem">
            <h3 className="t-caption mb-1.5 text-ink-soft">Já cadastradas</h3>
            <ul className="divide-y divide-[var(--line-light)] rounded-ctl border border-[var(--line-light)]">
              {existing.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[14px]">
                  <span className="text-ink">{variantLabel(v.variant) || v.name}{!v.active && " (inativa)"}</span>
                  <span className="t-data text-[13px] text-ink-soft">
                    {brl(v.priceCents)}
                    {v.trackStock ? ` · ${formatQuantity(v.stock, v.unit)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Novas variações" className="space-y-3">
          <h3 className="t-caption text-ink-soft">Adicionar</h3>
          {rows.map((r, i) => (
            <div key={r.key} className="grid gap-3 rounded-ctl border border-[var(--line-light)] p-3 sm:grid-cols-6">
              <Field label="Tamanho" htmlFor={`v-t-${r.key}`} className="sm:col-span-2" optional>
                <Input id={`v-t-${r.key}`} placeholder="Ex.: M" aria-label={`Tamanho da variação ${i + 1}`} value={r.tamanho} onChange={(e) => update(r.key, { tamanho: e.target.value })} />
              </Field>
              <Field label="Cor" htmlFor={`v-c-${r.key}`} className="sm:col-span-2" optional>
                <Input id={`v-c-${r.key}`} placeholder="Ex.: Azul" aria-label={`Cor da variação ${i + 1}`} value={r.cor} onChange={(e) => update(r.key, { cor: e.target.value })} />
              </Field>
              <Field label="Preço" htmlFor={`v-p-${r.key}`} className="sm:col-span-2">
                <CentsInput id={`v-p-${r.key}`} aria-label={`Preço da variação ${i + 1}`} value={r.priceCents} onChange={(v) => update(r.key, { priceCents: v })} />
              </Field>
              {seeCost && (
                <Field label="Custo" htmlFor={`v-k-${r.key}`} className="sm:col-span-2" optional>
                  <CentsInput id={`v-k-${r.key}`} aria-label={`Custo da variação ${i + 1}`} value={r.costCents} onChange={(v) => update(r.key, { costCents: v })} />
                </Field>
              )}
              {parent.trackStock && (
                <Field label="Estoque hoje" htmlFor={`v-s-${r.key}`} className="sm:col-span-2" optional>
                  <Input id={`v-s-${r.key}`} inputMode="decimal" aria-label={`Estoque da variação ${i + 1}`} value={r.initialStock} onChange={(e) => update(r.key, { initialStock: e.target.value })} className="t-data" />
                </Field>
              )}
              <div className="flex items-end sm:col-span-2">
                {rows.length > 1 && (
                  <Button variant="ghost" size="sm" icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />} aria-label={`Remover variação ${i + 1}`} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                    Remover
                  </Button>
                )}
              </div>
            </div>
          ))}
          <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => (setRows((rs) => [...rs, novaLinha(seq)]), setSeq((n) => n + 1))}>
            Mais uma variação
          </Button>
          {err && (
            <p role="alert" className="text-[14px] text-erro-ink">
              {err}
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}
