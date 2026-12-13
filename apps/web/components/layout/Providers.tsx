"use client";

import { useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { ConfettiLayer } from "@/components/ui/Confetti";
import { AuthProvider, CompanyProvider, type ActiveCompanyStorage } from "@evo/data";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { limitKindOf, moduleLockedOf } from "@evo/data";
import { isSessionError } from "@evo/core";
import { LIMIT_EVENT, LimitModal } from "@/components/layout/LimitModal";
import { useAuth } from "@/lib/store/auth";
import { supabase } from "@/lib/supabase";

const ACTIVE_COMPANY_KEY = "evo-empresa";
const activeCompanyStorage: ActiveCompanyStorage = {
  get: async () => localStorage.getItem(ACTIVE_COMPANY_KEY),
  set: async (id) => {
    if (id) localStorage.setItem(ACTIVE_COMPANY_KEY, id);
    else localStorage.removeItem(ACTIVE_COMPANY_KEY);
  },
};

/** A aba voltou para a frente: o AuthProvider confere se a sessão ainda vale. */
function aoVoltar(cb: () => void) {
  const ver = () => document.visibilityState === "visible" && cb();
  document.addEventListener("visibilitychange", ver);
  return () => document.removeEventListener("visibilitychange", ver);
}

export function Providers({ children }: { children: React.ReactNode }) {
  // Liga o Supabase Auth: recupera a sessão guardada e acompanha entrar/sair.
  useEffect(() => useAuth.getState().init(), []);
  const [queryClient] = useState(() => new QueryClient({
    mutationCache: new MutationCache({
      onError: (e) => {
        // Limite do plano (products, customers...) ou módulo fora do plano (stock, purchases...).
        const aviso = limitKindOf(e) ?? moduleLockedOf(e);
        if (aviso) window.dispatchEvent(new CustomEvent(LIMIT_EVENT, { detail: aviso }));
      },
    }),
    // Sessão recusada não tenta de novo: o AuthProvider confere e leva ao login.
    defaultOptions: { queries: { retry: (n, e) => n < 1 && !isSessionError(e), staleTime: 30_000 } } }));
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={supabase} subscribeForeground={aoVoltar}>
          <CompanyProvider client={supabase} storage={activeCompanyStorage}>
            {children}
            <LimitModal />
          </CompanyProvider>
        </AuthProvider>
      </QueryClientProvider>
      <ConfettiLayer />
      <Toaster
        position="bottom-right"
        theme="dark"
        offset={20}
        toastOptions={{
          style: {
            background: "#12143A",
            border: "1px solid rgba(168,163,227,.16)",
            color: "#EAEDFE",
            borderRadius: 14,
            fontFamily: "var(--font-sans)",
            fontSize: 14,
          },
          actionButtonStyle: { background: "#EAEDFE", color: "#0A0B1E", borderRadius: 8, fontWeight: 500 },
          cancelButtonStyle: { background: "#1B1E4A", color: "#C6C9E7", borderRadius: 8 },
        }}
      />
    </MotionConfig>
  );
}
