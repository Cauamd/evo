"use client";

import { SubscriptionBanner } from "@/components/layout/SubscriptionBanner";
import { ProfilePrompt } from "@/components/features/onboarding/ProfilePrompt";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar, SidebarContent } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { CommandMenu } from "@/components/layout/CommandMenu";
import { RouteProgress } from "@/components/layout/RouteProgress";
import { ModuleGate } from "@/components/layout/ModuleGate";
import { Tour } from "@/components/features/onboarding/Tour";
import { Drawer } from "@/components/ui/Modal";
import { ToneProvider } from "@/components/ui/tone";
import { Cube } from "@/components/brand/Logo";
import { LockedModuleModal } from "@/components/layout/LockedModuleModal";
import { BrandProvider } from "@/components/layout/BrandProvider";
import { useCompany, useVocab } from "@evo/data";
import { sessionIsValid, useAuth } from "@/lib/store/auth";
import { useUI } from "@/lib/store/ui";
import { vocabLabel } from "@evo/core";
import { moduleForPath, PAGE_TITLES } from "@/lib/nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const session = useAuth((s) => s.session);
  const ready = useAuth((s) => s.ready);
  const { loading: loadingCompany, companies } = useCompany();
  const vocab = useVocab();
  const toggleSidebar = useUI((s) => s.toggleSidebar);
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMounted(true), []);

  // Guard: sem sessão válida, volta para o login
  useEffect(() => {
    if (!mounted || !ready) return;
    if (!sessionIsValid(session)) {
      router.replace(`/login?voltar=${encodeURIComponent(pathname)}`);
    }
  }, [mounted, ready, session, router, pathname]);

  // Primeiro acesso: sem empresa ainda, vai criar a sua ou aceitar um convite
  useEffect(() => {
    if (!mounted || !ready || !sessionIsValid(session) || loadingCompany) return;
    if (companies.length === 0) router.replace("/empresa");
  }, [mounted, ready, session, loadingCompany, companies.length, router]);

  // Atalho [ para recolher/expandir a sidebar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "[" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      toggleSidebar();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [toggleSidebar]);

  useEffect(() => {
    const base = PAGE_TITLES[pathname] ?? (pathname.startsWith("/clientes/") ? "Cliente" : null);
    if (base) document.title = `${vocabLabel(base, vocab)} · Evo`;
  }, [pathname, vocab]);

  if (!mounted || !ready || !sessionIsValid(session) || loadingCompany || companies.length === 0) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-base" role="status" aria-label="Carregando">
        <Cube size={44} className="animate-pulse" />
      </div>
    );
  }

  const mod = moduleForPath(pathname);

  return (
    <div className="flex min-h-dvh bg-base">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-ctl focus:bg-lav-clara focus:px-4 focus:py-2 focus:text-ink">
        Pular para o conteúdo
      </a>
      <BrandProvider />
      <RouteProgress />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col lg:pb-3 lg:pr-3">
        <Topbar onOpenMenu={() => setMenuOpen(true)} />
        <ToneProvider value="light">
          <main
            id="conteudo"
            className="print-area relative min-w-0 flex-1 rounded-t-panel bg-lav-clara px-4 pb-24 pt-6 text-ink shadow-[var(--shadow-lg)] sm:px-6 sm:pt-8 lg:rounded-panel lg:px-8 lg:pb-10 xl:px-10"
          >
            <SubscriptionBanner />
            <ProfilePrompt />
            {mod ? <ModuleGate module={mod}>{children}</ModuleGate> : children}
          </main>
        </ToneProvider>
      </div>

      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" side="left" tone="dark" width="max-w-[300px]" hideHeader>
        <SidebarContent collapsed={false} mobile onNavigate={() => setMenuOpen(false)} />
      </Drawer>

      <CommandMenu />
      <LockedModuleModal />
      <Tour />
    </div>
  );
}
