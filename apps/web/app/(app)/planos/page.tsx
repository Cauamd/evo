"use client";

import { useState } from "react";
import { Check, Lock, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import {
  FEATURES, PLANS, PLAN_LABEL, evoWhatsAppLink, freeMonths, limitText, planAtLeast, planPriceLabel, planWhatsAppMessage,
  type BillingCycle, type LimitKind, type PlanId, type PlanInfo,
} from "@evo/core";
import { usePermissions, useRequestPlan, useSubscription } from "@evo/data";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Badge, Callout, Card, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { LoadError, errorText } from "@/components/ui/LoadError";

const LIMIT_KINDS: LimitKind[] = ["products", "customers", "sales", "users", "units"];

function PlanCard({ plan, current, cycle, pending }: { plan: PlanInfo; current: boolean; cycle: BillingCycle; pending: boolean }) {
  const { isOwner } = usePermissions();
  const pedir = useRequestPlan();
  const gratis = plan.id === "essencial";
  const novos = FEATURES.filter((f) => f.minPlan === plan.id);
  const pedirPlano = async () => {
    if (gratis) return;
    try {
      await pedir.mutateAsync({ plan: plan.id as Exclude<PlanId, "essencial">, cycle });
      toast.success("Pedido enviado", { description: "Fale com a equipe do Evo para combinar o pagamento." });
      window.open(evoWhatsAppLink(planWhatsAppMessage(plan, cycle)), "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <Card className={cn("flex h-full flex-col p-6", plan.highlight === "Mais popular" && "ring-2 ring-indigo")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="t-h4">{plan.name}</h2>
        {current ? <Badge tone="indigo">Seu plano</Badge> : plan.highlight ? <Badge tone="lavanda">{plan.highlight}</Badge> : null}
      </div>
      <p className="mt-2 min-h-[48px] text-[15px] leading-6 text-ink-soft">{plan.audience}</p>
      <p className="mt-4 text-[28px] leading-9 tracking-[-0.03em]">{planPriceLabel(plan, cycle)}</p>
      {cycle === "yearly" && freeMonths(plan) > 0 && <p className="t-caption text-ink-soft">{freeMonths(plan)} meses grátis no anual</p>}
      <ul className="mt-5 flex-1 space-y-2 text-[15px]">
        {LIMIT_KINDS.map((k) => (
          <li key={k} className="flex items-start gap-2">
            <Check className="mt-1 h-4 w-4 shrink-0 text-indigo" strokeWidth={2} aria-hidden />
            {limitText(plan.limits[k], k)}
          </li>
        ))}
        {novos.map((f) => (
          <li key={f.id} className="flex items-start gap-2">
            <Check className="mt-1 h-4 w-4 shrink-0 text-indigo" strokeWidth={2} aria-hidden />
            {f.name}
          </li>
        ))}
      </ul>
      {!gratis && !current && isOwner && (
        <Button className="mt-6 w-full" variant={plan.highlight ? "primary" : "secondary"} loading={pedir.isPending} disabled={pending} onClick={() => void pedirPlano()} icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}>
          {pending ? "Aguardando confirmação" : `Quero o ${plan.name}`}
        </Button>
      )}
    </Card>
  );
}

export default function PlansPage() {
  const { data: s, isLoading, isError, error, refetch } = useSubscription();
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  if (isLoading) return <PageSkeleton />;
  if (isError || !s) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;
  const efetivo = s.plan;
  return (
    <div className="space-y-6">
      <PageHeader tag={<SectionTag>Planos</SectionTag>} first="Escolha o plano." second="Cada um libera mais módulos e tira os limites." />
      {s.state === "trial" && <Callout>Você está no teste grátis, com tudo liberado{s.daysLeft != null ? ` (faltam ${s.daysLeft} dias)` : ""}. Depois, a conta segue no Essencial.</Callout>}
      {s.requestedPlan && (
        <Callout>
          Pedido do plano {PLAN_LABEL[s.requestedPlan]} aguardando confirmação do Evo. O plano muda assim que o pagamento for combinado.
        </Callout>
      )}
      <Tabs
        id="plan-cycle"
        value={cycle}
        onChange={(v) => setCycle(v as BillingCycle)}
        items={[
          { value: "monthly", label: "Mensal" },
          { value: "yearly", label: "Anual" },
        ]}
      />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((p) => (
          <PlanCard key={p.id} plan={p} cycle={cycle} current={p.id === efetivo} pending={s.requestedPlan === p.id} />
        ))}
      </div>
      <Card className="p-5 sm:p-6">
        <h2 className="t-h4">O que cada plano libera</h2>
        <ul className="mt-4 divide-y divide-[var(--line-light)]">
          {FEATURES.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
              <span>
                {f.name}
                <span className="block text-[13px] text-ink-soft">{f.benefit}</span>
              </span>
              {planAtLeast(efetivo, f.minPlan) ? (
                <Badge tone="sucesso">Incluído</Badge>
              ) : (
                <span className="flex items-center gap-1 text-[13px] text-ink-soft">
                  <Lock className="h-3.5 w-3.5" aria-hidden /> {PLAN_LABEL[f.minPlan]}
                </span>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
