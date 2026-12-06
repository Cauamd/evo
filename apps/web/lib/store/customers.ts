"use client";

import type { Customer, FunnelStage, ID, Sale } from "../types";

export interface CustomerSnapshot {
  customer?: Customer;
  sales: Sale[];
}
import { uid } from "../format";
import { db, useDB } from "./db";
import { useUI } from "./ui";

export type CustomerInput = Omit<Customer, "id" | "createdAt" | "stageSince">;

export const customersApi = {
  list: () => db.get().customers,
  get: (id: ID) => db.get().customers.find((c) => c.id === id),
  create(input: CustomerInput): Customer {
    const now = new Date().toISOString();
    const c: Customer = { ...input, id: uid("c"), createdAt: now, stageSince: now };
    db.set((s) => ({ customers: [c, ...s.customers] }));
    useUI.getState().markStep("cliente");
    return c;
  },
  update(id: ID, patch: Partial<CustomerInput>) {
    db.set((s) => ({
      customers: s.customers.map((c) =>
        c.id === id
          ? { ...c, ...patch, stageSince: patch.stage && patch.stage !== c.stage ? new Date().toISOString() : c.stageSince }
          : c,
      ),
    }));
  },
  moveStage(id: ID, stage: FunnelStage) {
    customersApi.update(id, { stage });
  },
  /** Remove o cliente e as vendas dele. Devolve o que foi apagado (para desfazer). */
  remove(id: ID): CustomerSnapshot {
    const s = db.get();
    const customer = s.customers.find((c) => c.id === id);
    const sales = s.sales.filter((x) => x.customerId === id);
    db.set((st) => ({
      customers: st.customers.filter((c) => c.id !== id),
      sales: st.sales.filter((x) => x.customerId !== id),
    }));
    return { customer, sales };
  },
  restore(snapshot: CustomerSnapshot) {
    if (!snapshot.customer) return;
    db.set((s) => ({
      customers: [snapshot.customer!, ...s.customers],
      sales: [...s.sales, ...snapshot.sales].sort((a, b) => a.date.localeCompare(b.date)),
    }));
  },
};

export const useCustomers = () => useDB((s) => s.customers);
export const useCustomer = (id: ID) => useDB((s) => s.customers.find((c) => c.id === id));

export const STAGES: { id: FunnelStage; label: string; description: string; color: string }[] = [
  { id: "conversando", label: "Conversando", description: "Primeiro contato e orçamento", color: "#363B6C" },
  { id: "andamento", label: "Em andamento", description: "Pedido combinado, falta fechar", color: "#A8A3E3" },
  { id: "finalizado", label: "Finalizado", description: "Venda fechada", color: "#5FD3A0" },
];
export const stageLabel = (s: FunnelStage) => STAGES.find((x) => x.id === s)?.label ?? s;

export const stageTone = (s: FunnelStage) => (s === "finalizado" ? "sucesso" : s === "andamento" ? "lavanda" : "indigo") as "sucesso" | "lavanda" | "indigo";
