"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FluidField, FluidProvider } from "@/components/brand/FluidField";
import { AuthShell } from "@/components/features/auth/AuthShell";
import { ToneProvider } from "@/components/ui/tone";
import { sessionIsValid, useAuth } from "@/lib/store/auth";

/**
 * Fundo fluido e card liquid glass persistentes: /login e /cadastro são só o
 * conteúdo do card, então ao trocar de rota o card se transforma em vez de remontar.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const ready = useAuth((s) => s.ready);
  // só redireciona quem já chega logado; depois do login o próprio card faz a saída animada.
  // /empresa (criar empresa ou aceitar convite) também é para quem já entrou.
  // /nova-senha precisa abrir logado: o link do e-mail entra com uma sessão de recuperação.
  useEffect(() => {
    if (!ready || pathname === "/nova-senha" || pathname === "/empresa") return;
    if (sessionIsValid(useAuth.getState().session)) router.replace("/dashboard");
  }, [router, ready, pathname]);

  return (
    <ToneProvider value="dark">
      <FluidProvider>
        <FluidField />
        <AuthShell>{children}</AuthShell>
      </FluidProvider>
    </ToneProvider>
  );
}
