"use client";

import { create } from "zustand";
import { Lock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { NAV } from "@/lib/nav";
import { minPlanFor } from "@/lib/plans";
import type { ModuleId } from "@/lib/types";

interface LockState {
  module: ModuleId | null;
  open: (m: ModuleId) => void;
  close: () => void;
}
export const useLockModal = create<LockState>()((set) => ({
  module: null,
  open: (module) => set({ module }),
  close: () => set({ module: null }),
}));

export function LockedModuleModal() {
  const { module, close } = useLockModal();
  const item = NAV.find((n) => n.module === module);
  const plan = module ? minPlanFor(module) : null;
  return (
    <Modal
      open={!!module}
      onClose={close}
      size="sm"
      title={`Este módulo faz parte do plano ${plan?.name ?? "Pro"}`}
      description={`${item?.label ?? "Este módulo"} não está liberado no seu plano atual. Mude de plano para usar.`}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Agora não
          </Button>
          <Button variant="primary" href="/planos" onClick={close}>
            Ver planos
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-[14px] bg-lav-clara px-4 py-3 text-[14px] leading-[22px] text-ink">
        <Lock className="h-5 w-5 shrink-0 text-indigo" strokeWidth={1.75} aria-hidden />
        Seus dados continuam salvos. Ao mudar de plano, o módulo abre na hora.
      </div>
    </Modal>
  );
}

/** Tela mostrada quando alguém abre direto a URL de um módulo travado */
export function LockedScreen({ module }: { module: ModuleId }) {
  const item = NAV.find((n) => n.module === module);
  const plan = minPlanFor(module);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-card bg-white text-indigo shadow-[var(--shadow-soft-md)]">
        <Lock className="h-6 w-6" strokeWidth={1.75} aria-hidden />
      </span>
      <h1 className="t-h3 mt-5 text-ink">{item?.label} faz parte do plano {plan.name}</h1>
      <p className="mt-2 max-w-md text-ink-soft">Mude de plano para liberar este módulo. Seus dados continuam salvos.</p>
      <Button variant="primary" href="/planos" className="mt-6">
        Ver planos
      </Button>
    </div>
  );
}
