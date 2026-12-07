"use client";

import { useMemo, useState } from "react";
import { ClipboardCopy, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { formatQuantity } from "@evo/core";
import { useModules, usePermissions, useProducts, useRestockList } from "@evo/data";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Field";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { PurchaseForm, type PurchasePrefill } from "@/components/features/purchases/PurchaseForm";

/** Aba "O que repor": abaixo do mínimo, com sugestão de 2 × mínimo − saldo. */
export function RestockPanel() {
  const { data: items = [], isLoading, error, refetch } = useRestockList();
  const { data: products = [] } = useProducts();
  const { has } = useModules();
  const { can } = usePermissions();
  const podeComprar = has("purchases") && can("see_costs");
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [prefill, setPrefill] = useState<PurchasePrefill | null>(null);

  const selecionados = useMemo(() => items.filter((i) => marcados.has(i.productId)), [items, marcados]);
  const todos = items.length > 0 && selecionados.length === items.length;
  const alvo = selecionados.length ? selecionados : items;

  if (isLoading)
    return (
      <div className="space-y-2 p-5">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    );
  if (error) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;
  if (items.length === 0)
    return <EmptyState illustration="box" title="Nada para repor" description="Tudo está acima do estoque mínimo. Para receber este aviso, coloque o mínimo no cadastro do produto." />;

  const copiar = async () => {
    const texto = ["Lista de reposição:", ...alvo.map((i) => `- ${formatQuantity(i.suggested, i.unit)} ${i.name}`)].join("\n");
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Lista copiada", { description: "Cole no WhatsApp do fornecedor." });
    } catch {
      toast.error("Não deu para copiar. Selecione o texto e copie à mão.");
    }
  };
  const comprar = () => {
    const fornecedores = new Set(alvo.map((i) => i.lastSupplierId).filter(Boolean));
    setPrefill({
      supplierId: fornecedores.size === 1 ? ([...fornecedores][0] as string) : undefined,
      lines: alvo.map((i) => ({ productId: i.productId, quantity: i.suggested, unitCostCents: products.find((p) => p.id === i.productId)?.costCents ?? 0 })),
    });
  };
  const alternar = (id: string) =>
    setMarcados((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <>
      <div className="flex flex-col gap-3 px-4 pb-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="text-[14px] text-ink-soft">
          Sugestão = o dobro do mínimo menos o que você tem. {selecionados.length ? `${selecionados.length} marcado${selecionados.length > 1 ? "s" : ""}.` : "Marque os itens ou use a lista toda."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<ClipboardCopy className="h-4 w-4" strokeWidth={1.75} />} onClick={() => void copiar()}>
            Copiar lista
          </Button>
          {podeComprar && (
            <Button variant="primary" size="sm" icon={<ShoppingCart className="h-4 w-4" strokeWidth={1.75} />} onClick={comprar}>
              Registrar compra
            </Button>
          )}
        </div>
      </div>
      <TableShell minWidth={620}>
        <thead>
          <tr>
            <Th className="w-10 pl-5">
              <Checkbox checked={todos} onChange={(v) => setMarcados(v ? new Set(items.map((i) => i.productId)) : new Set())} label={<span className="sr-only">Marcar todos</span>} />
            </Th>
            <Th>Item</Th>
            <Th>Tem</Th>
            <Th className="hidden sm:table-cell">Mínimo</Th>
            <Th>Comprar</Th>
            <Th className="hidden pr-5 md:table-cell">Último fornecedor</Th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.productId} className={cn(trClass, "cursor-pointer")} onClick={() => alternar(i.productId)}>
              <td className={cn(tdClass, "pl-5")} onClick={(e) => e.stopPropagation()}>
                <Checkbox checked={marcados.has(i.productId)} onChange={() => alternar(i.productId)} label={<span className="sr-only">Marcar {i.name}</span>} />
              </td>
              <td className={tdClass}>
                <span className="block text-ink">{i.name}</span>
                <span className="t-caption block text-ink-soft">{i.kind === "supply" ? "Insumo" : "Produto"}</span>
              </td>
              <td className={cn(tdClass, "t-data text-[13px]", i.quantity <= 0 ? "text-erro-ink" : "text-aviso-ink")}>{formatQuantity(i.quantity, i.unit)}</td>
              <td className={cn(tdClass, "t-data hidden text-[13px] text-ink-soft sm:table-cell")}>{formatQuantity(i.minStock, i.unit)}</td>
              <td className={cn(tdClass, "t-data text-[14px] font-medium text-ink")}>{formatQuantity(i.suggested, i.unit)}</td>
              <td className={cn(tdClass, "hidden pr-5 text-[14px] text-ink-soft md:table-cell")}>{i.lastSupplierName ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </TableShell>
      <PurchaseForm open={!!prefill} onClose={() => setPrefill(null)} prefill={prefill} />
    </>
  );
}
