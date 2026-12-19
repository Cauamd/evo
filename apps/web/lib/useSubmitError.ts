"use client";

import { useState } from "react";

/**
 * Erro de formulário que some sozinho quando o que foi digitado muda (teste da web: o aviso continuava na tela
 * depois de corrigir o campo e só sumia ao enviar de novo). `values` é tudo que a pessoa pode mexer no formulário.
 * Guarda junto com o erro uma "foto" dos valores; se os valores mudarem, o erro deixa de aparecer.
 */
export function useSubmitError<T>(values: unknown, empty: T): readonly [T, (error: T) => void] {
  const [state, setState] = useState<{ error: T; snapshot: string } | null>(null);
  const snapshot = JSON.stringify(values) ?? "";
  const visible = state && state.snapshot === snapshot ? state.error : empty;
  return [visible, (error: T) => setState({ error, snapshot })] as const;
}
