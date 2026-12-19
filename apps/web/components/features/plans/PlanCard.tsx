"use client";

import { forwardRef, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Layers, Loader2, Lock, Star } from "lucide-react";
import Link from "next/link";
import {
  FEATURE_HREF,
  featuresIntroducedIn,
  freeMonths,
  isFree,
  limitText,
  money2,
  monthlyOnAnnual,
  previousPlan,
  type Billing,
  type LimitKind,
  type Plan,
} from "@/lib/plans";
import { cn } from "@/lib/format";
import { DrawCheck, Pill, PriceTag } from "./PlanBits";

export type CardState = "idle" | "loading" | "chosen" | "dimmed" | "done";

interface Props {
  plan: Plan;
  billing: Billing;
  index: number;
  state: CardState;
  current: boolean;
  suggested: boolean;
  pending: boolean;
  /** CTA coral: só um por tela */
  primary: boolean;
  /** O overlay de assinatura assumiu a superfície do card (shared element) */
  lifted: boolean;
  onChoose: () => void;
}

const ease = [0.16, 1, 0.3, 1] as const;
const LIMIT_ROWS: LimitKind[] = ["produtos", "clientes", "vendasMes", "usuarios"];

export const PlanCard = forwardRef<HTMLDivElement, Props>(function PlanCard({ plan, billing, index, state, current, suggested, pending, primary, lifted, onChoose }, ref) {
  const reduce = useReducedMotion();
  const deluxe = !!plan.highlight;
  const free = isFree(plan);
  const dark = deluxe;

  const prev = previousPlan(plan.id);
  const news = featuresIntroducedIn(plan.id);
  const proFeatures = featuresIntroducedIn("pro");
  const price = plan.price[billing];
  const months = freeMonths(plan);

  // pausa o brilho do Deluxe quando o card sai da tela e ajusta o curso do feixe à altura do card
  const surfaceRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = surfaceRef.current;
    if (!deluxe || !el || typeof IntersectionObserver === "undefined" || typeof ResizeObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-offscreen", !e.isIntersecting));
    io.observe(el);
    // skewX(-18deg) desloca o feixe em tan(18°) × meia altura no topo e na base do card
    const ro = new ResizeObserver(() => el.style.setProperty("--beam-shift", `${Math.ceil(Math.tan((18 * Math.PI) / 180) * (el.offsetHeight / 2))}px`));
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, [deluxe]);

  const lift = state === "chosen" || state === "loading";
  const dim = state === "dimmed";

  // um só elemento arredondado por card: fundo, borda (gradiente no Deluxe) e sombra
  const surface = cn(
    "plan-card relative h-full",
    dark ? "text-lav-clara" : "text-ink",
    deluxe ? "plan-card--deluxe" : free ? "border border-[var(--line-light)] bg-white/70" : cn("border bg-white shadow-[var(--shadow-soft-sm)]", suggested ? "border-indigo/60" : "border-[var(--line-light)]"),
  );

  const ctaLabel = current ? "Seu plano atual" : pending ? "Aguardando confirmação" : plan.cta;
  const ctaCls = primary
    ? "border border-transparent bg-coral text-ink hover:bg-coral-hover active:bg-coral-press"
    : dark
      ? "border border-lav-deco/40 text-lav-clara hover:border-lav-deco/70 hover:bg-surface-2"
      : free
        ? "border border-[var(--line-light)] bg-white text-ink hover:border-[var(--line-light-hover)]"
        : "border border-[var(--line-light)] bg-white text-ink hover:border-[var(--line-light-hover)]";

  const body = (
    <div ref={surfaceRef} className={surface}>
      {/* âncora invisível do shared element: o overlay de assinatura nasce do retângulo do card */}
      {!lifted && <motion.div aria-hidden layoutId={reduce ? undefined : `plan-surface-${plan.id}`} className="pointer-events-none absolute inset-0" />}

      <div className="plan-card__body relative flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={cn("t-h4", free && "text-ink/80")}>{plan.name}</h2>
          <div className="flex flex-wrap gap-1.5">
            <Pill tone={dark ? "dark" : free ? "light" : "accent"}>{plan.badge}</Pill>
            <Pill tone={dark ? "dark" : "light"}>{suggested && !current ? "Sugerido para você" : null}</Pill>
            <Pill tone={dark ? "dark" : "light"}>{current ? "Seu plano" : null}</Pill>
            <Pill tone="warn">{pending ? "Aguardando confirmação" : null}</Pill>
          </div>
        </div>
        <p className={cn("mt-2 min-h-[48px] text-[15px] leading-6", dark ? "text-lav-suave" : "text-ink-soft")}>{plan.audience}</p>

        {free ? (
          <div className="mt-5">
            <p className="text-[30px] leading-9 tracking-[-0.03em]">
              <span className="t-data">R$ 0</span>
            </p>
            <p className="t-caption mt-1 min-h-[20px] text-ink-soft">Sem cartão e sem prazo para acabar.</p>
          </div>
        ) : (
          <div className="mt-5">
            <PriceTag
              value={price}
              suffix={billing === "mensal" ? "/mês" : "/ano"}
              className="whitespace-nowrap text-[28px] leading-9 tracking-[-0.03em]"
              suffixClass={cn("text-[15px] tracking-normal", dark ? "text-lav-suave" : "text-ink-soft")}
            />
            <p className={cn("t-caption mt-1 min-h-[20px]", dark ? "text-lav-suave/80" : "text-ink-soft")}>
              {billing === "anual" ? `Sai por R$ ${money2(monthlyOnAnnual(plan))}/mês · ${months} meses grátis` : `ou R$ ${money2(plan.price.anual)} no anual`}
            </p>
          </div>
        )}

        <div className="mt-6 space-y-3 text-[15px] leading-6">
          {free && (
            <>
              <ul className="space-y-2.5">
                {[plan.modulesSummary, ...LIMIT_ROWS.map((k) => `Até ${limitText(plan.limits[k], k)}`), "Recibos com “Feito com Evo”"].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-ink/80">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-ink-soft" strokeWidth={2} aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
              <p className="t-caption pt-2 text-ink-soft">Não inclui:</p>
              <ul className="space-y-2" aria-label="Não incluso no Essencial">
                {proFeatures.slice(0, 5).map((f) => (
                  <li key={f.id} className="flex items-start gap-2.5 text-ink-soft/60">
                    <Lock className="mt-1 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
                    <span>
                      {f.name}
                      <span className="sr-only"> (não incluso)</span>
                    </span>
                  </li>
                ))}
                <li className="pl-6 text-[13px] text-ink-soft/60">Equipe, relatórios, estoque e caixa</li>
              </ul>
            </>
          )}

          {!free && prev && (
            <p className={cn("flex items-center gap-2.5 rounded-[12px] px-3 py-2", dark ? "bg-white/[0.06] text-lav-suave" : "bg-lav-clara/70 text-ink")}>
              <Layers className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span>
                {deluxe ? "Tudo do Completo" : `Tudo do ${prev.name}`}, mais:
              </span>
            </p>
          )}

          {!free && (
            <ul className="space-y-2.5">
              <li className="flex items-start gap-2.5">
                <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full", dark ? "bg-lav-deco/20 text-lav-deco" : "bg-lav-clara text-indigo")}>
                  <DrawCheck delay={0.3 + index * 0.08} className="h-3 w-3" />
                </span>
                <span className="font-medium">{plan.modulesSummary}</span>
              </li>
              {!deluxe &&
                news.map((f, i) => (
                  <li key={f.id} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lav-clara text-indigo">
                      <DrawCheck delay={0.38 + index * 0.08 + i * 0.07} className="h-3 w-3" />
                    </span>
                    {f.name}
                  </li>
                ))}
            </ul>
          )}

          {deluxe && (
            <div className="rounded-[18px] border border-lav-deco/25 bg-white/[0.04] p-4">
              <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-lav-deco">
                <Star className="h-4 w-4 fill-lav-deco" strokeWidth={1.5} aria-hidden />
                Só no Deluxe
              </p>
              <ul className="mt-3 space-y-3">
                {news.map((f, i) => {
                  const href = FEATURE_HREF[f.id];
                  const body = (
                    <>
                      <Star className="mt-1 h-3.5 w-3.5 shrink-0 text-lav-deco" strokeWidth={1.75} aria-hidden />
                      <span>
                        <span className="block text-[14px] font-medium leading-5 text-lav-clara">
                          {f.name}
                          {href && <span className="ml-1 text-[12px] font-normal text-lav-deco underline-offset-2 group-hover:underline">ver como fica →</span>}
                        </span>
                        <span className="block text-[13px] leading-5 text-lav-suave/85">{f.benefit}</span>
                      </span>
                    </>
                  );
                  return (
                    <motion.li key={f.id} initial={{ opacity: 0, x: reduce ? 0 : -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduce ? 0 : 0.35 + i * 0.05 }}>
                      {href ? (
                        <Link href={href} className="group flex items-start gap-2.5 rounded-[8px] focus-visible:outline-2 focus-visible:outline-lav-deco">
                          {body}
                        </Link>
                      ) : (
                        <span className="flex items-start gap-2.5">{body}</span>
                      )}
                    </motion.li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>

      <PlanCardFooter
        label={ctaLabel}
        planName={plan.name}
        state={state}
        disabled={current || state === "loading" || state === "dimmed"}
        className={current ? (dark ? "border border-white/15 text-lav-suave" : "border border-[var(--line-light)] text-ink-soft") : ctaCls}
        onClick={onChoose}
      />
    </div>
  );

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: reduce ? 0 : 22 }}
      animate={{
        opacity: dim ? 0.45 : 1,
        y: lift && !reduce ? -8 : 0,
      }}
      transition={{ delay: state === "idle" && !reduce ? 0.08 * index : 0, duration: 0.45, ease }}
      className={cn("h-full", !deluxe && "xl:py-4")}
    >
      {body}
    </motion.div>
  );
});

/**
 * Rodapé único de todos os cards de plano: botão sempre com 100% da largura interna,
 * mesmo padding e raio em todos os planos, sem transform e com quebra de linha permitida.
 */
function PlanCardFooter({
  label,
  planName,
  state,
  disabled,
  className,
  onClick,
}: {
  label: string;
  planName: string;
  state: CardState;
  disabled: boolean;
  className: string;
  onClick: () => void;
}) {
  return (
    <div className="plan-card__footer">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-busy={state === "loading"}
        aria-label={state === "loading" ? `Preparando o ${planName}` : state === "done" ? "Pronto" : undefined}
        className={cn(
          "plan-card__cta plan-btn transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo disabled:cursor-default",
          className,
        )}
      >
        {state === "loading" ? (
          <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={2} aria-hidden />
        ) : state === "done" ? (
          <Check className="h-[18px] w-[18px]" strokeWidth={2.5} aria-hidden />
        ) : (
          label
        )}
      </button>
    </div>
  );
}
