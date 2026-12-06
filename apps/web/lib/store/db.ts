"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { buildSeed, emptyData, type SeedData } from "../seed";

/**
 * "Banco" local. Toda leitura/escrita das telas passa pelos módulos
 * lib/store/{customers,products,sales,suppliers,purchases}.ts, que têm a
 * mesma forma de uma API (list, get, create, update, remove). Para ligar um
 * back-end, troque o corpo dessas funções por fetch() e mantenha as telas.
 */
export interface DBState extends SeedData {
  version: number;
}

const DATA_VERSION = 2;

export const useDB = create<DBState>()(
  persist(() => ({ ...buildSeed(), version: DATA_VERSION }), {
    name: "evo-data",
    storage: createJSONStorage(() => localStorage),
    version: DATA_VERSION,
    // v1 não tinha custo, custo por item vendido nem forma de pagamento:
    // como é tudo dado local de demonstração, recomeça com o exemplo novo.
    migrate: (persisted, from) => (from < 2 ? { ...buildSeed(), version: DATA_VERSION } : persisted) as DBState,
  }),
);

export const db = {
  get: () => useDB.getState(),
  set: (fn: (s: DBState) => Partial<DBState>) => useDB.setState((s) => fn(s)),
  resetToSample: () => useDB.setState({ ...buildSeed(), version: DATA_VERSION }),
  resetToEmpty: () => useDB.setState({ ...emptyData(), version: DATA_VERSION }),
};

/** Simula a latência de uma API (para skeletons e estados de carregamento) */
export const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
