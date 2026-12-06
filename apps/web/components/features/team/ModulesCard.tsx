"use client";

import { useState } from "react";
import { Boxes } from "lucide-react";
import { toast } from "sonner";
import { MODULES, activeDependents, missingDependencies, type ModuleKey } from "@evo/core";
import { AuthError, useCompany, useModules, useSetModule } from "@evo/data";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/format";

/** Liga e desliga módulos da empresa. Só o dono muda; desligar não apaga dados. */
export function ModulesCard() {
  const { active } = useCompany();
  const { modules, loading, error, refetch } = useModules();
  const setModule = useSetModule();
  const [message, setMessage] = useState("");
  const isOwner = active?.role === "owner";

  const toggle = (key: ModuleKey, enabled: boolean) => {
    setMessage("");
    setModule.mutate(
      { key, enabled },
      {
        onSuccess: () => toast.success(enabled ? "Módulo ligado" : "Módulo desligado. Seus dados continuam salvos."),
        onError: (e) => setMessage(e instanceof AuthError ? e.message : "Não deu para mudar o módulo agora."),
      },
    );
  };

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<Boxes className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Módulos"
        subtitle={isOwner ? "Escolha o que aparece no menu. Desligar não apaga nada." : "Só o dono da empresa liga e desliga módulos."}
      />
      {message && (
        <p role="alert" className="mt-4 rounded-ctl border border-erro-ink/30 bg-erro-ink/10 px-3.5 py-2.5 text-[14px] leading-5 text-erro-ink">
          {message}
        </p>
      )}
      {loading ? (
        <Skeleton className="mt-5 h-40 w-full" />
      ) : error ? (
        <p role="alert" className="mt-5 text-[14px] text-erro-ink">
          Não deu para carregar os módulos.{" "}
          <button onClick={refetch} className="underline underline-offset-4">
            Tentar de novo
          </button>
        </p>
      ) : (
        <ul aria-label="Módulos" className="mt-4 divide-y divide-indigo/10">
          {MODULES.map((m) => {
            const on = modules.includes(m.key);
            const falta = on ? [] : missingDependencies(m.key, modules);
            const dependentes = on ? activeDependents(m.key, modules) : [];
            const blocked = falta.length > 0 || dependentes.length > 0;
            const hint = falta.length
              ? `Ligue antes: ${falta.map((f) => f.label).join(", ")}`
              : dependentes.length
                ? `Em uso por: ${dependentes.map((d) => d.label).join(", ")}`
                : m.description;
            return (
              <li key={m.key} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{m.label}</p>
                  <p className={cn("text-[13px]", blocked ? "text-ink-soft" : "text-ink-soft/80")}>{hint}</p>
                </div>
                {on && <Badge tone="sucesso">Ligado</Badge>}
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${m.label}: ${on ? "ligado" : "desligado"}`}
                  disabled={!isOwner || blocked || setModule.isPending}
                  onClick={() => toggle(m.key, !on)}
                  className={cn(
                    "relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                    on ? "bg-indigo" : "bg-indigo/25",
                  )}
                >
                  <span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]", on ? "left-[22px]" : "left-0.5")} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
