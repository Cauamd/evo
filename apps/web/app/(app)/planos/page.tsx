"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AtSign, ChevronDown, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { useBusinessProfile, usePermissions, useRequestPlan, useSubscription } from "@evo/data";
import { EVO_CONTACT, PLANS, PLAN_LABEL, PLAN_ORDER, evoWhatsApp, freeMonths, planById, planPriceLabel, billingCycle, type Billing, type PlanId, type PlanTier } from "@/lib/plans";
import { recommendPlan } from "@/lib/business";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { Card, PageSkeleton, SectionTag, Tabs, TwoTone } from "@/components/ui/primitives";
import { BillingToggle } from "@/components/features/plans/PlanBits";
import { PlanCard, type CardState } from "@/components/features/plans/PlanCard";
import { CompareTable } from "@/components/features/plans/CompareTable";
import { SubscribeOverlay } from "@/components/features/plans/SubscribeOverlay";
import { ModulesTab } from "@/components/features/plans/ModulesTab";

const FAQ = [
  { q: "O Essencial é grátis mesmo?", a: "É. Sem cartão e sem prazo. Ele tem limites (20 produtos, 10 clientes e 15 vendas por mês) e, quando chegar neles, eu te aviso. Nada é apagado." },
  { q: "Posso trocar de plano depois?", a: "Pode, quando quiser. Seus dados continuam salvos e os módulos abrem ou fecham na hora da troca." },
  { q: "Qual a diferença entre Básico, Intermediário e Avançado?", a: "É o quanto cada módulo faz. Em Vendas, o Básico registra vendas; o Intermediário manda orçamento por link; o Avançado cobra por Pix, boleto ou cartão e dá baixa sozinho." },
  { q: "Como funciona a assinatura?", a: "Você escolhe o plano aqui e finaliza pelo WhatsApp (Pix ou boleto, mensal ou anual). A Evo confirma o pagamento e o plano muda sozinho. Sem fidelidade no mensal." },
  { q: "Como funciona o suporte?", a: "Pro: e-mail. Completo: WhatsApp em horário comercial. Deluxe: prioritário, com resposta em até 2h úteis e implantação com treinamento." },
];

const ease = [0.16, 1, 0.3, 1] as const;
type Sub = { plan: PlanTier; phase: "loading" | "open" } | null;

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const reduce = useReducedMotion();
  return (
    <ul className="divide-y divide-[var(--line-light)]">
      {FAQ.map((f, i) => {
        const on = open === i;
        return (
          <li key={f.q}>
            <h3>
              <button onClick={() => setOpen(on ? null : i)} aria-expanded={on} className="focus-ring-inset flex w-full items-center justify-between gap-4 py-4 text-left text-[16px] text-ink">
                {f.q}
                <motion.span animate={{ rotate: on ? 180 : 0 }} className="shrink-0 text-ink-soft">
                  <ChevronDown className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                </motion.span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduce ? 0 : 0.25, ease }} className="overflow-hidden">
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

function Contact() {
  return (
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
  );
}

/** Recomendação conversacional vinda do perfil do onboarding; o texto troca animado com o ciclo */
function Recommendation({ suggestion, billing }: { suggestion: ReturnType<typeof recommendPlan> | null; billing: Billing }) {
  const reduce = useReducedMotion();
  const key = suggestion ? `${suggestion.plan}-${billing}` : "none";
  return (
    <div className="min-h-[48px] max-w-[640px] text-center text-[15px] leading-6 text-ink-soft" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={key} initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -8 }} transition={{ duration: 0.22 }}>
          {suggestion ? (
            <>
              Pelo que você me contou, eu iria de <span className="font-medium text-ink">{PLAN_LABEL[suggestion.plan]}</span> ({planPriceLabel(planById(suggestion.plan), billing)}). {suggestion.reason}
            </>
          ) : (
            <>
              Me conta do seu negócio em 5 perguntas e eu indico o plano.{" "}
              <a href="/bem-vindo?refazer=1" className="font-medium text-indigo underline underline-offset-2">
                Responder agora
              </a>
            </>
          )}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

function PlansInner() {
  const router = useRouter();
  const params = useSearchParams();
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<"planos" | "modulos">("planos");
  const [billing, setBilling] = useState<Billing>("mensal");
  const { data: subscription } = useSubscription();
  const { data: profile } = useBusinessProfile();
  const { isOwner } = usePermissions();
  const requestPlan = useRequestPlan();
  // no teste tudo está liberado, mas nenhum plano foi contratado ainda
  const plan: PlanId = !subscription || subscription.state === "trial" ? "teste" : subscription.plan;
  const request = subscription?.requestedPlan ? { plan: subscription.requestedPlan } : null;
  const suggestion = profile?.done && profile.pains.length > 0 ? recommendPlan(profile) : null;

  // ?assinar=pro (vindo do modal de liberar ou de limite) abre direto a assinatura
  const [sub, setSub] = useState<Sub>(() => {
    const p = params.get("assinar") as PlanTier | null;
    return p && PLAN_ORDER.includes(p) && p !== "essencial" && p !== plan ? { plan: p, phase: "open" } : null;
  });
  const [freeDone, setFreeDone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, reduce ? 0 : ms));

  // mobile: carrossel começa no plano sugerido, centralizado
  const rail = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Partial<Record<PlanTier, HTMLDivElement | null>>>({});
  const center = suggestion?.plan ?? "completo";
  useEffect(() => {
    const r = rail.current;
    const el = cardRefs.current[center];
    if (!r || !el || window.innerWidth >= 768) return;
    r.scrollLeft = el.offsetLeft - (r.clientWidth - el.clientWidth) / 2;
  }, [center, tab]);

  const choose = (id: PlanTier) => {
    if (sub || freeDone) return;
    if (!isOwner) {
      toast.error("Só o dono da empresa pode mudar o plano.");
      return;
    }
    if (id === "essencial") {
      // quem já paga combina a mudança com a Evo; no teste, o Essencial vem sozinho no fim do prazo
      if (plan !== "teste") {
        window.open(evoWhatsApp("Olá! Quero voltar para o plano Essencial do Evo."), "_blank", "noopener,noreferrer");
        return;
      }
      setFreeDone(true);
      later(() => setLeaving(true), 650);
      later(() => {
        toast.success("Tudo certo, sem custo", { description: "Você usa tudo até o fim do teste e depois segue no Essencial, grátis para sempre." });
        router.push("/dashboard");
      }, 1000);
      return;
    }
    setSub({ plan: id, phase: "loading" });
    later(() => setSub({ plan: id, phase: "open" }), 750);
  };

  const closeSub = () => {
    setSub(null);
    if (params.get("assinar")) window.history.replaceState(null, "", "/planos");
  };

  const finish = () => {
    if (!sub) return;
    const id = sub.plan;
    if (id === "essencial") return;
    requestPlan.mutate(
      { plan: id, cycle: billingCycle(billing) },
      {
        onSuccess: () => toast.success(`Pedido do ${PLAN_LABEL[id]} enviado`, { description: "Assim que a Evo confirmar o pagamento, seu plano muda sozinho." }),
        onError: (e) => toast.error(errorText(e)),
      },
    );
    closeSub();
  };

  const stateFor = (id: PlanTier): CardState => {
    if (id === "essencial" && freeDone) return "done";
    if (!sub) return freeDone ? "dimmed" : "idle";
    if (sub.plan !== id) return "dimmed";
    return sub.phase === "loading" ? "loading" : "chosen";
  };
  // coral só num CTA: o plano sugerido (ou o Deluxe), desde que não seja o atual
  const primaryId: PlanTier = suggestion && suggestion.plan !== plan ? suggestion.plan : "deluxe";
  const months = freeMonths(planById("pro"));

  return (
    <motion.div animate={{ opacity: leaving ? 0 : 1, y: leaving && !reduce ? -8 : 0 }} transition={{ duration: 0.35, ease }} className="space-y-8">
      <div className="flex flex-col items-center text-center">
        <SectionTag>Planos</SectionTag>
        <TwoTone first="Escolha o plano" second="que cabe no seu negócio." className="mt-4 max-w-[640px] [text-wrap:balance]" />
        <p className="mt-3 text-ink-soft">
          Você está no <span className="font-medium text-ink">{PLAN_LABEL[plan]}</span>
          {request ? (
            <>
              {" "}
              · pedido do <span className="font-medium text-ink">{PLAN_LABEL[request.plan]}</span> aguardando confirmação
            </>
          ) : (
            ". Troque quando quiser, sem perder nada."
          )}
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
        <motion.div key={tab} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -10 }} transition={{ duration: 0.2 }} className="space-y-6">
          {tab === "planos" ? (
            <>
              <div className="sticky top-0 z-30 -mx-4 flex flex-col items-center gap-3 bg-[#eceefd]/90 px-4 py-2 backdrop-blur md:static md:mx-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
                <BillingToggle value={billing} onChange={setBilling} months={months} />
              </div>
              <div className="flex justify-center">
                <Recommendation suggestion={suggestion} billing={billing} />
              </div>
              <div
                ref={rail}
                className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 pt-4 md:mx-auto md:grid md:max-w-[1180px] md:grid-cols-2 md:gap-5 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-[1fr_1fr_1fr_1.15fr] xl:items-stretch xl:py-4"
                aria-label="Planos"
              >
                {PLANS.map((p, i) => (
                  <div key={p.id} className="w-[86%] max-w-[380px] shrink-0 snap-center md:w-auto md:max-w-none">
                    <PlanCard
                      ref={(el) => {
                        cardRefs.current[p.id] = el;
                      }}
                      plan={p}
                      index={i}
                      billing={billing}
                      state={stateFor(p.id)}
                      current={plan === p.id}
                      suggested={suggestion?.plan === p.id}
                      pending={request?.plan === p.id}
                      primary={p.id === primaryId && plan !== p.id}
                      lifted={sub?.phase === "open" && sub.plan === p.id}
                      onChoose={() => choose(p.id)}
                    />
                  </div>
                ))}
              </div>
              <CompareTable suggested={suggestion?.plan} />
            </>
          ) : (
            <ModulesTab />
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mx-auto grid max-w-[1180px] gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="px-6 py-3">
          <h2 className="t-h5 pt-3 text-ink">Perguntas frequentes</h2>
          <Faq />
        </Card>
        <Contact />
      </div>

      <AnimatePresence>{sub?.phase === "open" && <SubscribeOverlay key={sub.plan} plan={planById(sub.plan)} billing={billing} onClose={closeSub} onFinish={finish} />}</AnimatePresence>
    </motion.div>
  );
}

export default function PlansPage() {
  const { isLoading, isError, error, refetch } = useSubscription();
  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;
  return (
    <Suspense>
      <PlansInner />
    </Suspense>
  );
}
