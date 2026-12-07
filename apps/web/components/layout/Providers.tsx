"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { ConfettiLayer } from "@/components/ui/Confetti";
import { useAuth } from "@/lib/store/auth";

export function Providers({ children }: { children: React.ReactNode }) {
  // Liga o Supabase Auth: recupera a sessão guardada e acompanha entrar/sair.
  useEffect(() => useAuth.getState().init(), []);
  return (
    <MotionConfig reducedMotion="user">
      {children}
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
