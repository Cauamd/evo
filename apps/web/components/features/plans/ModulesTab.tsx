"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Boxes, Check, FileBarChart, Globe, KanbanSquare, LayoutDashboard, MessageCircle, Package, Receipt, ShoppingBag, Truck, Users, UsersRound, type LucideIcon } from "lucide-react";
import { LANDING_LABEL, LANDING_MODELS, LANDING_OFFER, MODULE_OFFERS, evoWhatsApp, planById, planPriceLabel, planWhatsAppMessage, type LandingLevel } from "@/lib/plans";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Callout, Card } from "@/components/ui/primitives";
import { ToneProvider } from "@/components/ui/tone";

const ICONS: Record<string, LucideIcon> = { LayoutDashboard, KanbanSquare, ShoppingBag, Users, Package, Truck, Receipt, FileBarChart, Boxes, UsersRound };
const ease = [0.16, 1, 0.3, 1] as const;

/** Miniatura placeholder de um modelo de landing */
function ModelThumb({ colors }: { colors: readonly [string, string] }) {
  return (
    <svg viewBox="0 0 120 76" className="h-auto w-full rounded-[10px]" aria-hidden>
      <rect width="120" height="76" fill={colors[0]} />
      <rect x="8" y="8" width="30" height="5" rx="2.5" fill={colors[1]} opacity="0.9" />
      <rect x="80" y="8" width="32" height="5" rx="2.5" fill={colors[1]} opacity="0.35" />
      <rect x="8" y="24" width="60" height="7" rx="3" fill={colors[1]} />
      <rect x="8" y="35" width="48" height="4" rx="2" fill={colors[1]} opacity="0.4" />
      <rect x="8" y="46" width="26" height="9" rx="4.5" fill={colors[1]} />
      <rect x="76" y="22" width="36" height="36" rx="6" fill={colors[1]} opacity="0.25" />
    </svg>
  );
}

function LandingPicker({ level, setLevel, model, setModel }: { level: LandingLevel | null; setLevel: (l: LandingLevel | null) => void; model: string | null; setModel: (m: string) => void }) {
  const reduce = useReducedMotion();
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl bg-lav-clara text-indigo">
            <Globe className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div>
            <h3 className="t-h6 text-ink">{LANDING_OFFER.name} (avulso)</h3>
            <p className="mt-1 text-[14px] leading-[22px] text-ink-soft">{LANDING_OFFER.description}</p>
          </div>
        </div>
        <div role="radiogroup" aria-label="Nível da landing page" className="flex flex-wrap gap-2">
          {(Object.keys(LANDING_LABEL) as LandingLevel[]).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={level === l}
              onClick={() => setLevel(level === l ? null : l)}
              className={cn(
                "h-9 rounded-full border px-4 text-[14px] transition-colors",
                level === l ? "border-indigo bg-indigo text-lav-clara" : "border-[var(--line-light)] bg-white text-ink hover:border-[var(--line-light-hover)]",
              )}
            >
              {LANDING_LABEL[l]}
            </button>
          ))}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {level && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduce ? 0 : 0.28, ease }} className="overflow-hidden">
            <p className="mt-4 text-[14px] text-ink-soft">
              <span className="font-medium text-ink">{LANDING_LABEL[level]}:</span> {LANDING_OFFER.levels[level]}. Escolha um modelo:
            </p>
            <div role="radiogroup" aria-label="Modelo da landing page" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {LANDING_MODELS.map((m) => {
                const on = model === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setModel(m.id)}
                    className={cn(
                      "rounded-[14px] border bg-white p-2 text-left transition-[border-color,box-shadow]",
                      on ? "border-indigo shadow-[var(--shadow-soft-md)]" : "border-[var(--line-light)] hover:border-[var(--line-light-hover)]",
                    )}
                  >
                    <ModelThumb colors={m.colors} />
                    <span className="mt-2 flex items-center justify-between gap-1 px-1">
                      <span className="t-h6 text-[14px] text-ink">{m.name}</span>
                      {on && <Check className="h-4 w-4 text-indigo" strokeWidth={2.25} aria-hidden />}
                    </span>
                    <span className="block px-1 pb-1 text-[12px] text-ink-soft">{m.vibe}</span>
                  </button>
                );
              })}
            </div>
            <p className="t-caption mt-2 text-ink-soft">Modelos ilustrativos. A Evo envia exemplos reais pelo WhatsApp.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

export function ModulesTab() {
  const [selected, setSelected] = useState<string[]>([]);
  const [landing, setLanding] = useState<LandingLevel | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const all = selected.length === MODULE_OFFERS.length;
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const names = MODULE_OFFERS.filter((m) => selected.includes(m.id)).map((m) => m.name);
  const modelName = LANDING_MODELS.find((m) => m.id === model)?.name;
  if (landing) names.push(`Landing page ${LANDING_LABEL[landing]}${modelName ? ` (modelo ${modelName})` : ""}`);
  const count = names.length;
  const msg = `Olá! Quero um orçamento da Evo só com estes módulos: ${names.join(", ")}.`;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {MODULE_OFFERS.map((m, i) => {
          const Icon = ICONS[m.icon] ?? Package;
          const on = selected.includes(m.id);
          return (
            <motion.button
              key={m.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(m.id)}
              initial={{ opacity: 0, y: reduce ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : i * 0.035 }}
              whileTap={reduce ? undefined : { scale: 0.98 }}
              className={cn(
                "relative flex flex-col items-start rounded-card border bg-white p-5 text-left transition-[border-color,box-shadow,background-color] duration-200",
                on ? "border-indigo shadow-[var(--shadow-soft-md)]" : "border-[var(--line-light)] hover:border-[var(--line-light-hover)]",
              )}
            >
              <span className={cn("flex h-10 w-10 items-center justify-center rounded-ctl transition-colors", on ? "bg-indigo text-lav-clara" : "bg-lav-clara text-indigo")}>
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="t-h6 mt-4 pr-6 text-ink">{m.name}</span>
              <span className="mt-1 text-[14px] leading-[22px] text-ink-soft">{m.description}</span>
              <span className={cn("absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-[7px] border transition-colors", on ? "border-indigo bg-indigo" : "border-indigo/30 bg-white")} aria-hidden>
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5">
                  <motion.path d="M3.5 8.5l3 3 6-7" fill="none" stroke="#EAEDFE" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: on ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.22 }} />
                </svg>
              </span>
            </motion.button>
          );
        })}
      </div>

      <LandingPicker level={landing} setLevel={setLanding} model={model} setModel={setModel} />

      <AnimatePresence>
        {all && (
          <Callout tone="info" title="Vale mais a pena pelo plano." action={<Button size="sm" variant="secondary" href={evoWhatsApp(planWhatsAppMessage(planById("pro"), "mensal"))} external>Quero o Pro</Button>}>
            Com todos os módulos marcados, o plano sai mais em conta: o Pro custa {planPriceLabel(planById("pro"))} e o Completo já traz a Equipe.
          </Callout>
        )}
      </AnimatePresence>

      <div className="sticky bottom-4 z-20">
        <motion.div layout={!reduce} className="flex flex-col gap-3 rounded-card border border-[var(--line)] bg-base/95 p-4 text-lav-clara shadow-[var(--shadow-lg)] backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-[15px]" aria-live="polite">
            <span className="t-data inline-block text-lav-deco">{count}</span> {count === 1 ? "item selecionado" : "itens selecionados"}
            {count === 0 && <span className="text-lav-suave/70"> · toque nos cards para escolher</span>}
          </p>
          <ToneProvider value="dark">
            <Button variant="primary" href={count ? evoWhatsApp(msg) : undefined} external disabled={!count} onClick={(e) => !count && e.preventDefault()} icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />} aria-disabled={!count}>
              Pedir orçamento no WhatsApp
            </Button>
          </ToneProvider>
        </motion.div>
      </div>
    </div>
  );
}

