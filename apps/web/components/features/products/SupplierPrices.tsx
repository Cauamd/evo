"use client";

import { formatDate } from "@evo/core";
import { useProductSupplierPrices } from "@evo/data";
import { brl } from "@/lib/format";
import { Skeleton } from "@/components/ui/primitives";

/** COM-04: o último custo pago a cada fornecedor por este produto. Só aparece para quem vê custo. */
export function SupplierPrices({ productId }: { productId: string }) {
  const { data = [], isLoading, isError } = useProductSupplierPrices(productId);
  return (
    <section aria-label="Preço por fornecedor" className="mt-6 border-t border-[var(--line-light)] pt-5">
      <h3 className="text-[15px] font-medium text-ink">Preço por fornecedor</h3>
      {isLoading ? (
        <Skeleton className="mt-3 h-16 w-full" />
      ) : isError ? (
        <p role="alert" className="mt-2 text-[14px] text-erro-ink">Não deu para carregar os preços agora.</p>
      ) : data.length === 0 ? (
        <p className="mt-2 text-[14px] text-ink-soft">Ainda não há compras deste item. Quando você registrar uma compra, o preço de cada fornecedor aparece aqui.</p>
      ) : (
        <ul className="mt-2 divide-y divide-[var(--line-light)]">
          {data.map((s) => (
            <li key={s.supplierId ?? "sem"} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
              <span className="min-w-0">
                <span className="block truncate font-medium text-ink">{s.supplierName}</span>
                <span className="t-caption text-ink-soft">
                  em {formatDate(s.lastAt)} · {s.purchases} compra{s.purchases > 1 ? "s" : ""}
                  {s.lowestCostCents < s.lastCostCents ? ` · já pagou até ${brl(s.lowestCostCents)}` : ""}
                </span>
              </span>
              <span className="t-data shrink-0">{brl(s.lastCostCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
