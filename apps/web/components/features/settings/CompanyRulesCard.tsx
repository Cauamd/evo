"use client";

import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useCompanyProfile, useModules, useSaveSettings } from "@evo/data";
import { Card, CardHeader, Skeleton } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";
import { cn } from "@/lib/format";

/** Regras da empresa (só o dono vê): venda sem estoque e o que o funcionário pode fazer. */
export function CompanyRulesCard() {
  const { data: profile, isLoading } = useCompanyProfile();
  const { has } = useModules();
  const save = useSaveSettings();

  const run = async (input: Parameters<typeof save.mutateAsync>[0], ok: string) => {
    try {
      await save.mutateAsync(input);
      toast.success(ok);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const policy = profile?.settings.stockPolicy ?? "warn";

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Regras da empresa" subtitle="Só você, como dono, vê e muda isto." />
      {isLoading || !profile ? (
        <Skeleton className="mt-5 h-32 w-full" />
      ) : (
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          {has("stock") && (
            <fieldset>
              <legend className="text-[14px] font-medium text-ink">Venda sem estoque</legend>
              <div className="mt-2 space-y-2" role="radiogroup" aria-label="Venda sem estoque">
                {(
                  [
                    {
                      value: "warn",
                      label: "Avisar e deixar vender",
                      hint: "O saldo fica negativo até você registrar a entrada.",
                    },
                    {
                      value: "block",
                      label: "Bloquear a venda",
                      hint: "Só vende o que tem em estoque.",
                    },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={policy === o.value}
                    disabled={save.isPending}
                    onClick={() => policy !== o.value && void run({ stockPolicy: o.value }, "Regra de estoque salva")}
                    className={cn(
                      "w-full rounded-[14px] border px-4 py-3 text-left transition-colors",
                      policy === o.value ? "border-indigo bg-lav-clara" : "border-[var(--line-light)] hover:border-[var(--line-light-hover)]",
                    )}
                  >
                    <span className="block text-[15px] text-ink">{o.label}</span>
                    <span className="t-caption block text-ink-soft">{o.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <div>
            <p className="text-[14px] font-medium text-ink">O que o funcionário pode fazer</p>
            <p className="t-caption mt-1 text-ink-soft">
              Agora é por pessoa: em <strong className="font-medium">Usuários e convites</strong>, toque em <strong className="font-medium">Acesso</strong> e escolha o perfil (Gerente, Vendedor, Caixa, Estoquista) ou ajuste tela por tela.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
