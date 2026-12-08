import { z } from 'zod';

import type { Cents } from './money';

/** Variação de produto: tamanho e/ou cor (decisão do plano da Fase 2). */
export interface Variant {
  tamanho?: string;
  cor?: string;
}

export const variantSchema = z
  .object({
    tamanho: z.string().trim().max(30, 'Use até 30 letras').default(''),
    cor: z.string().trim().max(30, 'Use até 30 letras').default(''),
  })
  .refine((v) => v.tamanho !== '' || v.cor !== '', 'Informe o tamanho ou a cor');
export type VariantValues = z.input<typeof variantSchema>;

/** "M · Azul" (só o que existe). */
export function variantLabel(v: Variant | null | undefined): string {
  return [v?.tamanho, v?.cor].filter((x): x is string => !!x && x.trim() !== '').join(' · ');
}

/** Nome completo da variação: "Camiseta · M · Azul". */
export function variantName(parentName: string, v: Variant): string {
  const l = variantLabel(v);
  return l ? `${parentName.trim()} · ${l}` : parentName.trim();
}

/** Chave para comparar combinações (sem acento nem caixa), como o banco faz com lower(). */
export const variantKey = (v: Variant): string =>
  `${(v.tamanho ?? '').trim().toLowerCase()}|${(v.cor ?? '').trim().toLowerCase()}`;

export function parseVariant(raw: unknown): Variant | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const v: Variant = {};
  if (typeof o.tamanho === 'string' && o.tamanho.trim()) v.tamanho = o.tamanho.trim();
  if (typeof o.cor === 'string' && o.cor.trim()) v.cor = o.cor.trim();
  return v.tamanho || v.cor ? v : null;
}

export interface RecipeLine {
  supplyId: string;
  /** Quanto do insumo vai em uma unidade vendida, na unidade do insumo. */
  quantity: number;
}

export interface RecipeLineWithCost extends RecipeLine {
  supplyCostCents: Cents;
}

/** Custo de uma unidade pela ficha: soma de quantidade × custo do insumo (como o banco, arredonda no fim). */
export function recipeCost(lines: RecipeLineWithCost[]): Cents {
  return Math.round(lines.reduce((s, l) => s + l.quantity * l.supplyCostCents, 0));
}

/** Quanto de cada insumo sai ao vender `soldQty` unidades (3 casas, como o estoque). */
export function supplyUsage(lines: RecipeLine[], soldQty: number): { supplyId: string; quantity: number }[] {
  return lines
    .map((l) => ({ supplyId: l.supplyId, quantity: Math.round(l.quantity * soldQty * 1000) / 1000 }))
    .filter((u) => u.quantity > 0);
}

export type RecipeProblem = 'empty' | 'quantity' | 'duplicate';

/** Confere a ficha antes de enviar. Devolve o problema ou null. Ficha vazia é válida (remove a ficha). */
export function checkRecipe(lines: RecipeLine[]): { problem: RecipeProblem; message: string } | null {
  const ids = new Set<string>();
  for (const l of lines) {
    if (!l.supplyId) return { problem: 'empty', message: 'Escolha o insumo de cada linha' };
    if (!(l.quantity > 0) || Math.round(l.quantity * 1000) / 1000 !== l.quantity)
      return { problem: 'quantity', message: 'A quantidade precisa ser maior que zero, com até 3 casas' };
    if (ids.has(l.supplyId)) return { problem: 'duplicate', message: 'Um insumo só pode aparecer uma vez' };
    ids.add(l.supplyId);
  }
  return null;
}
