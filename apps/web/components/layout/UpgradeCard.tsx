"use client";

import { motion } from "framer-motion";
import { Crown, Hourglass } from "lucide-react";
import { useSubscription } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { ToneProvider } from "@/components/ui/tone";
import { PLAN_LABEL } from "@/lib/plans";
import { cn } from "@/lib/format";

/** Card "Virar Pro" no rodapé da sidebar (equivalente ao "Upgrade to Pro" da referência) */
export function UpgradeCard({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { data: sub } = useSubscription();
  if (!sub) return null;
  const plan = sub.state === "trial" ? "teste" : sub.plan;
  const left = Math.max(0, sub.daysLeft ?? 0);
  const request = sub.requestedPlan ? { plan: sub.requestedPlan } : null;
  const isTop = plan === "deluxe";
  const cta = plan === "pro" || plan === "completo" ? "Ir para o Deluxe" : "Virar Pro";

  if (request) {
    const label = `Plano ${PLAN_LABEL[request.plan]} · aguardando confirmação`;
    if (collapsed) {
      return (
        <ToneProvider value="dark">
          <div className="group relative flex justify-center">
            <Button href="/assinatura" variant="ghost" size="icon" aria-label={label} className="border border-[var(--line)]">
              <Hourglass className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </Button>
            <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-surface-2 px-2.5 py-1.5 text-[13px] text-lav-clara opacity-0 shadow-[var(--shadow-md)] transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              {label}
            </span>
          </div>
        </ToneProvider>
      );
    }
    return (
      <ToneProvider value="dark">
        <div className="rounded-card border border-[var(--line)] bg-surface-1 p-4" role="status">
          <div className="flex items-center gap-2 text-lav-clara">
            <Hourglass className="h-[18px] w-[18px] text-lav-deco" strokeWidth={1.75} aria-hidden />
            <span className="t-h6">Plano {PLAN_LABEL[request.plan]}</span>
          </div>
          <p className="t-caption mt-1 text-lav-suave/85">A Evo confirma o pagamento e o plano muda sozinho.</p>
          <Button href="/assinatura" variant="secondary" size="sm" className="mt-3 w-full" onClick={onNavigate}>
            Ver meu pedido
          </Button>
        </div>
      </ToneProvider>
    );
  }

  if (collapsed) {
    return (
      <ToneProvider value="dark">
        <div className="group relative flex justify-center">
          <Button
            href="/planos"
            variant={isTop ? "ghost" : "primary"}
            size="icon"
            aria-label={isTop ? `Plano ${PLAN_LABEL[plan]}` : cta}
            className={cn(isTop && "border border-[var(--line)]")}
          >
            <Crown className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </Button>
          <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-surface-2 px-2.5 py-1.5 text-[13px] text-lav-clara opacity-0 shadow-[var(--shadow-md)] transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            {isTop ? `Plano ${PLAN_LABEL[plan]}` : cta}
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
        <p className="t-caption mt-1 text-lav-suave/80">Tudo no nível Avançado.</p>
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
        <p className="t-h5 mt-3 text-lav-clara">{cta}</p>
        <p className="t-caption mt-1 text-lav-suave/85">
          {plan === "pro" || plan === "completo" ? "Libere o nível Avançado em tudo." : plan === "essencial" ? "Sem limites e com todos os módulos." : "Desbloqueie todos os módulos e relatórios."}
          {plan === "teste" && (
            <span className="t-data mt-1.5 block text-[12px] text-lav-deco">
              {PLAN_LABEL.teste} · {left} dia{left === 1 ? "" : "s"}
            </span>
          )}
        </p>
        <Button href="/planos" variant="primary" size="sm" className="mt-3 w-full" onClick={onNavigate}>
          {cta}
        </Button>
      </div>
    </ToneProvider>
  );
}
