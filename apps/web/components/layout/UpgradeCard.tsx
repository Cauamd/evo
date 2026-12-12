"use client";

import { motion } from "framer-motion";
import { Crown } from "lucide-react";
import { PLAN_LABEL, type PlanId } from "@evo/core";
import { useSubscription } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { ToneProvider } from "@/components/ui/tone";

/** Próximo plano acima do atual (para o texto do botão). */
const PROXIMO: Record<PlanId, PlanId | null> = { essencial: "pro", pro: "completo", completo: "deluxe", deluxe: null };

/** Card de upgrade no rodapé da sidebar. Lê a assinatura real da empresa; no Deluxe pago ele some. */
export function UpgradeCard({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { data: sub } = useSubscription();
  if (!sub) return null;

  const emTeste = sub.state === "trial";
  const proximo = PROXIMO[sub.plan];
  if (!emTeste && !proximo) return null; // Deluxe pago: nada a oferecer

  const titulo = emTeste ? "Escolher um plano" : `Virar ${PLAN_LABEL[proximo!]}`;
  const dias = sub.daysLeft === null ? null : Math.max(0, sub.daysLeft);

  if (collapsed) {
    return (
      <ToneProvider value="dark">
        <div className="group relative flex justify-center">
          <Button href="/planos" variant="primary" size="icon" aria-label={titulo}>
            <Crown className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </Button>
          <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-surface-2 px-2.5 py-1.5 text-[13px] text-lav-clara opacity-0 shadow-[var(--shadow-md)] transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            {titulo}
          </span>
        </div>
      </ToneProvider>
    );
  }

  return (
    <ToneProvider value="dark">
      <div className="relative overflow-hidden rounded-card border border-[var(--line)] bg-surface-1 p-4" data-tour="upgrade">
        {/* brilho que passa a cada ~8s */}
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-lav-deco/15 to-transparent"
          initial={{ x: "-60%" }}
          animate={{ x: "420%" }}
          transition={{ duration: 1.4, ease: "easeInOut", repeat: Infinity, repeatDelay: 8 }}
        />
        <span className="flex h-9 w-9 items-center justify-center rounded-ctl border border-[var(--line)] bg-surface-2 text-lav-deco">
          <Crown className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
        </span>
        <p className="t-h5 mt-3 text-lav-clara">{titulo}</p>
        <p className="t-caption mt-1 text-lav-suave/85">
          Desbloqueie mais módulos, relatórios e usuários.
          {emTeste && dias !== null && (
            <span className="t-data mt-1.5 block text-[12px] text-lav-deco">
              Teste grátis · {dias} dia{dias === 1 ? "" : "s"}
            </span>
          )}
        </p>
        <Button href="/planos" variant="primary" size="sm" className="mt-3 w-full" onClick={onNavigate}>
          {titulo}
        </Button>
      </div>
    </ToneProvider>
  );
}
