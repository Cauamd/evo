"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { profileShortcuts } from "@evo/core";
import { useBusinessProfile, useFeature, useModules, useVocab } from "@evo/data";
import { Card } from "@/components/ui/primitives";

/** "Para o seu momento": um atalho por dor marcada no perfil do negócio. Só no plano com dashboard completo. */
export function ProfileWidgets() {
  const liberado = useFeature("dashboard-completo");
  const { data: perfil } = useBusinessProfile();
  const { modules } = useModules();
  const vocab = useVocab();
  if (!liberado || !perfil?.done) return null;
  const atalhos = profileShortcuts(perfil.pains, modules, vocab);
  if (atalhos.length === 0) return null;
  return (
    <section aria-label="Para o seu momento" className="grid gap-4 sm:grid-cols-3">
      {atalhos.map((a) => (
        <Link key={a.id} href={a.href} className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo">
          <Card className="h-full p-5 transition-colors group-hover:border-indigo/40">
            <p className="text-[15px] font-medium text-ink">{a.title}</p>
            <p className="mt-1 text-[14px] text-ink-soft">{a.text}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[14px] font-medium text-indigo">
              Abrir <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </Card>
        </Link>
      ))}
    </section>
  );
}
