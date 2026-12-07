"use client";

import type { ID, Product } from "../types";
import { uid } from "../format";
import { db, useDB } from "./db";
import { useUI } from "./ui";
import { listsApi } from "./lists";

export type ProductInput = Pick<Product, "name" | "category" | "cost" | "price" | "stock">;

export interface ProductSnapshot {
  product?: Product;
  index: number;
}

export const LOW_STOCK = 5;

export const productsApi = {
  list: () => db.get().products,
  get: (id: ID) => db.get().products.find((p) => p.id === id),
  create(input: ProductInput): Product {
    const category = listsApi.ensure("categories", input.category);
    const p: Product = { ...input, category, id: uid("p"), priceHistory: [], createdAt: new Date().toISOString() };
    db.set((s) => ({ products: [p, ...s.products] }));
    useUI.getState().markStep("produto");
    return p;
  },
  update(id: ID, patch: Partial<ProductInput>) {
    if (patch.category) patch = { ...patch, category: listsApi.ensure("categories", patch.category) };
    db.set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  },
  adjustStock(id: ID, delta: number) {
    db.set((s) => ({
      products: s.products.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p)),
    }));
  },
  remove(id: ID): ProductSnapshot {
    const index = db.get().products.findIndex((p) => p.id === id);
    const product = db.get().products[index];
    db.set((s) => ({ products: s.products.filter((p) => p.id !== id) }));
    return { product, index };
  },
  restore({ product, index }: ProductSnapshot) {
    if (!product) return;
    db.set((s) => {
      const next = [...s.products];
      next.splice(index, 0, product);
      return { products: next };
    });
  },
};

export const stockLevel = (stock: number) => (stock === 0 ? "sem" : stock <= LOW_STOCK ? "baixo" : "ok");

export const useProducts = () => useDB((s) => s.products);
