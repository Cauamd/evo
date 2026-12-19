import type { SaleItem } from "./types";

/**
 * Base do lucro %:
 * - "cost": lucro ÷ preço de compra (lucro sobre o custo). Ex.: compra 5, vende 8 → 60%.
 * - "sale": lucro ÷ preço de venda (margem sobre a venda). Ex.: compra 5, vende 8 → 37,5%.
 * Vale a margem sobre a venda (ADR 0026), a mesma conta de `profitOf` em @evo/core, usada também no app.
 */
export const PROFIT_PERCENT_BASE: "cost" | "sale" = "sale";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Lucro de uma unidade em R$ */
export function unitProfit(price: number, cost: number) {
  return round2(price - cost);
}

/** Lucro % conforme PROFIT_PERCENT_BASE. Sem base (custo ou venda zero) devolve 0. */
export function profitPercent(profit: number, cost: number, revenue: number) {
  if (cost <= 0 || revenue <= 0) return 0;
  const base = PROFIT_PERCENT_BASE === "cost" ? cost : revenue;
  if (!base) return 0;
  return (profit / base) * 100;
}

export interface ProfitSummary {
  revenue: number;
  cost: number;
  profit: number;
  percent: number;
}

/** Soma receita, custo e lucro de itens vendidos (usa o custo gravado em cada item) */
export function sumProfit(items: Pick<SaleItem, "qty" | "unitPrice" | "unitCost">[]): ProfitSummary {
  let revenue = 0;
  let cost = 0;
  for (const it of items) {
    revenue += it.qty * it.unitPrice;
    cost += it.qty * (it.unitCost ?? 0);
  }
  revenue = round2(revenue);
  cost = round2(cost);
  const profit = round2(revenue - cost);
  return { revenue, cost, profit, percent: profitPercent(profit, cost, revenue) };
}

/** Lucro de várias vendas de uma vez */
export function sumSalesProfit(sales: { items: Pick<SaleItem, "qty" | "unitPrice" | "unitCost">[] }[]): ProfitSummary {
  return sumProfit(sales.flatMap((s) => s.items));
}

/** Lucro % de um produto pelos preços de cadastro */
export function productProfitPercent(price: number, cost: number) {
  return profitPercent(unitProfit(price, cost), cost, price);
}

export const isLoss = (profit: number) => profit <= 0;
