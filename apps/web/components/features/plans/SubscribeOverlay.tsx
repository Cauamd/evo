"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lock, LockOpen, MessageCircle, Volume2, VolumeX, X } from "lucide-react";
import { Cube } from "@/components/brand/Logo";
import { useFocusTrap } from "@/components/ui/Modal";
import { LEVEL_LABEL, MODULE_OFFERS, evoWhatsApp, featuresIntroducedIn, offerLevel, planPriceLabel, planWhatsAppMessage, type Billing, type Plan } from "@/lib/plans";
import { cn } from "@/lib/format";

/** Confete leve em canvas (~1,5 s), nas cores Evo. Sem biblioteca. */
function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = window.innerWidth * dpr;
    c.height = window.innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ["#5f63f2", "#a8a3e3", "#eaedfe", "#8fa8ff", "#c6c9e7"];
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.32;
    const parts = Array.from({ length: 120 }, () => {
      const a = Math.random() * Math.PI * 2;
      const v = 4 + Math.random() * 7;
      return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, w: 5 + Math.random() * 5, h: 3 + Math.random() * 4, c: colors[(Math.random() * colors.length) | 0] };
    });
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = (t - start) / 1500;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (k >= 1) return;
      ctx.globalAlpha = 1 - k * k;
      for (const p of parts) {
        p.vy += 0.22;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[2] h-full w-full" />;
}

/** "clique" curto via Web Audio (só se a pessoa ligar o som) */
function tick(ctx: AudioContext, i: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = 520 + i * 40;
  g.gain.setValueAtTime(0.05, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.13);
}

interface Props {
  plan: Plan;
  billing: Billing;
  onClose: () => void;
  onFinish: () => void;
}

/**
 * Tela cheia em "vidro" que nasce do card escolhido (shared layoutId).
 * Reduced-motion: tudo vira fade simples e não há confete.
 */
export function SubscribeOverlay({ plan, billing, onClose, onFinish }: Props) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(true, ref, onClose);

  const items = [
    ...MODULE_OFFERS.flatMap((o) => {
      const l = offerLevel(plan, o);
      return l ? [`${o.name} · ${LEVEL_LABEL[l]}`] : [];
    }),
    ...(plan.highlight ? featuresIntroducedIn(plan.id).slice(0, 4).map((f) => f.name) : []),
  ];
  const [unlocked, setUnlocked] = useState(() => (reduce ? items.length : 0));
  const [sound, setSound] = useState(false);
  const soundRef = useRef(false);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (reduce) return;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      i += 1;
      setUnlocked(i);
      if (soundRef.current) {
        audio.current ??= new AudioContext();
        tick(audio.current, i);
      }
      // vibração curta no app (no PC o navegador ignora)
      navigator.vibrate?.(8);
      if (i < items.length) timer = setTimeout(step, 230);
    };
    timer = setTimeout(step, 900);
    return () => clearTimeout(timer);
  }, [reduce, items.length]);

  useEffect(() => () => void audio.current?.close(), []);

  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };

  return (
    <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby="sub-title" className="fixed inset-0 z-[90]" {...fade} transition={{ duration: 0.25 }}>
      <div className="absolute inset-0 bg-base/50 backdrop-blur-md" aria-hidden />
      {/* vidro: nasce do card escolhido (shared layoutId), mesmo raio dos cards */}
      <motion.div
        layoutId={reduce ? undefined : `plan-surface-${plan.id}`}
        className="absolute inset-0 border border-white/10 bg-[rgba(18,20,58,0.78)] shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:inset-6"
        style={{ borderRadius: "var(--plan-radius)" }}
        transition={{ type: "spring", stiffness: 240, damping: 30 }}
        aria-hidden
      />
      {/* confete numa camada própria: só ela corta (overflow hidden) e não recebe clique */}
      {!reduce && (
        <div className="pointer-events-none fixed inset-0 z-[2] overflow-hidden" aria-hidden>
          <Confetti />
        </div>
      )}
      {/* fechar: fixo no canto, fora da área que rola */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="fixed right-4 z-[5] flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-surface-1/80 text-lav-clara backdrop-blur transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-deco sm:right-10"
        style={{ top: "max(16px, env(safe-area-inset-top))" }}
      >
        <X className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      </button>
      {/* área rolável: o painel usa margin auto, então centraliza quando cabe e rola quando não cabe */}
      <div
        className="scroll-thin-dark fixed inset-0 z-[3] flex overflow-y-auto px-4 sm:px-10"
        style={{ paddingTop: "max(24px, env(safe-area-inset-top))", paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <div className="m-auto w-full max-w-[680px] py-8 text-lav-clara">
        <motion.div initial={{ opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.3, duration: 0.35 }} className="flex flex-col items-center text-center">
          {/* o cubo pulsa uma vez e nunca gira */}
          <motion.span className="flex h-14 shrink-0 items-center overflow-visible" initial={{ scale: 1 }} animate={reduce ? undefined : { scale: [1, 1.16, 1] }} transition={{ delay: 0.45, duration: 0.6 }}>
            <Cube size={56} />
          </motion.span>
          <h2 id="sub-title" data-autofocus tabIndex={-1} className="t-h3 mt-5 outline-none [text-wrap:balance]">
            Boa escolha! Vamos liberar o {plan.name}
          </h2>
          <p className="mt-2 text-[15px] text-lav-suave">Olha o que abre para você:</p>
        </motion.div>

        <ul className="mx-auto mt-6 grid w-full max-w-[560px] gap-2 sm:grid-cols-2" aria-label={`O que o ${plan.name} libera`}>
          {items.map((t, i) => {
            const on = i < unlocked;
            return (
              <motion.li
                key={t}
                initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduce ? 0 : 0.5 + i * 0.04 }}
                className={cn("flex items-center gap-3 rounded-[14px] border px-3.5 py-2 text-[14px] transition-colors duration-300", on ? "border-lav-deco/40 bg-white/[0.07]" : "border-white/10 bg-white/[0.02] text-lav-suave/70")}
              >
                <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08]">
                  <AnimatePresence mode="wait" initial={false}>
                    {on ? (
                      <motion.span key="open" initial={{ scale: reduce ? 1 : 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-sucesso">
                        <LockOpen className="h-4 w-4" strokeWidth={2} aria-hidden />
                      </motion.span>
                    ) : (
                      <motion.span key="lock" exit={{ scale: reduce ? 1 : 0.4, opacity: 0 }} className="text-lav-suave/70">
                        <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                {t}
                <span className="sr-only">{on ? " (liberado)" : ""}</span>
              </motion.li>
            );
          })}
        </ul>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 0.7 }} className="mx-auto mt-6 w-full max-w-[460px]">
          <dl className="grid grid-cols-2 gap-3 rounded-[18px] border border-white/10 bg-white/[0.05] p-4 text-[14px]">
            <div>
              <dt className="text-lav-suave/80">Plano</dt>
              <dd className="t-h6 mt-0.5">{plan.name}</dd>
            </div>
            <div>
              <dt className="text-lav-suave/80">Ciclo</dt>
              <dd className="t-h6 mt-0.5 capitalize">{billing}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-lav-suave/80">Valor</dt>
              <dd className="t-data mt-0.5 text-[22px]">{planPriceLabel(plan, billing)}</dd>
            </div>
          </dl>
          <p className="t-caption mt-3 text-center text-lav-suave/80">A Evo confirma o pagamento pelo WhatsApp e o seu plano muda sozinho.</p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row [&>*:first-child]:mt-auto [&>*:last-child]:mb-auto">
            <button type="button" onClick={onClose} className="plan-btn border border-lav-deco/40 text-lav-clara transition-colors hover:border-lav-deco/70 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-deco">
              Voltar
            </button>
            <a
              href={evoWhatsApp(planWhatsAppMessage(plan, billing))}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onFinish}
              className="plan-btn bg-coral text-ink transition-colors hover:bg-coral-hover active:bg-coral-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-clara"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              Finalizar pelo WhatsApp
            </a>
          </div>
          <button
            type="button"
            onClick={() => setSound((s) => !s)}
            aria-pressed={sound}
            className="mx-auto mt-4 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] text-lav-suave/80 hover:bg-white/[0.06] hover:text-lav-clara"
          >
            {sound ? <Volume2 className="h-4 w-4" strokeWidth={1.75} aria-hidden /> : <VolumeX className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
            Som {sound ? "ligado" : "desligado"}
          </button>
        </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
