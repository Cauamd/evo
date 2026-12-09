"use client";

import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PERMISSIONS, useCompanyProfile, useModules, useSaveSettings, type Permission } from "@evo/data";
import { Card, CardHeader, Skeleton } from "@/components/ui/primitives";
import { Checkbox } from "@/components/ui/Field";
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
  const perms = profile?.settings.permissions;

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Regras da empresa" subtitle="Só você, como dono, vê e muda isto." />
      {isLoading || !perms ? (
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
          <fieldset>
            <legend className="text-[14px] font-medium text-ink">O que o funcionário pode fazer</legend>
            <p className="t-caption mt-1 text-ink-soft">Vender e cadastrar clientes ele sempre pode.</p>
            <div className="mt-3 space-y-3">
              {PERMISSIONS.map((p) => (
                <div key={p.key}>
                  <Checkbox checked={perms[p.key]} onChange={(v: boolean) => void run({ permissions: { [p.key]: v } as Partial<Record<Permission, boolean>> }, "Permissão salva")} label={p.label} />
                  <p className="t-caption ml-7 text-ink-soft">{p.description}</p>
                </div>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </Card>
  );
}
