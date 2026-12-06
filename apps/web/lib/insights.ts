"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { useDB } from "./store/db";
import { LOW_STOCK } from "./store/products";
import { daysBetween, int, money } from "./format";
import type { Sale } from "./types";

/* Período global (seletor de mês e ano da topbar) */
interface PeriodState {
  month: number;
  year: number;
  setPeriod: (month: number, year: number) => void;
}
const now = new Date();
export const usePeriod = create<PeriodState>()((set) => ({
  month: now.getMonth(),
  year: now.getFullYear(),
  setPeriod: (month, year) => set({ month, year }),
}));

export const inMonth = (iso: string, m: number, y: number) => {
  const d = new Date(iso);
  return d.getMonth() === m && d.getFullYear() === y;
};

export function sumSales(sales: Sale[]) {
  return sales.reduce((s, x) => s + x.total, 0);
}

/** Total por mês de um ano (12 posições) */
export function monthlyTotals(sales: Sale[], year: number) {
  const arr = Array.from({ length: 12 }, () => 0);
  for (const s of sales) {
    const d = new Date(s.date);
    if (d.getFullYear() === year) arr[d.getMonth()] += s.total;
  }
  return arr.map((v) => Math.round(v * 100) / 100);
}

/** Lucro por mês de um ano (12 posições), com o custo gravado em cada item */
export function monthlyProfit(sales: Sale[], year: number) {
  const arr = Array.from({ length: 12 }, () => 0);
  for (const s of sales) {
    const d = new Date(s.date);
    if (d.getFullYear() !== year) continue;
    for (const it of s.items) arr[d.getMonth()] += it.qty * (it.unitPrice - (it.unitCost ?? 0));
  }
  return arr.map((v) => Math.round(v * 100) / 100);
}

/** Totais diários do mês (para sparkline) */
export function dailyTotals(sales: Sale[], m: number, y: number) {
  const days = new Date(y, m + 1, 0).getDate();
  const arr = Array.from({ length: days }, () => 0);
  for (const s of sales) {
    const d = new Date(s.date);
    if (d.getMonth() === m && d.getFullYear() === y) arr[d.getDate() - 1] += s.total;
  }
  return arr;
}

export interface Alert {
  id: string;
  tone: "aviso" | "erro" | "info";
  title: string;
  text: string;
  href?: string;
  action?: string;
}

/** Avisos do negócio: estoque baixo, compras vencendo, clientes parados no funil */
export function useAlerts(): Alert[] {
  const products = useDB((s) => s.products);
  const purchases = useDB((s) => s.purchases);
  const customers = useDB((s) => s.customers);
  const suppliers = useDB((s) => s.suppliers);
  return useMemo(() => {
    const out: Alert[] = [];
    for (const p of products.filter((x) => x.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock)) {
      out.push(
        p.stock === 0
          ? { id: `stock-${p.id}-${p.stock}`, tone: "erro", title: `${p.name} acabou`, text: "Registre uma compra para voltar a vender.", href: "/compras?nova=1", action: "Registrar compra" }
          : { id: `stock-${p.id}-${p.stock}`, tone: "aviso", title: `Faltam ${int(p.stock)} un. de ${p.name}`, text: "Quer registrar uma compra?", href: "/compras?nova=1", action: "Registrar compra" },
      );
    }
    for (const c of purchases.filter((x) => x.status === "pendente")) {
      const d = daysBetween(new Date(), c.dueDate);
      if (d <= 7) {
        const sup = suppliers.find((s) => s.id === c.supplierId)?.name ?? "fornecedor";
        out.push({
          id: `due-${c.id}-${d < 0 ? "late" : "soon"}`,
          tone: d < 0 ? "erro" : "aviso",
          title: d < 0 ? `Compra #${c.code} venceu há ${-d} dia${d === -1 ? "" : "s"}` : d === 0 ? `Compra #${c.code} vence hoje` : `Compra #${c.code} vence em ${d} dia${d === 1 ? "" : "s"}`,
          text: `${money(c.total)} para ${sup}.`,
          href: "/compras",
          action: "Ver compra",
        });
      }
    }
    for (const c of customers.filter((x) => x.stage === "conversando")) {
      const d = daysBetween(c.stageSince, new Date());
      if (d >= 5) {
        out.push({
          id: `stale-${c.id}-${Math.floor(d / 7)}`,
          tone: "info",
          title: `${c.name} está em “Conversando” há ${d} dias`,
          text: "Que tal mandar uma mensagem para retomar?",
          href: "/funil",
          action: "Abrir funil",
        });
      }
    }
    return out;
  }, [products, purchases, customers, suppliers]);
}
