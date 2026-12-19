"use client";

import { Check, Lock } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { FEATURES, FEATURE_GROUP_LABEL, PLAN_LABEL, hasFeature, minPlanForFeature, type FeatureGroup } from "@/lib/plans";
import { usePlan } from "@evo/data";
import { useLockModal } from "@/components/layout/LockedModuleModal";

/** Todos os recursos com cadeado nos que o plano atual ainda não tem */
export function PlanFeaturesCard() {
  const plan = usePlan();
  const open = useLockModal((s) => s.openFeature);
  const groups = Object.keys(FEATURE_GROUP_LABEL) as FeatureGroup[];
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="t-h5 text-ink">Recursos do plano {PLAN_LABEL[plan]}</h2>
      <p className="mt-1 text-[14px] text-ink-soft">Os com cadeado vêm em planos acima. Toque para ver como liberar.</p>
      <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <div key={g}>
            <h3 className="t-caption text-ink-soft">{FEATURE_GROUP_LABEL[g]}</h3>
            <ul className="mt-2 space-y-1">
              {FEATURES.filter((f) => f.group === g).map((f) => {
                const ok = hasFeature(plan, f.id);
                return (
                  <li key={f.id}>
                    {ok ? (
                      <span className="flex items-center gap-2 px-2 py-1.5 text-[14px] text-ink">
                        <Check className="h-4 w-4 shrink-0 text-sucesso-ink" strokeWidth={2} aria-hidden />
                        {f.name}
                      </span>
                    ) : (
                      <button type="button" onClick={() => open(f.id)} className="flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-left text-[14px] text-ink-soft/80 transition-colors hover:bg-lav-clara hover:text-ink">
                        <Lock className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                        <span className="flex-1">{f.name}</span>
                        <span className="t-tag rounded-full border border-indigo/20 px-2 py-0.5 text-[11px]">{minPlanForFeature(f.id).name}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}
