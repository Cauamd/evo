"use client";

import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import FluidFieldBackground from "@/components/ui/fluid-field";

/**
 * Fundo fluido das telas de acesso: usa o componente fluid-field (iframe com o shader
 * aura-ui-fluid). O iframe é isolado, então o "pulso" do clique é feito por fora,
 * com um clarão de brilho no próprio iframe.
 */

interface FluidApi {
  /** Clarão rápido no fundo (~900ms) */
  pulse: () => void;
  /** Mantido por compatibilidade: o shader do iframe não aceita controle de velocidade */
  setSpeed: (n: number) => void;
}

const FluidContext = createContext<(FluidApi & { target: React.RefObject<HTMLDivElement | null> }) | null>(null);

export function FluidProvider({ children }: { children: ReactNode }) {
  const target = useRef<HTMLDivElement | null>(null);
  const pulse = useCallback(() => {
    const el = target.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.45)" }, { filter: "brightness(1)" }], { duration: 900, easing: "ease-in-out" });
  }, []);
  const setSpeed = useCallback(() => {}, []);
  const value = useMemo(() => ({ pulse, setSpeed, target }), [pulse, setSpeed]);
  return <FluidContext.Provider value={value}>{children}</FluidContext.Provider>;
}

export function useFluid(): FluidApi {
  const ctx = useContext(FluidContext);
  return ctx ?? { pulse: () => {}, setSpeed: () => {} };
}

export function FluidField() {
  const ctx = useContext(FluidContext);
  return (
    <div ref={ctx?.target} aria-hidden className="pointer-events-none fixed inset-0 z-0 bg-[#030306]">
      <FluidFieldBackground className="h-full w-full" />
    </div>
  );
}
