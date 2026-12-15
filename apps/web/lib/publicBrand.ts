import type { CSSProperties } from "react";
import { BRAND_FONT, accessibleBrand, mascararTelefone, parsePublicBrand, type PublicBrand } from "@evo/core";

/** Marca própria nas páginas públicas (recibo e orçamento), F4 T9. Sem marca, padrão Evo. */
export function publicBrand(raw: unknown, company: { name: string; phone: string | null }) {
  const b: PublicBrand | null = parsePublicBrand(raw);
  const c = b ? accessibleBrand(b.primary) : null;
  const style: CSSProperties | undefined =
    b && c
      ? ({
          "--brand": c.brand,
          "--brand-contrast": c.contrastText,
          "--brand-solid": c.brand,
          "--brand-solid-contrast": c.contrastText,
          "--ring": c.brand,
          fontFamily: BRAND_FONT[b.font].css,
          ...(b.corners === "reto" ? { borderRadius: 6 } : {}),
        } as CSSProperties)
      : undefined;
  return {
    brand: b,
    style,
    accent: c ? { color: c.brand } : undefined,
    rule: c ? { borderColor: c.brand } : undefined,
    name: b?.businessName ?? company.name,
    phone: b?.phone ?? (company.phone ? mascararTelefone(company.phone) : null),
    doc: b?.doc ?? null,
    address: b?.address ?? null,
  };
}
