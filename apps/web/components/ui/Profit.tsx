"use client";

import { cn, money } from "@/lib/format";
import { useTone } from "./tone";

/** 60% · 37,5% · -12% (uma casa só quando precisa) */
export function profitPct(v: number) {
  const r = Math.round(v * 10) / 10;
  return `${r.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(r) ? 0 : 1, maximumFractionDigits: 1 })}%`;
}

export function profitColor(profit: number, tone: "light" | "dark") {
  if (profit > 0) return tone === "light" ? "text-sucesso-ink" : "text-sucesso";
  return tone === "light" ? "text-erro-ink" : "text-erro";
}

/** "Lucro R$ 420,00 · 35%" em Plex Mono, verde se positivo e vermelho se zero ou prejuízo */
export function ProfitLine({ profit, percent, label = "Lucro", className, tone: toneProp }: { profit: number; percent: number; label?: string; className?: string; tone?: "light" | "dark" }) {
  const ctx = useTone();
  const tone = toneProp ?? ctx;
  return (
    <span className={cn("t-data inline-flex flex-wrap items-baseline gap-x-1", profitColor(profit, tone), className)}>
      {label && <span>{label}</span>}
      <span>{money(profit)}</span>
      <span aria-hidden>·</span>
      <span>{profitPct(percent)}</span>
    </span>
  );
}

/** Para células de tabela: valor em cima, % embaixo */
export function ProfitCell({ profit, percent, className }: { profit: number; percent: number; className?: string }) {
  const tone = useTone();
  return (
    <span className={cn("t-data inline-flex flex-col items-end leading-5", profitColor(profit, tone), className)}>
      <span>{money(profit)}</span>
      <span className="text-[12px] opacity-80">{profitPct(percent)}</span>
    </span>
  );
}
