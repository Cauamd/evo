"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { checkRecipe, recipeCost, unitInfo, type RecipeLine } from "@evo/core";
import { usePermissions, useProducts, useRecipes, useSaveRecipe, type Product } from "@evo/data";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { errorText } from "@/components/ui/LoadError";
import { brl } from "@/lib/format";

interface Line {
  key: number;
  supplyId: string;
  quantity: string;
}

const num = (t: string) => {
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

/** Ficha técnica: quanto de cada insumo vai em uma unidade vendida. A venda baixa os insumos e o custo vem daqui. */
export function RecipeModal({ open, onClose, product }: { open: boolean; onClose: () => void; product: Product | null }) {
  const { data: products = [] } = useProducts();
  const { data: recipes } = useRecipes();
  const { can } = usePermissions();
  const seeCost = can("see_costs");
  const save = useSaveRecipe();
  const [lines, setLines] = useState<Line[]>([]);
  const [seq, setSeq] = useState(1);
  const [err, setErr] = useState<string | null>(null);

  const supplies = useMemo(() => products.filter((p) => p.kind === "supply" && p.active), [products]);
  const porId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  // Ao abrir outro produto, carrega a ficha dele (padrão do React para reiniciar estado quando a prop muda).
  const [aberto, setAberto] = useState<string | null>(null);
  const atual = open ? (product?.id ?? null) : null;
  if (atual !== aberto && (atual === null || recipes)) {
    setAberto(atual);
    if (atual && product) {
      const salva = recipes?.get(product.id) ?? [];
      setLines(salva.map((l, i) => ({ key: i + 1, supplyId: l.supplyId, quantity: String(l.quantity).replace(".", ",") })));
      setSeq(salva.length + 1);
      setErr(null);
    }
  }

  if (!product) return null;
  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const asRecipe = (): RecipeLine[] => lines.map((l) => ({ supplyId: l.supplyId, quantity: num(l.quantity) }));
  const costKnown = lines.every((l) => porId.get(l.supplyId)?.costCents != null);
  const custo = recipeCost(lines.map((l) => ({ supplyId: l.supplyId, quantity: num(l.quantity), supplyCostCents: porId.get(l.supplyId)?.costCents ?? 0 })));

  const submit = async () => {
    const problema = checkRecipe(asRecipe());
    setErr(problema?.message ?? null);
    if (problema) return;
    try {
      await save.mutateAsync({ productId: product.id, lines: asRecipe() });
      toast.success(lines.length ? "Ficha técnica salva" : "Ficha técnica removida", { description: product.name });
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={`Ficha técnica de ${product.name}`}
      description="O que vai em uma unidade vendida. Ao vender, o estoque dos insumos baixa e o custo do produto passa a ser o da ficha."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" loading={save.isPending} onClick={() => void submit()}>
            Salvar ficha
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {supplies.length === 0 ? (
          <p className="text-[15px] text-ink">Cadastre primeiro os insumos (em Produtos, aba Insumos) para montar a ficha.</p>
        ) : (
          <>
            {lines.map((l, i) => {
              const s = porId.get(l.supplyId);
              return (
                <div key={l.key} className="grid items-end gap-3 sm:grid-cols-[1fr_140px_auto]">
                  <Field label={i === 0 ? "Insumo" : ""} htmlFor={`r-s-${l.key}`}>
                    <Select id={`r-s-${l.key}`} aria-label={`Insumo ${i + 1}`} value={l.supplyId} onChange={(e) => update(l.key, { supplyId: e.target.value })}>
                      <option value="">Escolha o insumo</option>
                      {supplies.map((p) => (
                        <option key={p.id} value={p.id} disabled={lines.some((x) => x.supplyId === p.id && x.key !== l.key)}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={i === 0 ? "Quantidade" : ""} htmlFor={`r-q-${l.key}`} hint={s ? `em ${unitInfo(s.unit).short}` : undefined}>
                    <Input id={`r-q-${l.key}`} aria-label={`Quantidade do insumo ${i + 1}`} inputMode="decimal" className="t-data" value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value })} />
                  </Field>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remover insumo ${i + 1}`} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </Button>
                </div>
              );
            })}
            <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => (setLines((ls) => [...ls, { key: seq, supplyId: "", quantity: "" }]), setSeq((n) => n + 1))}>
              Adicionar insumo
            </Button>
            {seeCost && lines.length > 0 && costKnown && (
              <p className="rounded-ctl bg-lav-clara/60 px-4 py-3 text-[15px] text-ink" aria-live="polite">
                Custo por unidade pela ficha: <strong className="t-data">{brl(custo)}</strong>
                {product.priceCents > 0 && <span className="text-ink-soft"> · preço {brl(product.priceCents)}</span>}
              </p>
            )}
            {lines.length === 0 && <p className="text-[14px] text-ink-soft">Sem ficha, o custo é o que você cadastrou no produto. Salvar vazio remove a ficha.</p>}
          </>
        )}
        {err && (
          <p role="alert" className="text-[14px] text-erro-ink">
            {err}
          </p>
        )}
      </div>
    </Modal>
  );
}
