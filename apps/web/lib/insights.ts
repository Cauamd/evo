"use client";

import { create } from "zustand";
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
