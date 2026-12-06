"use client";

import { DEFAULT_CATEGORIES, DEFAULT_PAYMENTS } from "../seed";
import { db, useDB } from "./db";

export type ListKind = "categories" | "paymentMethods";

/** Compara ignorando maiúsculas, acentos e espaços extras */
export const sameText = (a: string, b: string) => norm(a) === norm(b);
const norm = (s: string) =>
  s
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const DEFAULTS: Record<ListKind, string[]> = { categories: DEFAULT_CATEGORIES, paymentMethods: DEFAULT_PAYMENTS };

export const listsApi = {
  /**
   * Garante que o texto está na lista e devolve a grafia salva.
   * Se já existir (mesmo com outra caixa ou sem acento), usa a existente.
   */
  ensure(kind: ListKind, value: string): string {
    const clean = value.trim().replace(/\s+/g, " ");
    if (!clean) return clean;
    const found = db.get()[kind].find((x) => sameText(x, clean));
    if (found) return found;
    db.set((s) => ({ [kind]: [...s[kind], clean] }) as Partial<typeof s>);
    return clean;
  },
  isDefault: (kind: ListKind, value: string) => DEFAULTS[kind].some((d) => sameText(d, value)),
  /** Renomeia e atualiza os produtos/compras que usavam o nome antigo */
  rename(kind: ListKind, from: string, to: string): { ok: true } | { ok: false; error: string } {
    const clean = to.trim().replace(/\s+/g, " ");
    if (!clean) return { ok: false, error: "Digite um nome" };
    const s = db.get();
    if (s[kind].some((x) => x !== from && sameText(x, clean))) return { ok: false, error: "Já existe um item com esse nome" };
    db.set((st) => ({
      [kind]: st[kind].map((x) => (x === from ? clean : x)),
      ...(kind === "categories"
        ? { products: st.products.map((p) => (p.category === from ? { ...p, category: clean } : p)) }
        : { purchases: st.purchases.map((p) => (p.payment === from ? { ...p, payment: clean } : p)) }),
    }));
    return { ok: true };
  },
  /** Tira da lista. Produtos e compras que já usam o nome continuam com ele. */
  remove(kind: ListKind, value: string) {
    db.set((s) => ({ [kind]: s[kind].filter((x) => x !== value) }) as Partial<typeof s>);
  },
  usage(kind: ListKind, value: string) {
    const s = db.get();
    return kind === "categories" ? s.products.filter((p) => p.category === value).length : s.purchases.filter((p) => p.payment === value).length;
  },
};

export const useCategories = () => useDB((s) => s.categories);
export const usePaymentMethods = () => useDB((s) => s.paymentMethods);
