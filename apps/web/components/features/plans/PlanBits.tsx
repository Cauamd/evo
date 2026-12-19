"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import type { Billing } from "@/lib/plans";
import { money2 } from "@/lib/plans";
import { cn } from "@/lib/format";

/** Mensal/Anual como pílula deslizante. O selo "2 meses grátis" pulsa uma vez ao aparecer. */
export function BillingToggle({ value, onChange, months }: { value: Billing; onChange: (b: Billing) => void; months: number }) {
  const reduce = useReducedMotion();
  const items: { v: Billing; label: string }[] = [
    { v: "mensal", label: "Mensal" },
    { v: "anual", label: "Anual" },
  ];
  return (
    <div role="radiogroup" aria-label="Ciclo de pagamento" className="inline-flex items-center gap-1 rounded-full border border-[var(--line-light)] bg-white p-1 shadow-[var(--shadow-soft-sm)]">
      {items.map(({ v, label }) => {
        const on = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                onChange(v === "mensal" ? "anual" : "mensal");
              }
            }}
            className={cn("relative flex h-10 items-center gap-2 rounded-full px-5 text-[15px] transition-colors", on ? "text-lav-clara" : "text-ink hover:text-indigo")}
          >
            {on && <motion.span layoutId="billing-pill" className="absolute inset-0 rounded-full bg-ink" transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 36 }} />}
            <span className="relative">{label}</span>
            {v === "anual" && months > 0 && (
              <motion.span
                className={cn("relative rounded-full px-2 py-0.5 text-[12px] font-semibold", on ? "bg-sucesso text-ink" : "bg-sucesso/20 text-sucesso-ink")}
                initial={false}
                animate={reduce ? undefined : { scale: [1, 1.14, 1] }}
                transition={{ delay: 0.6, duration: 0.6, times: [0, 0.4, 1] }}
              >
                {months} meses grátis
              </motion.span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Preço com contagem animada ao trocar o ciclo. O número visível é decorativo;
 * leitores de tela ouvem só o valor final, pela região aria-live.
 */
export function PriceTag({ value, suffix, className, suffixClass }: { value: number; suffix: string; className?: string; suffixClass?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = value;
    if (reduce || from === value) {
      el.textContent = money2(value);
      return;
    }
    const c = animate(from, value, { duration: 0.7, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = money2(Math.round(v * 100) / 100)) });
    return () => c.stop();
  }, [value, reduce]);
  return (
    <p className={className}>
      <span aria-hidden className="t-data">
        R$ <span ref={ref}>{money2(value)}</span>
      </span>
      <span aria-hidden className={suffixClass}>
        {suffix}
      </span>
      <span className="sr-only" aria-live="polite">
        R$ {money2(value)}
        {suffix}
      </span>
    </p>
  );
}

/** Check com traço desenhado (stroke draw), em cascata pelo `delay` */
export function DrawCheck({ delay = 0, className }: { delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden>
      <motion.path
        d="M3.5 8.5l3 3 6-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : delay, ease: "easeOut" }}
      />
    </svg>
  );
}

/** Pílula de selo: não renderiza nada sem texto (corrige a pílula vazia no Deluxe) */
export function Pill({ children, tone }: { children?: string | false | null; tone: "light" | "dark" | "accent" | "warn" }) {
  if (!children) return null;
  const cls = {
    light: "bg-lav-clara text-indigo",
    dark: "bg-white/10 text-lav-clara ring-1 ring-white/15",
    accent: "bg-ink text-lav-clara",
    warn: "bg-[#FFF8E5] text-aviso-ink",
  }[tone];
  return <span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold", cls)}>{children}</span>;
}
