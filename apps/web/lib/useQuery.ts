"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Lê um parâmetro da URL e permite limpar (ex.: ?novo=1 abre o modal e some depois) */
export function useQueryParam(name: string) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const value = params.get(name);
  const clear = useCallback(() => {
    const next = new URLSearchParams(params.toString());
    next.delete(name);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, name, router, pathname]);
  return [value, clear] as const;
}
