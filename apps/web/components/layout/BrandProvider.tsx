"use client";

import { useLayoutEffect } from "react";
import { BRAND_CACHE_KEY, BRAND_VAR_KEYS, brandTokens, EVO_BRAND, type BrandTokens } from "@evo/core";
import { useActiveBrand } from "@evo/data";

/** Escreve as variáveis da marca no elemento e limpa as que sobraram da marca anterior. */
export function applyBrandTokens(root: HTMLElement, t: BrandTokens) {
  for (const k of BRAND_VAR_KEYS) {
    const v = t.vars[k];
    if (v) root.style.setProperty(k, v);
    else root.style.removeProperty(k);
  }
  root.dataset.theme = t.theme;
  root.dataset.density = t.density;
}

/**
 * Marca própria no sistema todo (dono e equipe), F4 T9. Fora do Deluxe, useActiveBrand devolve
 * o padrão Evo. O cache em localStorage é lido pelo script do <head>, para a cor não piscar no reload.
 * Ao sair do sistema (login, páginas públicas), volta ao padrão Evo.
 */
export function BrandProvider() {
  const { brand } = useActiveBrand();
  useLayoutEffect(() => {
    const t = brandTokens(brand);
    applyBrandTokens(document.documentElement, t);
    try {
      localStorage.setItem(BRAND_CACHE_KEY, JSON.stringify(t));
    } catch {
      /* modo privado sem storage: só não fica o cache */
    }
  }, [brand]);
  useLayoutEffect(() => () => applyBrandTokens(document.documentElement, brandTokens(EVO_BRAND)), []);
  return null;
}
