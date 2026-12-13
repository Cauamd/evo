"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ScanBarcode } from "lucide-react";
import { toast } from "sonner";
import { formatQuantity, quantityUnitError, stockCountDiffText, stockCountDiffs, type StockCountDiff } from "@evo/core";
import { useProducts, useStockCount } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Card, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { SearchInput, TableShell, Th, matches, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

/** Contagem de inventário: digite o que contou; só o que difere do saldo vira ajuste (auditado). */
export default function InventoryCountPage() {
  const { data: products = [], isLoading, isError, error, refetch } = useProducts();
  const count = useStockCount();
  const [busca, setBusca] = useState("");
  const [contado, setContado] = useState<Record<string, string>>({});
  // Ajuste de estoque não volta: mostra as diferenças e pede confirmação antes de aplicar.
  const [confirmando, setConfirmando] = useState<StockCountDiff[] | null>(null);
  const itens = useMemo(() => products.filter((p) => p.active && p.trackStock), [products]);
  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const num = (s: string) => Number(s.replace(",", "."));
  const preenchidos = itens.filter((p) => (contado[p.id] ?? "").trim() !== "" && Number.isFinite(num(contado[p.id]!)) && num(contado[p.id]!) >= 0);
  const mudam = preenchidos.filter((p) => num(contado[p.id]!) !== p.stock);

  // Código de barras: Enter no campo de busca com um código exato leva a quantidade para o item.
  const achouPorCodigo = busca.trim() ? itens.find((p) => p.barcode === busca.trim()) : undefined;

  const revisar = () => {
    const errado = preenchidos.find((p) => quantityUnitError(num(contado[p.id]!), p.unit));
    if (errado) return void toast.error(`${errado.name}: ${quantityUnitError(num(contado[errado.id]!), errado.unit)}`);
    const diferencas = stockCountDiffs(preenchidos, Object.fromEntries(preenchidos.map((p) => [p.id, num(contado[p.id]!)])));
    if (!diferencas.length) {
      setContado({});
      return void toast.success("Tudo conferiu, nada a ajustar");
    }
    setConfirmando(diferencas);
  };

  const enviar = async () => {
    try {
      const r = await count.mutateAsync(preenchidos.map((p) => ({ productId: p.id, counted: num(contado[p.id]!) })));
      toast.success(r.length ? `${r.length} ${r.length === 1 ? "item ajustado" : "itens ajustados"}` : "Tudo conferiu, nada a ajustar");
      setContado({});
      setConfirmando(null);
    } catch (e) {
      setConfirmando(null);
      toast.error(errorText(e));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Estoque</SectionTag>} first="Contagem." second="Conte o que tem na prateleira e ajuste de uma vez."
        actions={<Button href="/estoque" variant="secondary">Voltar ao estoque</Button>} />
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={busca} onChange={setBusca} placeholder="Buscar ou bipar o código de barras" />
        {achouPorCodigo && <span className="flex items-center gap-1 text-[14px] text-ink-soft"><ScanBarcode className="h-4 w-4" aria-hidden /> {achouPorCodigo.name}</span>}
      </div>
      {itens.length === 0 ? <EmptyState title="Nenhum item com controle de estoque" description="Ative o controle de estoque nos produtos para contar." /> : (
        <Card className="overflow-hidden">
          <TableShell minWidth={560}>
            <thead><tr><Th>Item</Th><Th align="right">No sistema</Th><Th align="right">Contado</Th></tr></thead>
            <tbody>
              {itens.filter((p) => matches(busca, p.name, p.sku ?? "", p.barcode ?? "")).map((p) => (
                <tr key={p.id} className={trClass}>
                  <td className={tdClass}>{p.name}</td>
                  <td className={`${tdClass} text-right`}>{formatQuantity(p.stock, p.unit)}</td>
                  <td className={`${tdClass} text-right`}>
                    <Input aria-label={`Contado: ${p.name}`} className="ml-auto w-24 text-right" inputMode="decimal" value={contado[p.id] ?? ""} autoFocus={achouPorCodigo?.id === p.id}
                      onChange={(e) => setContado((c) => ({ ...c, [p.id]: e.target.value }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        </Card>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] text-ink-soft">{mudam.length} {mudam.length === 1 ? "item muda" : "itens mudam"} de saldo.</p>
        <Button variant="primary" disabled={preenchidos.length === 0} onClick={revisar}>Aplicar contagem</Button>
      </div>
      <Modal
        open={!!confirmando}
        onClose={() => setConfirmando(null)}
        title="Confirmar contagem?"
        description={confirmando ? `${confirmando.length === 1 ? "1 item muda" : `${confirmando.length} itens mudam`} de saldo. O ajuste fica no histórico e não pode ser desfeito, só corrigido com outro ajuste.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmando(null)}>Voltar</Button>
            <Button variant="danger" loading={count.isPending} onClick={() => void enviar()}>Aplicar contagem</Button>
          </>
        }>
        <ul className="max-h-72 space-y-1.5 overflow-y-auto text-[14px] text-ink">
          {(confirmando ?? []).map((d) => <li key={d.productId}>{stockCountDiffText(d)}</li>)}
        </ul>
      </Modal>
      <p className="text-[13px] text-ink-soft">A contagem faz parte do nível Avançado. Cada ajuste fica no <Link href="/auditoria" className="text-indigo underline underline-offset-4">registro de alterações</Link>.</p>
    </div>
  );
}
