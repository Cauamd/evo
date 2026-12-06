"use client";

import type { ID, Purchase, Supplier, SupplierChannel, SupplierItem } from "../types";

export interface SupplierSnapshot {
  supplier?: Supplier;
  purchases: Purchase[];
}
import { uid } from "../format";
import { db, useDB } from "./db";
import { useUI } from "./ui";

export type SupplierInput = Pick<Supplier, "name" | "phone" | "notes" | "link">;

export const CHANNELS: { id: SupplierChannel; label: string }[] = [
  { id: "mercado-livre", label: "Mercado Livre" },
  { id: "shopee", label: "Shopee" },
  { id: "amazon", label: "Amazon" },
  { id: "site", label: "Site próprio" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "outro", label: "Outro" },
];
export const channelLabel = (c: SupplierChannel) => CHANNELS.find((x) => x.id === c)?.label ?? c;

export const suppliersApi = {
  list: () => db.get().suppliers,
  get: (id: ID) => db.get().suppliers.find((s) => s.id === id),
  create(input: SupplierInput): Supplier {
    const s: Supplier = { ...input, id: uid("f"), items: [], createdAt: new Date().toISOString() };
    db.set((st) => ({ suppliers: [s, ...st.suppliers] }));
    useUI.getState().markStep("fornecedor");
    return s;
  },
  update(id: ID, patch: Partial<SupplierInput>) {
    db.set((st) => ({ suppliers: st.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  },
  addItem(id: ID, item: Omit<SupplierItem, "id">) {
    db.set((st) => ({
      suppliers: st.suppliers.map((s) => (s.id === id ? { ...s, items: [...s.items, { ...item, id: uid("fi") }] } : s)),
    }));
  },
  removeItem(id: ID, itemId: ID) {
    db.set((st) => ({
      suppliers: st.suppliers.map((s) => (s.id === id ? { ...s, items: s.items.filter((i) => i.id !== itemId) } : s)),
    }));
  },
  remove(id: ID): SupplierSnapshot {
    const st = db.get();
    const supplier = st.suppliers.find((s) => s.id === id);
    const purchases = st.purchases.filter((p) => p.supplierId === id);
    db.set((s) => ({
      suppliers: s.suppliers.filter((x) => x.id !== id),
      purchases: s.purchases.filter((p) => p.supplierId !== id),
    }));
    return { supplier, purchases };
  },
  restore(snap: SupplierSnapshot) {
    if (!snap.supplier) return;
    db.set((s) => ({ suppliers: [snap.supplier!, ...s.suppliers], purchases: [...s.purchases, ...snap.purchases] }));
  },
};

export const useSuppliers = () => useDB((s) => s.suppliers);
