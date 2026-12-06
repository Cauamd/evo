"use client";

import Link from "next/link";
import { Hammer, PowerOff } from "lucide-react";
import { moduleInfo, type ModuleKey } from "@evo/core";
import { useCompany, useModules } from "@evo/data";
import { Skeleton } from "@/components/ui/primitives";

/**
 * Porta de cada módulo. Módulo desligado: explica e leva a Configurações (dono).
 * Módulo ligado: "em breve" até a Fase 1 trocar a tela de demonstração pela real,
 * que lê os dados da empresa no Supabase.
 */
export function ModuleGate({ module }: { module: ModuleKey }) {
  const { active } = useCompany();
  const { has, loading, error, refetch } = useModules();
  const info = moduleInfo(module);

  if (loading) return <Skeleton className="h-64 w-full" />;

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
