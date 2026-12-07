"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { sessionIsValid, useAuth } from "@/lib/store/auth";
import { Cube } from "@/components/brand/Logo";

/** Raiz: manda para o dashboard (com sessão) ou para o login */
export default function Home() {
  const router = useRouter();
  const session = useAuth((s) => s.session);
  useEffect(() => {
    router.replace(sessionIsValid(session) ? "/dashboard" : "/login");
  }, [router, session]);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-base" role="status" aria-label="Carregando">
      <Cube size={44} className="animate-pulse" />
    </div>
  );
}
