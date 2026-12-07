"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "./Button";

/** Erro de carregamento com o que fazer em seguida. */
export function LoadError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <AlertTriangle className="h-6 w-6 text-erro-ink" strokeWidth={1.75} aria-hidden />
      <p className="mt-3 text-[16px] text-ink">{message ?? "Não deu para carregar agora."}</p>
      <p className="mt-1 text-[14px] text-ink-soft">Confira a internet e tente de novo.</p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  );
}

/** Mensagem de erro de uma mutação (DataError já vem em português). */
export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo agora. Tente de novo em instantes.");
