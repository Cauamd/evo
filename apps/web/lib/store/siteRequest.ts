"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { LandingLevel } from "../plans";

/**
 * Pedido de landing page. A Evo monta a página junto com o cliente pelo WhatsApp:
 * aqui fica só o rascunho das respostas, neste navegador e separado por empresa.
 */
export interface SiteContent {
  name: string;
  /** O que o negócio faz ou vende */
  segment: string;
  slogan: string;
  about: string;
  featured: string[];
  hours: string;
  address: string;
  whatsapp: string;
  instagram: string;
  /** Observações livres para a Evo */
  notes: string;
}

export interface SiteRequest {
  level: LandingLevel;
  model: string;
  content: SiteContent;
  /** Quando o cliente chamou a Evo no WhatsApp pela última vez */
  requestedAt?: string;
}

const EMPTY: SiteRequest = {
  level: "basica",
  model: "aurora",
  content: { name: "", segment: "", slogan: "", about: "", featured: [], hours: "", address: "", whatsapp: "", instagram: "", notes: "" },
};

const useStore = create<{ byCompany: Record<string, SiteRequest> }>()(
  persist(() => ({ byCompany: {} as Record<string, SiteRequest> }), { name: "evo-site-request", storage: createJSONStorage(() => localStorage), version: 1 }),
);

export function useSiteRequest(companyId: string | null) {
  const request = useStore((s) => (companyId ? s.byCompany[companyId] : undefined)) ?? EMPTY;
  const update = (fn: (r: SiteRequest) => SiteRequest) => {
    if (companyId) useStore.setState((s) => ({ byCompany: { ...s.byCompany, [companyId]: fn(s.byCompany[companyId] ?? EMPTY) } }));
  };
  return {
    request,
    setContent: (p: Partial<SiteContent>) => update((r) => ({ ...r, content: { ...r.content, ...p } })),
    setModel: (model: string) => update((r) => ({ ...r, model })),
    setLevel: (level: LandingLevel) => update((r) => ({ ...r, level })),
    markRequested: () => update((r) => ({ ...r, requestedAt: new Date().toISOString() })),
  };
}
