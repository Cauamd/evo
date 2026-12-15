"use client";

import { useState } from "react";
import { BRAND_FONT, accessibleBrand, brandInitials, type Brand } from "@evo/core";
import { brl, cn } from "@/lib/format";
import { Tabs } from "@/components/ui/primitives";

/** Logo da empresa ou as iniciais do negócio na cor principal. */
export function BrandLogo({ brand, logoUrl, name, size = 36, dark }: { brand: Brand; logoUrl: string | null; name: string; size?: number; dark?: boolean }) {
  const c = accessibleBrand(brand.primary);
  const radius = brand.corners === "reto" ? 4 : size / 4;
  if (logoUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: radius }} className={cn("bg-white object-cover", dark && "ring-1 ring-white/10")} />;
  return (
    <span style={{ width: size, height: size, background: c.brand, color: c.contrastText, borderRadius: radius, fontSize: size * 0.38 }} className="inline-flex shrink-0 items-center justify-center font-semibold">
      {brandInitials(name)}
    </span>
  );
}

type View = "painel" | "recibo" | "orcamento";

/** Prévia ao vivo: muda a cada escolha, antes de salvar. Valores de exemplo. */
export function BrandPreview({ brand, logoUrl, name }: { brand: Brand; logoUrl: string | null; name: string }) {
  const [view, setView] = useState<View>("painel");
  const c = accessibleBrand(brand.primary);
  const r = brand.corners === "reto" ? 4 : 14;
  const pad = brand.density === "compacta" ? 12 : 18;
  const shell = { fontFamily: BRAND_FONT[brand.font].css, borderRadius: r };
  const btn = { background: c.brand, color: c.contrastText, borderRadius: brand.corners === "reto" ? 4 : 10 };

  return (
    <div className="space-y-3">
      <Tabs
        id="brand-prev"
        value={view}
        onChange={setView}
        className="max-w-full overflow-x-auto"
        items={[
          { value: "painel", label: "Painel" },
          { value: "recibo", label: "Recibo" },
          { value: "orcamento", label: "Orçamento" },
        ]}
      />
      {view === "painel" && (
        <div style={shell} className={cn("flex overflow-hidden border border-[var(--line-light)] shadow-[var(--shadow-soft-md)]", brand.theme === "escuro" ? "bg-[#08080b]" : "bg-base")}>
          <aside className="hidden w-[118px] shrink-0 flex-col gap-2 p-3 sm:flex">
            <div className="flex items-center gap-2">
              <BrandLogo brand={brand} logoUrl={logoUrl} name={name} size={24} dark />
              <span className="truncate text-[11px] text-lav-clara">{name}</span>
            </div>
            {["Painel", "Vendas", "Clientes", "Estoque"].map((x, i) => (
              <span key={x} className="rounded-[6px] px-2 py-1 text-[11px]" style={i === 0 ? { background: c.brand, color: c.contrastText } : { color: "#c6c9e7" }}>
                {x}
              </span>
            ))}
          </aside>
          <div style={{ padding: pad, borderRadius: r }} className={cn("m-2 flex-1", brand.theme === "claro" ? "bg-white" : "bg-lav-clara")}>
            <p className="text-[12px] text-ink-soft">Bom dia!</p>
            <p className="text-[18px] font-medium text-ink">Vendas do mês</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[
                ["Faturamento", brl(1824000)],
                ["A receber", brl(231000)],
              ].map(([l, v]) => (
                <div key={l} style={{ borderRadius: r, padding: pad / 1.5 }} className="border border-[var(--line-light)] bg-white">
                  <p className="text-[10px] text-ink-soft">{l}</p>
                  <p className="t-data text-[14px] text-ink">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-2 flex h-16 items-end gap-1.5" aria-hidden>
              {[40, 62, 35, 80, 55, 90, 70].map((h, i) => (
                <span key={i} className="flex-1" style={{ height: `${h}%`, background: i === 5 ? c.brand : brand.secondary, opacity: i === 5 ? 1 : 0.45, borderRadius: brand.corners === "reto" ? 1 : 4 }} />
              ))}
            </div>
            <span style={btn} className="mt-3 inline-block px-3 py-1.5 text-[12px] font-medium">
              Ver vendas
            </span>
          </div>
        </div>
      )}
      {view !== "painel" && (
        <div style={{ ...shell, padding: pad + 6 }} className="border border-[var(--line-light)] bg-white text-ink shadow-[var(--shadow-soft-md)]">
          <div className="flex items-center gap-3 border-b pb-3" style={{ borderColor: c.brand }}>
            <BrandLogo brand={brand} logoUrl={logoUrl} name={name} size={40} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{name}</p>
              <p className="truncate text-[11px] text-ink-soft">{[brand.business.doc, brand.business.phone].filter(Boolean).join(" · ") || "Documento e telefone aparecem aqui"}</p>
            </div>
            <span className="ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium" style={btn}>
              {view === "recibo" ? "VENDA Nº 128" : "ORÇAMENTO Nº 42"}
            </span>
          </div>
          <table className="mt-3 w-full text-[12px]">
            <tbody>
              {[
                ["Caixa de papelão M ×20", 6400],
                ["Fita adesiva ×4", 3160],
              ].map(([l, v]) => (
                <tr key={l}>
                  <td className="py-1">{l}</td>
                  <td className="t-data py-1 text-right">{brl(v as number)}</td>
                </tr>
              ))}
              <tr className="border-t font-semibold">
                <td className="py-1.5">Total</td>
                <td className="t-data py-1.5 text-right" style={{ color: c.brand }}>
                  {brl(9560)}
                </td>
              </tr>
            </tbody>
          </table>
          {view === "orcamento" && (
            <span style={btn} className="mt-3 block w-full py-2 text-center text-[12px] font-medium">
              Aprovar orçamento
            </span>
          )}
          <p className="mt-3 text-center text-[11px] text-ink-soft">{view === "recibo" ? brand.business.receiptFooter : brand.business.thanks}</p>
          {brand.business.address && <p className="text-center text-[10px] text-ink-soft/80">{brand.business.address}</p>}
        </div>
      )}
      <p className="t-caption text-ink-soft">Valores de exemplo, só para ver as cores.</p>
    </div>
  );
}
