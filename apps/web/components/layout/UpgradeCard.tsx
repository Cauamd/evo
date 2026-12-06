"use client";

import { motion } from "framer-motion";
import { Crown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ToneProvider } from "@/components/ui/tone";
import { useUI, TRIAL_DAYS } from "@/lib/store/ui";
import { PLAN_LABEL } from "@/lib/plans";
import { daysBetween, cn } from "@/lib/format";

/** Card "Virar Pro" no rodapé da sidebar (equivalente ao "Upgrade to Pro" da referência) */
export function UpgradeCard({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const plan = useUI((s) => s.plan);
  const trialStartedAt = useUI((s) => s.trialStartedAt);
  const left = Math.max(0, TRIAL_DAYS - daysBetween(trialStartedAt, new Date()));
  const isTop = plan === "pro" || plan === "completo";

  if (collapsed) {
    return (
      <ToneProvider value="dark">
        <div className="group relative flex justify-center">
          <Button
            href="/planos"
            variant={isTop ? "ghost" : "primary"}
            size="icon"
            aria-label={isTop ? `Plano ${PLAN_LABEL[plan]}` : "Virar Pro"}
            className={cn(isTop && "border border-[var(--line)]")}
          >
            <Crown className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </Button>
          <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-surface-2 px-2.5 py-1.5 text-[13px] text-lav-clara opacity-0 shadow-[var(--shadow-md)] transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            {isTop ? `Plano ${PLAN_LABEL[plan]}` : "Virar Pro"}
          </span>
        </div>
      </ToneProvider>
    );
  }

  if (isTop) {
    return (
      <div className="rounded-card border border-[var(--line)] bg-surface-1 p-4">
        <div className="flex items-center gap-2 text-lav-clara">
          <Crown className="h-[18px] w-[18px] text-lav-deco" strokeWidth={1.75} aria-hidden />
          <span className="t-h6">Plano {PLAN_LABEL[plan]} ativo</span>
        </div>
        <p className="t-caption mt-1 text-lav-suave/80">Todos os módulos liberados.</p>
      </div>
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
        <p className="t-h5 mt-3 text-lav-clara">Virar Pro</p>
        <p className="t-caption mt-1 text-lav-suave/85">
          Desbloqueie todos os módulos e relatórios.
          {plan === "teste" && (
            <span className="t-data mt-1.5 block text-[12px] text-lav-deco">
              {PLAN_LABEL.teste} · {left} dia{left === 1 ? "" : "s"}
            </span>
          )}
        </p>
        <Button href="/planos" variant="primary" size="sm" className="mt-3 w-full" onClick={onNavigate}>
          Virar Pro
        </Button>
      </div>
    </ToneProvider>
  );
}
