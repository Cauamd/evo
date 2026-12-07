"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AtSign, Check, ChevronDown, FileBarChart, KanbanSquare, LayoutDashboard, Mail, MessageCircle, Package, Receipt, ShoppingBag, Truck, Users, type LucideIcon } from "lucide-react";
import { EVO_CONTACT, MODULE_OFFERS, PLANS, PLAN_LABEL, evoWhatsApp, planPriceLabel, type Plan } from "@/lib/plans";
import { useUI } from "@/lib/store/ui";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Badge, Callout, Card, SectionTag, Tabs, TwoTone } from "@/components/ui/primitives";
import { ToneProvider } from "@/components/ui/tone";

const ICONS: Record<string, LucideIcon> = { LayoutDashboard, KanbanSquare, ShoppingBag, Users, Package, Truck, Receipt, FileBarChart };

const FAQ = [
  { q: "Posso trocar de plano depois?", a: "Pode, quando quiser. Seus dados continuam todos salvos e os módulos abrem ou fecham na hora da troca." },
  { q: "Posso pagar só pelos módulos que uso?", a: "Pode. Na aba “Só módulos” você escolhe o que precisa e pede o orçamento no WhatsApp. Se escolher quase tudo, eu te aviso quando o plano sair mais em conta." },
  { q: "Como funciona o suporte?", a: "Pelo WhatsApp, em horário comercial. No plano Completo o atendimento é prioritário e tem acompanhamento na implantação, do cadastro dos produtos à primeira venda." },
  { q: "Como é feito o pagamento?", a: "Combinamos pelo WhatsApp: Pix ou boleto, mensal. Sem fidelidade." },
];

function PlanCard({ plan, current, i }: { plan: Plan; current: boolean; i: number }) {
  const pro = plan.highlight;
  const msg = `Olá! Tenho interesse no plano ${plan.name} da Evo.`;
  const inner = (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      className={cn(
        "relative flex h-full flex-col rounded-[26px] p-6 sm:p-7",
        pro ? "bg-[linear-gradient(180deg,#1B1E4A_0%,#12143A_100%)] text-lav-clara" : "border border-[var(--line-light)] bg-white text-ink shadow-[var(--shadow-soft-sm)] hover:shadow-[var(--shadow-soft-md)]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="t-h4">{plan.name}</h2>
        {pro ? (
          <span className="rounded-full bg-lav-clara px-3 py-1 text-[12px] font-semibold text-ink">Mais escolhido</span>
        ) : current ? (
          <Badge tone="indigo">Seu plano</Badge>
        ) : null}
        {pro && current && <Badge tone="lavanda">Seu plano</Badge>}
      </div>
      <p className={cn("mt-2 min-h-[48px] text-[15px] leading-6", pro ? "text-lav-suave" : "text-ink-soft")}>{plan.audience}</p>
      <p className={cn("mt-5 text-[30px] font-normal leading-9 tracking-[-0.03em]", pro ? "text-lav-clara" : "text-ink")}>{planPriceLabel(plan.price)}</p>
      {plan.price === null && <p className={cn("t-caption mt-1", pro ? "text-lav-suave/70" : "text-ink-soft")}>Passamos o valor no WhatsApp, sem compromisso.</p>}
      <motion.ul className="mt-6 flex-1 space-y-3" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.2 + i * 0.08 } } }}>
        {plan.features.map((f) => (
          <motion.li key={f} variants={{ hidden: { opacity: 0, x: -8 }, show: { opacity: 1, x: 0 } }} className="flex items-start gap-2.5 text-[15px] leading-6">
            <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full", pro ? "bg-lav-deco/20 text-lav-deco" : "bg-lav-clara text-indigo")}>
              <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden />
            </span>
            {f}
          </motion.li>
        ))}
      </motion.ul>
      <ToneProvider value={pro ? "dark" : "light"}>
        <Button href={evoWhatsApp(msg)} external variant={pro ? "primary" : "secondary"} size="lg" className="mt-7 w-full" icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}>
          {current ? "Falar sobre meu plano" : `Quero o ${plan.name}`}
        </Button>
      </ToneProvider>
    </motion.div>
  );
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i, duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className={cn(pro && "lg:-my-3")}>
      {pro ? (
        // borda em gradiente da marca + um dos 2 glows desta tela
        <div className="h-full rounded-[28px] p-[2px]" style={{ background: "var(--grad-brand)", boxShadow: "var(--glow)" }}>
          {inner}
        </div>
      ) : (
        inner
      )}
    </motion.div>
  );
}

function ModulesTab() {
  const [selected, setSelected] = useState<string[]>([]);
  const all = selected.length === MODULE_OFFERS.length;
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const names = MODULE_OFFERS.filter((m) => selected.includes(m.id)).map((m) => m.name);
  const msg = `Olá! Quero um orçamento da Evo só com estes módulos: ${names.join(", ")}.`;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              whileTap={{ scale: 0.98 }}
              className={cn(
                "relative flex flex-col items-start rounded-card border bg-white p-5 text-left transition-[border-color,box-shadow,background-color] duration-200",
                on ? "border-indigo shadow-[var(--shadow-soft-md)]" : "border-[var(--line-light)] hover:border-[var(--line-light-hover)]",
              )}
            >
              <span className={cn("flex h-10 w-10 items-center justify-center rounded-ctl transition-colors", on ? "bg-indigo text-lav-clara" : "bg-lav-clara text-indigo")}>
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="t-h6 mt-4 text-ink">{m.name}</span>
              <span className="mt-1 text-[14px] leading-[22px] text-ink-soft">{m.description}</span>
              <span className={cn("absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-[7px] border transition-colors", on ? "border-indigo bg-indigo" : "border-indigo/30 bg-white")} aria-hidden>
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5">
                  <motion.path d="M3.5 8.5l3 3 6-7" fill="none" stroke="#EAEDFE" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: on ? 1 : 0 }} transition={{ duration: 0.22 }} />
                </svg>
              </span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence>
        {all && (
          <Callout tone="info" title="Vale mais a pena pelo plano." action={<Button size="sm" variant="secondary" href={evoWhatsApp("Olá! Tenho interesse no plano Completo da Evo.")} external>Ver o plano Completo</Button>}>
            Com todos os módulos marcados, o plano Completo sai mais em conta e ainda tem suporte prioritário.
          </Callout>
        )}
      </AnimatePresence>

      <div className="sticky bottom-4 z-20">
        <motion.div layout className="flex flex-col gap-3 rounded-card border border-[var(--line)] bg-base/95 p-4 text-lav-clara shadow-[var(--shadow-lg)] backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-[15px]">
            <motion.span key={selected.length} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="t-data inline-block text-lav-deco">
              {selected.length}
            </motion.span>{" "}
            {selected.length === 1 ? "módulo selecionado" : "módulos selecionados"}
            {selected.length === 0 && <span className="text-lav-suave/70"> · toque nos cards para escolher</span>}
          </p>
          <ToneProvider value="dark">
            <Button variant="primary" href={selected.length ? evoWhatsApp(msg) : undefined} external disabled={!selected.length} onClick={(e) => !selected.length && e.preventDefault()} icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />} aria-disabled={!selected.length}>
              Pedir orçamento no WhatsApp
            </Button>
          </ToneProvider>
        </motion.div>
      </div>
    </div>
  );
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="divide-y divide-[var(--line-light)]">
      {FAQ.map((f, i) => {
        const on = open === i;
        return (
          <li key={f.q}>
            <h3>
              <button onClick={() => setOpen(on ? null : i)} aria-expanded={on} className="flex w-full items-center justify-between gap-4 py-4 text-left text-[16px] text-ink focus-ring-inset">
                {f.q}
                <motion.span animate={{ rotate: on ? 180 : 0 }} className="shrink-0 text-ink-soft">
                  <ChevronDown className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                </motion.span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                  <p className="max-w-[680px] pb-4 text-[15px] leading-[26px] text-ink-soft">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}

export default function PlansPage() {
  const [tab, setTab] = useState<"planos" | "modulos">("planos");
  const plan = useUI((s) => s.plan);
  return (
    <motion.div initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="space-y-8">
      <div className="flex flex-col items-center text-center">
        <SectionTag>Planos</SectionTag>
        <TwoTone first="Escolha o plano" second="que cabe no seu negócio." className="mt-4 max-w-[640px] [text-wrap:balance]" />
        <p className="mt-3 text-ink-soft">
          Você está no <span className="font-medium text-ink">{PLAN_LABEL[plan]}</span>. Troque quando quiser, sem perder nada.
        </p>
        <Tabs
          id="plans"
          className="mt-6"
          value={tab}
          onChange={setTab}
          items={[
            { value: "planos", label: "Planos" },
            { value: "modulos", label: "Só módulos" },
          ]}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
          {tab === "planos" ? (
            <div className="mx-auto grid max-w-[1120px] gap-5 lg:grid-cols-3 lg:items-stretch lg:py-3">
              {PLANS.map((p, i) => (
                <PlanCard key={p.id} plan={p} i={i} current={plan === p.id} />
              ))}
            </div>
          ) : (
            <ModulesTab />
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mx-auto grid max-w-[1120px] gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="px-6 py-3">
          <h2 className="t-h5 pt-3 text-ink">Perguntas frequentes</h2>
          <Faq />
        </Card>
        <Card className="p-6">
          <h2 className="t-h5 text-ink">Fale com a Evo</h2>
          <p className="mt-1 text-[15px] text-ink-soft">Gente de verdade do outro lado. Responde rápido.</p>
          <ul className="mt-5 space-y-2">
            {[
              { icon: MessageCircle, label: "WhatsApp", value: EVO_CONTACT.whatsappLabel, href: evoWhatsApp("Olá! Quero saber mais sobre a Evo.") },
              { icon: Mail, label: "E-mail", value: EVO_CONTACT.email, href: `mailto:${EVO_CONTACT.email}` },
              { icon: AtSign, label: "Instagram", value: EVO_CONTACT.instagram, href: EVO_CONTACT.instagramUrl },
            ].map((c) => (
              <li key={c.label}>
                <a href={c.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-[14px] border border-[var(--line-light)] px-4 py-3 transition-colors hover:border-[var(--line-light-hover)] hover:bg-[#f7f8ff]">
                  <span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-lav-clara text-indigo">
                    <c.icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="t-caption block text-ink-soft">{c.label}</span>
                    <span className="t-data block truncate text-[14px] text-ink">{c.value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </motion.div>
  );
}
