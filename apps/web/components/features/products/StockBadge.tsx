"use client";

import { formatQuantity, stockStatus } from "@evo/core";
import type { Product } from "@evo/data";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/format";

/** Saldo com o aviso "Está acabando" / "Sem estoque". */
export function StockBadge({ p }: { p: Pick<Product, "stock" | "minStock" | "trackStock" | "unit"> }) {
  if (!p.trackStock) return <span className="t-caption text-ink-soft">Sem controle</span>;
  const s = stockStatus(p.stock, p.minStock);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className={cn("t-data text-[13px]", s === "out" ? "text-erro-ink" : "text-ink")}>{formatQuantity(p.stock, p.unit)}</span>
      {s === "low" && <Badge tone="aviso">Está acabando</Badge>}
      {s === "out" && <Badge tone="erro">Sem estoque</Badge>}
    </span>
  );
}
