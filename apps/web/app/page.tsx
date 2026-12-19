"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { canRoute } from "@evo/core";
import { useBusinessProfile, useCompany, useCompanyProfile, useModules, useMyAccess } from "@evo/data";
import { sessionIsValid, useAuth } from "@/lib/store/auth";
import { homeHref } from "@/lib/nav";
import { PROFILE_SKIPPED_KEY } from "@/lib/onboarding";
import { Cube } from "@/components/brand/Logo";

/** Raiz: sem sessão vai ao login; sem empresa, a criar uma; senão, à primeira tela dos módulos ligados. */
export default function Home() {
  const router = useRouter();
  const session = useAuth((s) => s.session);
  const ready = useAuth((s) => s.ready);
  const { loading: loadingCompany, companies, active } = useCompany();
  const profile = useCompanyProfile();
  const business = useBusinessProfile();
  const { modules, loading: loadingModules, error } = useModules();
  const access = useMyAccess();

  useEffect(() => {
    if (!ready) return;
    if (!sessionIsValid(session)) return router.replace("/login");
    if (loadingCompany) return;
    if (companies.length === 0) return router.replace("/empresa");
    if (loadingModules) return;
    // Dono que ainda não passou pelo início guiado vai para ele (uma vez; pode pular).
    if (active?.role === "owner") {
      if (profile.isLoading) return;
      if (profile.data && !profile.data.settings.onboardedAt) {
        // conta nova: primeiro as perguntas sobre o negócio, depois os cadastros
        if (business.isLoading) return;
        const pulou = localStorage.getItem(PROFILE_SKIPPED_KEY) === profile.data.id;
        return router.replace(business.data && !business.data.done && !pulou ? "/bem-vindo" : "/comecar");
      }
    }
    // Funcionário: primeira tela que o perfil dele libera (ADR 0030).
    if (active?.role === "staff" && access.isLoading) return;
    const actor = active?.role === "owner" ? null : (access.data ?? null);
    router.replace(error ? "/configuracoes" : homeHref(modules, (href) => !actor || canRoute(actor, href)));
  }, [router, session, ready, loadingCompany, companies.length, loadingModules, modules, error, active?.role, profile.isLoading, profile.data, business.isLoading, business.data, access.isLoading, access.data]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-base" role="status" aria-label="Carregando">
      <Cube size={44} className="animate-pulse" />
    </div>
  );
}
