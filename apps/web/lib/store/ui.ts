"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type OnboardingStep = "produto" | "cliente" | "venda" | "fornecedor" | "caixa" | "funcionario";

interface UIState {
  sidebarCollapsed: boolean;
  onboarding: Record<OnboardingStep, boolean>;
  checklistCollapsed: boolean;
  checklistHidden: boolean;
  tourDone: boolean;
  tourOpen: boolean;
  dismissedTips: string[];
  /** ids dos avisos do sininho que a pessoa excluiu */
  dismissedAlerts: string[];
  toggleSidebar: () => void;
  markStep: (s: OnboardingStep) => void;
  set: (patch: Partial<UIState>) => void;
  dismissTip: (id: string) => void;
  dismissAlerts: (ids: string[]) => void;
  restoreAlerts: (ids: string[]) => void;
}

export const useUI = create<UIState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      onboarding: { produto: false, cliente: false, venda: false, fornecedor: false, caixa: false, funcionario: false },
      checklistCollapsed: false,
      checklistHidden: false,
      tourDone: false,
      tourOpen: false,
      dismissedTips: [],
      dismissedAlerts: [],
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      markStep: (s) => {
        if (!get().onboarding[s]) set({ onboarding: { ...get().onboarding, [s]: true } });
      },
      set: (patch) => set(patch),
      dismissTip: (id) => set({ dismissedTips: [...get().dismissedTips, id] }),
      // guarda só os 300 mais recentes para a lista não crescer sem fim
      dismissAlerts: (ids) => set({ dismissedAlerts: [...new Set([...get().dismissedAlerts, ...ids])].slice(-300) }),
      restoreAlerts: (ids) => set({ dismissedAlerts: get().dismissedAlerts.filter((x) => !ids.includes(x)) }),
    }),
    {
      name: "evo-ui",
      storage: createJSONStorage(() => localStorage),
      // o tour aberto não é guardado: ao recarregar a página ele começa fechado
      partialize: (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "tourOpen")) as Partial<UIState>,
    },
  ),
);
