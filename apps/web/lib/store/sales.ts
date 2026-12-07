"use client";

import type { ID, Sale, SaleItem, SaleStatus } from "../types";
import { int } from "../format";
import { db, useDB } from "./db";
import { useUI } from "./ui";

export interface SaleInput {
  customerId: ID;
  /** O custo (unitCost) é preenchido aqui, com o custo do produto neste instante */
  items: Omit<SaleItem, "unitCost">[];
  status: SaleStatus;
  date?: string;
}

export class StockError extends Error {}

export const salesApi = {
  list: () => db.get().sales,
  get: (id: ID) => db.get().sales.find((s) => s.id === id),
  /**
   * Registra a venda: baixa o estoque e grava o preço praticado no histórico
   * do produto. Bloqueia se algum item não tiver estoque suficiente.
   */
  create(input: SaleInput): Sale {
    const state = db.get();
    const need = new Map<ID, number>();
    for (const it of input.items) need.set(it.productId, (need.get(it.productId) ?? 0) + it.qty);
    for (const [pid, qty] of need) {
      const p = state.products.find((x) => x.id === pid);
      if (!p) throw new StockError("Um dos produtos foi excluído. Escolha outro.");
      if (p.stock < qty) {
        throw new StockError(
          p.stock === 0
            ? `${p.name} está sem estoque. Registre uma compra para repor.`
            : `Restam ${int(p.stock)} un. de ${p.name}. Diminua a quantidade ou registre uma compra.`,
        );
      }
    }
    const date = input.date ?? new Date().toISOString();
    const code = state.counters.sale;
    const items: SaleItem[] = input.items.map((it) => ({ ...it, unitCost: state.products.find((p) => p.id === it.productId)!.cost }));
    const sale: Sale = {
      id: `s${code}`,
      code,
      customerId: input.customerId,
      date,
      items,
      total: Math.round(items.reduce((s, it) => s + it.qty * it.unitPrice, 0) * 100) / 100,
      status: input.status,
    };
    db.set((s) => ({
      sales: [...s.sales, sale],
      counters: { ...s.counters, sale: code + 1 },
      products: s.products.map((p) => {
        const qty = need.get(p.id);
        if (!qty) return p;
        const price = input.items.find((i) => i.productId === p.id)!.unitPrice;
        return {
          ...p,
          stock: p.stock - qty,
          priceHistory: [...p.priceHistory, { date, price, saleId: sale.id }].slice(-12),
        };
      }),
    }));
    useUI.getState().markStep("venda");
    return sale;
  },
  setStatus(id: ID, status: SaleStatus) {
    db.set((s) => ({ sales: s.sales.map((x) => (x.id === id ? { ...x, status } : x)) }));
  },
};

export const useSales = () => useDB((s) => s.sales);
