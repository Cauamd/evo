"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, X } from "lucide-react";
import { useUI, type OnboardingStep } from "@/lib/store/ui";
import { ProgressBar } from "@/components/ui/primitives";
import { confetti } from "@/components/ui/Confetti";
import { cn } from "@/lib/format";
import { useBusinessProfile, useCashSessions, useCustomers, useEmployees, useFeature, useModules, usePermissions, useProducts, useSales, useSuppliers, useVocab } from "@evo/data";

type Item = { id: OnboardingStep; label: string; href: string; time: string };

/** Os 3 primeiros são iguais para todo mundo; o 4º depende do perfil do negócio e dos módulos ligados */
function useItems(): Item[] {
  const vocab = useVocab();
  const { data: profile } = useBusinessProfile();
  const { modules } = useModules();
  return useMemo(() => {
    const pains = profile?.pains ?? [];
    const items: Item[] = [
      { id: "produto", label: `Cadastrar um ${vocab.product}`, href: "/produtos?novo=1", time: "20 s" },
      { id: "cliente", label: `Cadastrar um ${vocab.customer}`, href: "/clientes?novo=1", time: "30 s" },
      { id: "venda", label: "Registrar a primeira venda", href: "/vendas?nova=1", time: "1 min" },
    ];
    const team = pains.includes("team") || (!!profile?.teamSize && profile.teamSize !== "solo");
    if (team && modules.includes("payroll")) items.push({ id: "funcionario", label: "Cadastrar um funcionário", href: "/equipe?novo=1", time: "40 s" });
    else if ((pains.includes("profit") || profile?.salesChannels.includes("counter")) && modules.includes("cash")) items.push({ id: "caixa", label: "Abrir o caixa do dia", href: "/caixa?abrir=1", time: "15 s" });
    else if (modules.includes("purchases")) items.push({ id: "fornecedor", label: "Cadastrar um fornecedor", href: "/fornecedores?novo=1", time: "30 s" });
    return items;
  }, [vocab, profile, modules]);
}

/** Marca pelo que já existe na conta, então vale em qualquer aparelho. */
function useDone(): Record<OnboardingStep, boolean> {
  const { data: products } = useProducts();
  const { data: customers } = useCustomers();
  const { data: sales } = useSales({ limit: 5 });
  const { data: suppliers } = useSuppliers();
  const { data: employees } = useEmployees();
  const { data: cash } = useCashSessions();
  return { produto: !!products?.length, cliente: !!customers?.length, venda: !!sales?.length, fornecedor: !!suppliers?.length, funcionario: !!employees?.length, caixa: !!cash?.length };
}

/** "Primeiros passos": recolhível, marca sozinho, comemora ao completar */
export function Checklist() {
  const ITEMS = useItems();
  const onboarding = useDone();
  const collapsed = useUI((s) => s.checklistCollapsed);
  const hidden = useUI((s) => s.checklistHidden);
  const set = useUI((s) => s.set);
  const { isOwner } = usePermissions();
  const deluxe = useFeature("implantacao") && isOwner;
  const done = ITEMS.filter((i) => onboarding[i.id]).length;
  const complete = done === ITEMS.length;
  const ref = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const celebrated = useRef(complete);

  useEffect(() => {
    if (done > 0 && !complete) started.current = true;
    if (complete && !celebrated.current) {
      celebrated.current = true;
      if (!started.current) return;
      const r = ref.current?.getBoundingClientRect();
      if (r) confetti(r.left + r.width / 2, r.top + 40);
    }
  }, [complete, done]);

  if (hidden) return null;

  return (
    <div ref={ref} data-tour="checklist" className="rounded-card border border-[var(--line-light)] bg-white shadow-[var(--shadow-soft-sm)]">
      <div className="flex items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="t-h5 text-ink">{complete ? "Tudo pronto. Seu negócio está no ar." : "Primeiros passos"}</h2>
            <span className="t-tag rounded-[4px] border border-indigo/20 px-1.5 py-0.5 text-indigo">
              {done}/{ITEMS.length}
            </span>
          </div>
          <ProgressBar value={done} max={ITEMS.length} className="mt-3 max-w-md" color={complete ? "#5FD3A0" : "var(--brand)"} />
        </div>
        <button
          onClick={() => set({ checklistCollapsed: !collapsed })}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Mostrar primeiros passos" : "Recolher primeiros passos"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-ctl text-ink-soft transition-colors hover:bg-indigo/[0.07] hover:text-ink"
        >
          <motion.span animate={{ rotate: collapsed ? -90 : 0 }} className="flex">
            <ChevronDown className="h-5 w-5" strokeWidth={1.75} />
          </motion.span>
        </button>
        {complete && (
          <button
            onClick={() => set({ checklistHidden: true })}
            aria-label="Esconder primeiros passos"
            className="inline-flex h-9 w-9 items-center justify-center rounded-ctl text-ink-soft transition-colors hover:bg-indigo/[0.07] hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="grid gap-2 overflow-hidden px-5 pb-5 sm:grid-cols-2 xl:grid-cols-4"
          >
            {ITEMS.map((it) => {
              const ok = onboarding[it.id];
              return (
                <li key={it.id}>
                  <Link
                    href={it.href}
                    className={cn(
                      "group flex h-full items-center gap-3 rounded-[14px] border px-3.5 py-3 transition-colors",
                      ok ? "border-sucesso/40 bg-sucesso/[0.08]" : "border-[var(--line-light)] hover:border-[var(--line-light-hover)] hover:bg-[#f7f8ff]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                        ok ? "border-sucesso-ink bg-sucesso-ink text-white" : "border-indigo/30 text-transparent",
                      )}
                    >
                      <motion.span initial={false} animate={{ scale: ok ? 1 : 0.4, opacity: ok ? 1 : 0 }} className="flex">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                      </motion.span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-[14px] leading-5", ok ? "text-ink-soft line-through decoration-ink-soft/40" : "text-ink")}>{it.label}</span>
                      <span className="t-data block text-[11px] text-ink-soft">{ok ? "feito" : it.time}</span>
                    </span>
                    {!ok && <ArrowRight className="h-4 w-4 text-ink-soft transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />}
                    <span className="sr-only">{ok ? "(concluído)" : "(pendente)"}</span>
                  </Link>
                </li>
              );
            })}
            {deluxe && (
              <li className="sm:col-span-2 lg:col-span-full">
                <Link href="/implantacao" className="group flex items-center gap-3 rounded-[14px] border border-indigo/30 bg-lav-clara/60 px-3.5 py-3 text-[14px] text-ink hover:border-indigo/60">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">Deluxe: roteiro de implantação</span>
                    <span className="t-caption text-ink-soft">Marca, equipe, cobrança, site e um treinamento de 1h com o Evo.</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-ink-soft transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
