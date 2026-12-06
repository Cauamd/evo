"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCompany, useModules } from "@evo/data";
import { sessionIsValid, useAuth } from "@/lib/store/auth";
import { homeHref } from "@/lib/nav";
import { Cube } from "@/components/brand/Logo";

/** Raiz: sem sessão vai ao login; sem empresa, a criar uma; senão, à primeira tela dos módulos ligados. */
export default function Home() {
  const router = useRouter();
  const session = useAuth((s) => s.session);
  const ready = useAuth((s) => s.ready);
  const { loading: loadingCompany, companies } = useCompany();
  const { modules, loading: loadingModules, error } = useModules();

  useEffect(() => {
    if (!ready) return;
    if (!sessionIsValid(session)) return router.replace("/login");
    if (loadingCompany) return;
    if (companies.length === 0) return router.replace("/empresa");
    if (loadingModules) return;
    router.replace(error ? "/configuracoes" : homeHref(modules));
  }, [router, session, ready, loadingCompany, companies.length, loadingModules, modules, error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-base" role="status" aria-label="Carregando">
      <Cube size={44} className="animate-pulse" />
    </div>
  );
}
