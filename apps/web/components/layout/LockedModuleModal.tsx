"use client";

import type { ReactNode } from "react";
import { create } from "zustand";
import { Lock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { NAV } from "@/lib/nav";
import { LEVEL_LABEL, featureById, minPlanForFeature, offerForModule, planById, planPriceLabel, type FeatureId, type ModuleId, type ModuleLevel, type Plan } from "@/lib/plans";
import { useFeature, useModuleLevel, useVocab } from "@evo/data";
import { minPlanForModule, vocabLabel, type LeveledModule } from "@evo/core";

/** Módulo do banco -> item da vitrine de planos (nomes e descrições dos níveis). */
const OFFER_OF: Record<LeveledModule, ModuleId> = {
  dashboard: "dashboard", customers: "clientes", products: "produtos", sales: "vendas", funnel: "funil",
  purchases: "compras", stock: "estoque", cash: "caixa", payroll: "equipe", reports: "relatorio-vendas",
};
const minPlanFor = (m: LeveledModule, level: ModuleLevel) => planById(minPlanForModule(m, level));

type LockTarget = { kind: "module"; module: LeveledModule; level: ModuleLevel } | { kind: "feature"; feature: FeatureId };

interface LockState {
  shown: boolean;
  target: LockTarget | null;
  open: (m: LeveledModule, level?: ModuleLevel) => void;
  openFeature: (f: FeatureId) => void;
  close: () => void;
}
export const useLockModal = create<LockState>()((set) => ({
  shown: false,
  target: null,
  open: (module, level = "basico") => set({ target: { kind: "module", module, level }, shown: true }),
  openFeature: (feature) => set({ target: { kind: "feature", feature }, shown: true }),
  // mantém o alvo para a animação de saída
  close: () => set({ shown: false }),
}));

interface LockCopy {
  title: string;
  name: string;
  plan: Plan;
  what?: string;
}

function useLockCopy(target: LockTarget): LockCopy {
  const vocab = useVocab();
  if (target.kind === "feature") {
    const f = featureById(target.feature);
    return { title: "Liberar este recurso", name: f.name, plan: minPlanForFeature(target.feature), what: f.benefit };
  }
  const { module, level } = target;
  const label = vocabLabel(NAV.find((n) => n.module === module)?.label ?? "Este módulo", vocab);
  const what = offerForModule(OFFER_OF[module])?.levels?.[level];
  const name = level === "basico" ? label : `${label} no nível ${LEVEL_LABEL[level]}`;
  return { title: "Liberar este módulo", name, plan: minPlanFor(module, level), what: what ? `Inclui: ${what}.` : undefined };
}

/** Modal "Liberar": nunca esconde nada sem explicar o porquê, o plano mínimo e o preço */
export function LockedModuleModal() {
  const { shown, target, close } = useLockModal();
  if (!target) return null;
  return <LockedModalBody open={shown} target={target} close={close} />;
}

function LockedModalBody({ open, target, close }: { open: boolean; target: LockTarget; close: () => void }) {
  const { title, name, plan, what } = useLockCopy(target);
  return (
    <Modal
      open={open}
      onClose={close}
      size="sm"
      title={title}
      description={`${name} não está no seu plano atual. Vem a partir do plano ${plan.name}.`}
      footer={
        <>
          <Button variant="secondary" href="/planos" onClick={close}>
            Comparar planos
          </Button>
          <Button variant="primary" href={`/planos?assinar=${plan.id}`} onClick={close}>
            Liberar com o {plan.name}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-3 rounded-[14px] border border-[var(--line-light)] bg-white px-4 py-3">
          <span className="text-[14px] text-ink-soft">Plano mínimo: {plan.name}</span>
          <span className="t-data text-[18px] text-ink">{planPriceLabel(plan)}</span>
        </div>
        {what && <p className="text-[14px] leading-[22px] text-ink-soft">{what}</p>}
        <div className="flex items-center gap-3 rounded-[14px] bg-lav-clara px-4 py-3 text-[14px] leading-[22px] text-ink">
          <Lock className="h-5 w-5 shrink-0 text-indigo" strokeWidth={1.75} aria-hidden />
          Seus dados continuam salvos. Ao mudar de plano, tudo abre na hora.
        </div>
      </div>
    </Modal>
  );
}

/** Tela mostrada quando alguém abre direto a URL de um módulo travado */
export function LockedScreen({ module }: { module: LeveledModule }) {
  const { name, plan } = useLockCopy({ kind: "module", module, level: "basico" });
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-card bg-white text-indigo shadow-[var(--shadow-soft-md)]">
        <Lock className="h-6 w-6" strokeWidth={1.75} aria-hidden />
      </span>
      <h1 className="t-h3 mt-5 text-ink">
        {name} vem a partir do plano {plan.name}
      </h1>
      <p className="mt-2 max-w-md text-ink-soft">Por {planPriceLabel(plan)} você libera este módulo. Seus dados continuam salvos.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button variant="secondary" href="/planos">
          Comparar planos
        </Button>
        <Button variant="primary" href={`/planos?assinar=${plan.id}`}>
          Liberar com o {plan.name}
        </Button>
      </div>
    </div>
  );
}

function LockedCard({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-card border border-dashed border-indigo/30 bg-white/60 px-4 py-4 text-left transition-colors hover:border-indigo/60 hover:bg-white"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-lav-clara text-indigo">
        <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-h6 block text-ink">{title}</span>
        <span className="block text-[13px] text-ink-soft">{sub}</span>
      </span>
    </button>
  );
}

/**
 * Trava uma função de nível mais alto dentro de um módulo liberado.
 * Mostra o que é, com cadeado, e abre o modal de liberar. Nunca some sem explicar.
 */
export function LevelGate({ module, level, title, children, compact }: { module: LeveledModule; level: ModuleLevel; title: string; children: ReactNode; compact?: boolean }) {
  const ok = useModuleLevel(module, level);
  const open = useLockModal((s) => s.open);
  if (ok) return <>{children}</>;
  if (compact) {
    return (
      <Button variant="secondary" onClick={() => open(module, level)} icon={<Lock className="h-4 w-4" strokeWidth={1.75} />}>
        {title}
      </Button>
    );
  }
  return <LockedCard title={title} sub={`Nível ${LEVEL_LABEL[level]} (plano ${minPlanFor(module, level).name}). Toque para ver como liberar.`} onClick={() => open(module, level)} />;
}

/** Mesmo princípio do LevelGate, para recursos com `minPlan` em lib/plans.ts */
export function FeatureGate({ feature, children, compact, title }: { feature: FeatureId; children: ReactNode; compact?: boolean; title?: string }) {
  const ok = useFeature(feature);
  const open = useLockModal((s) => s.openFeature);
  if (ok) return <>{children}</>;
  const f = featureById(feature);
  if (compact) {
    return (
      <Button variant="secondary" onClick={() => open(feature)} icon={<Lock className="h-4 w-4" strokeWidth={1.75} />} aria-label={`${title ?? f.name}: recurso bloqueado, ver como liberar`}>
        {title ?? f.name}
      </Button>
    );
  }
  return <LockedCard title={title ?? f.name} sub={`A partir do plano ${minPlanForFeature(feature).name}. Toque para ver como liberar.`} onClick={() => open(feature)} />;
}

/** Desenho genérico de painel (indicadores, gráfico e lista) atrás do vidro da prévia. Sem números: nada aqui é dado real. */
function PreviewShape() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[60, 45, 70, 50].map((w, i) => (
          <div key={i} className="rounded-card border border-[var(--line-light)] bg-white p-5">
            <div className="h-9 w-9 rounded-ctl bg-lav-clara" />
            <div className="mt-4 h-3 w-24 rounded-full bg-indigo/10" />
            <div className="mt-3 h-6 rounded-full bg-indigo/20" style={{ width: `${w}%` }} />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex h-[260px] items-end gap-3 rounded-card border border-[var(--line-light)] bg-white p-6">
          {[40, 62, 50, 78, 66, 88, 72, 95].map((h, i) => (
            <div key={i} className="flex-1 rounded-t-[8px] bg-indigo/25" style={{ height: `${h}%` }} />
          ))}
        </div>
        <div className="space-y-4 rounded-card border border-[var(--line-light)] bg-white p-6">
          {[80, 60, 72, 48, 66].map((w, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-8 w-8 shrink-0 rounded-full bg-lav-clara" />
              <div className="h-3 rounded-full bg-indigo/15" style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Recurso fora do plano: mostra a PRÉVIA BLOQUEADA, com o que é, o plano mínimo, o preço e o botão "Liberar".
 * Nada some sem explicação. Quem decide o acesso é o banco; aqui é só a tela.
 */
export function FeaturePreview({ feature, children }: { feature: FeatureId; children?: ReactNode }) {
  const open = useLockModal((s) => s.openFeature);
  const allowed = useFeature(feature);
  const f = featureById(feature);
  const plan = minPlanForFeature(feature);
  if (allowed && children) return <>{children}</>;
  return (
    <div className="relative">
      <div className="sticky top-3 z-20 mb-5 flex flex-col gap-3 rounded-card border border-indigo/15 bg-white/95 p-4 shadow-[var(--shadow-soft-md)] backdrop-blur sm:flex-row sm:items-center sm:p-5" role="region" aria-label="Recurso bloqueado">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl bg-lav-clara text-indigo">
          <Lock className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-h6 text-ink">Prévia: {f.name}</p>
          <p className="text-[14px] leading-5 text-ink-soft">
            {f.benefit} Isso vem no plano {plan.name} ({planPriceLabel(plan)}).
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" href="/planos">
            Ver planos
          </Button>
          <Button variant="primary" onClick={() => open(feature)}>
            Liberar
          </Button>
        </div>
      </div>
      <div inert aria-hidden className="pointer-events-none select-none opacity-60 blur-[1.5px] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]">
        {children ?? <PreviewShape />}
      </div>
    </div>
  );
}
