"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Hammer, Lock, PowerOff } from "lucide-react";
import { LEVELED_MODULES, moduleInfo, type LeveledModule, type ModuleKey } from "@evo/core";
import { useCompany, useModuleLevel, useModules, usePermissions } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { useLockModal } from "./LockedModuleModal";
import { Callout, Skeleton } from "@/components/ui/primitives";

/** Módulos cujas telas já leem os dados reais da empresa. Os outros mostram "em breve". */
export const READY_MODULES: readonly ModuleKey[] = ["products", "stock", "customers", "sales", "customer_history", "funnel", "purchases", "reports", "dashboard", "quotes", "cash", "payroll"];

const isLeveled = (m: ModuleKey): m is LeveledModule => (LEVELED_MODULES as readonly string[]).includes(m);

/** Módulo fora do plano: os dados continuam abertos para consulta; a faixa explica e mostra como liberar. */
function PlanNotice({ module }: { module: LeveledModule }) {
  const ok = useModuleLevel(module);
  const open = useLockModal((s) => s.open);
  if (ok) return null;
  return (
    <Callout tone="info" title="Este módulo está só para consulta" className="mb-5" action={<Button size="sm" variant="primary" onClick={() => open(module)}>Liberar</Button>}>
      Seus dados continuam salvos. Para cadastrar e mudar, escolha um plano que inclua este módulo.
    </Callout>
  );
}

/**
 * Porta de cada módulo. Módulo desligado: explica e leva a Configurações (dono).
 * Módulo ligado e pronto: mostra a tela; ainda não pronto: "em breve".
 */
export function ModuleGate({ module, children }: { module: ModuleKey; children?: React.ReactNode }) {
  const { active } = useCompany();
  const { has, loading, error, refetch } = useModules();
  const access = usePermissions();
  const pathname = usePathname();
  const info = moduleInfo(module);

  if (loading || access.loading) return <Skeleton className="h-64 w-full" />;

  if (error) {
    return (
      <div role="alert" className="mx-auto max-w-md py-16 text-center">
        <p className="text-[16px]">Não deu para carregar os módulos agora.</p>
        <button onClick={refetch} className="mt-3 text-indigo underline underline-offset-4">
          Tentar de novo
        </button>
      </div>
    );
  }

  const on = has(module);
  // Funcionário sem esta tela no perfil (ADR 0030): o banco também recusa, aqui só explica.
  if (on && !access.canRoute(pathname)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-card bg-white text-indigo shadow-[var(--shadow-soft-md)]">
          <Lock className="h-6 w-6" strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="t-h2 mt-5">Esta tela não está no seu acesso</h1>
        <p className="mt-2 max-w-md text-[15px] leading-6 text-ink-soft">Peça ao dono da empresa para liberar no seu perfil.</p>
      </div>
    );
  }
  if (on && READY_MODULES.includes(module))
    return (
      <>
        {isLeveled(module) && <PlanNotice module={module} />}
        {children}
      </>
    );
  const Icon = on ? Hammer : PowerOff;
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-card bg-white text-indigo shadow-[var(--shadow-soft-md)]">
        <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
      </span>
      <h1 className="t-h2 mt-5">{on ? `${info?.label}: em breve` : `${info?.label} está desligado`}</h1>
      <p className="mt-2 max-w-md text-[15px] leading-6 text-ink-soft">
        {on
          ? "Este módulo está ligado para a sua empresa. A tela chega nas próximas etapas."
          : "Seus dados continuam salvos. Ao ligar o módulo, ele volta na hora."}
      </p>
      {!on && (
        <p className="mt-5 text-[15px]">
          {active?.role === "owner" ? (
            <Link href="/configuracoes" className="text-indigo underline underline-offset-4">
              Ligar em Configurações
            </Link>
          ) : (
            "Peça ao dono da empresa para ligar."
          )}
        </p>
      )}
    </div>
  );
}
