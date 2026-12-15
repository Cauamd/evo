"use client";

import { useMemo } from "react";
import { FEATURES, LEVELED_MODULES, PLAN_LABEL, hasFeature, hasModuleLevel, minPlanForModule, vocabLabel, type LeveledModule, type PlanId } from "@evo/core";
import { useCompany, useModules, usePlan, useVocab } from "@evo/data";
import { groupNav, visibleNav, type NavItem, type NavSection } from "@/lib/nav";

export interface NavEntry extends NavItem {
  /** Fora do plano: cadeado. Módulo continua abrindo para consulta; recurso abre a prévia bloqueada. */
  locked: boolean;
  /** Recurso do Deluxe (selo discreto quando liberado). */
  deluxe: boolean;
  /** Plano que libera (tooltip do cadeado). */
  planName: string;
}

const isLeveled = (m: string): m is LeveledModule => (LEVELED_MODULES as readonly string[]).includes(m);

/** Plano mínimo de um recurso de `plan_features`. */
function minPlanForFeature(feature: string): PlanId {
  return FEATURES.find((f) => f.id === feature)?.minPlan ?? "deluxe";
}

/** Monta as entradas do menu de quem está usando agora, com cadeado e plano mínimo. */
export function navEntries(items: NavItem[], plan: PlanId): NavEntry[] {
  return items.map((n) => {
    const moduleLocked = !!n.module && isLeveled(n.module) && !hasModuleLevel(plan, n.module);
    const featureLocked = !!n.feature && !hasFeature(plan, n.feature);
    const need: PlanId | null = n.feature ? minPlanForFeature(n.feature) : n.module && isLeveled(n.module) ? minPlanForModule(n.module) : null;
    return {
      ...n,
      locked: moduleLocked || featureLocked,
      deluxe: !!n.feature && minPlanForFeature(n.feature) === "deluxe",
      planName: need ? PLAN_LABEL[need] : "",
    };
  });
}

/** Itens do menu agrupados por seção: só módulos ligados, com cadeado quando o plano não libera. */
export function useNavEntries(): { section: NavSection; label: string; items: NavEntry[] }[] {
  const { active } = useCompany();
  const { modules } = useModules();
  const plan = usePlan();
  const vocab = useVocab();
  const owner = active?.role === "owner";
  return useMemo(() => {
    const items = visibleNav({ modules, owner }).map((n) => ({ ...n, label: vocabLabel(n.label, vocab) }));
    return groupNav(navEntries(items, plan));
  }, [modules, owner, plan, vocab]);
}
