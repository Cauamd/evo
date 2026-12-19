"use client";

import { Clock, MapPin, MessageCircle, ShoppingBag } from "lucide-react";
import { LANDING_MODELS, type LandingLevel } from "@/lib/plans";
import { EVO_BRAND, accessibleBrand, type Brand } from "@evo/core";
import type { Product } from "@evo/data";
import type { SiteContent } from "@/lib/store/siteRequest";
import { brl, cn } from "@/lib/format";
import { BrandLogo } from "@/components/features/brand/BrandPreview";

type Model = (typeof LANDING_MODELS)[number];

/** Prévia ilustrativa da landing: modelo escolhido, cores da marca e o que cada nível acrescenta */
export function SitePreview({ content, modelId, brand, logoUrl, products, device, level }: { content: SiteContent; modelId: string; brand: Brand; logoUrl: string | null; products: Product[]; device: "mobile" | "desktop"; level: LandingLevel }) {
  const flags = { extras: level !== "basica", storefront: level === "completa" };
  const model: Model = LANDING_MODELS.find((m) => m.id === modelId) ?? LANDING_MODELS[0];
  const custom = brand.primary.toLowerCase() !== EVO_BRAND.primary.toLowerCase();
  const accent = accessibleBrand(custom ? brand.primary : model.colors[1]);
  const dark = model.id === "noturno";
  const bg = model.colors[0];
  const fg = dark ? "#EAEDFE" : "#0A0B1E";
  const muted = dark ? "#C6C9E7" : "#4A4F7D";
  const name = content.name || brand.businessName || "Seu negócio";
  const featured = products.filter((p) => content.featured.includes(p.id));
  const mobile = device === "mobile";
  const btn = { background: accent.brand, color: accent.contrastText };
  return (
    <div className={cn("mx-auto overflow-hidden border border-[var(--line-light)] shadow-[var(--shadow-soft-md)] transition-[max-width] duration-300", mobile ? "max-w-[360px] rounded-[28px] border-[6px] border-ink" : "max-w-full rounded-[14px]")}>
      {!mobile && (
        <div className="flex items-center gap-1.5 bg-[#e9eaf3] px-3 py-2" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="t-data ml-3 truncate rounded-full bg-white px-3 py-0.5 text-[11px] text-ink-soft">evo.app/{content.name ? content.name.toLowerCase().replace(/\s+/g, "-") : "seu-negocio"}</span>
        </div>
      )}
      <div style={{ background: bg, color: fg, fontFamily: "var(--font-sans)" }} className="max-h-[620px] overflow-y-auto">
        <header className="flex items-center gap-2 px-5 py-4">
          <BrandLogo brand={{ ...brand, primary: accent.brand }} logoUrl={logoUrl} name={name} size={28} />
          <span className="text-[14px] font-semibold">{name}</span>
          {!mobile && (
            <nav className="ml-auto flex gap-4 text-[12px]" style={{ color: muted }} aria-label="Menu do site (prévia)">
              <span>Sobre</span>
              {featured.length > 0 && <span>Produtos</span>}
              <span>Contato</span>
            </nav>
          )}
        </header>
        <section className={cn("px-5", mobile ? "py-8" : "grid grid-cols-2 items-center gap-6 py-12")}>
          <div>
            <h3 className={cn("font-semibold leading-tight", mobile ? "text-[24px]" : "text-[32px]")}>{content.slogan || "Seu slogan aqui"}</h3>
            <p className="mt-3 text-[13px] leading-5" style={{ color: muted }}>
              {content.about}
            </p>
            {content.whatsapp && (
              <span style={btn} className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium">
                <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Chamar no WhatsApp
              </span>
            )}
          </div>
          {!mobile && <div className="aspect-[4/3] rounded-[16px]" style={{ background: `linear-gradient(135deg, ${accent.brand}, ${brand.secondary})`, opacity: 0.85 }} aria-hidden />}
        </section>
        {featured.length > 0 && (
          <section className="px-5 pb-8">
            <p className="text-[15px] font-semibold">Destaques</p>
            <div className={cn("mt-3 grid gap-3", mobile ? "grid-cols-2" : "grid-cols-4")}>
              {featured.slice(0, 8).map((p) => (
                <div key={p.id} className="rounded-[12px] p-3" style={{ background: dark ? "rgba(255,255,255,.06)" : "#fff" }}>
                  <div className="aspect-square rounded-[8px]" style={{ background: `${accent.brand}22` }} aria-hidden />
                  <p className="mt-2 truncate text-[12px]">{p.name}</p>
                  <p className="t-data text-[12px] font-semibold">{brl(p.priceCents)}</p>
                  {flags.storefront && (
                    <span style={btn} className="mt-2 flex items-center justify-center gap-1 rounded-full py-1 text-[11px]">
                      <ShoppingBag className="h-3 w-3" aria-hidden /> Pedir
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        <section className={cn("grid gap-4 px-5 pb-8", !mobile && "grid-cols-2")}>
          <div className="space-y-2 text-[13px]">
            <p className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden /> {content.hours || "Seu horário"}
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden /> {content.address || "Seu endereço"}
            </p>
            {flags.extras && content.address && (
              <div className="flex h-28 items-center justify-center rounded-[12px] text-[12px]" style={{ background: dark ? "rgba(255,255,255,.06)" : "#e4e7f2", color: muted }}>
                Mapa ({content.address.split("·")[0]})
              </div>
            )}
          </div>
          {flags.extras && (
            <div className="space-y-2 rounded-[12px] p-3" style={{ background: dark ? "rgba(255,255,255,.06)" : "#fff" }}>
              <p className="text-[13px] font-semibold">Fale com a gente</p>
              {["Nome", "WhatsApp", "Mensagem"].map((f) => (
                <div key={f} className="h-7 rounded-[6px] px-2 text-[11px] leading-7" style={{ background: dark ? "rgba(255,255,255,.08)" : "#f1f2f8", color: muted }}>
                  {f}
                </div>
              ))}
              <span style={btn} className="block rounded-full py-1.5 text-center text-[12px]">
                Enviar
              </span>
            </div>
          )}
        </section>
        <footer className="px-5 py-4 text-center text-[11px]" style={{ color: muted }}>
          {name} · feito com Evo
        </footer>
      </div>
    </div>
  );
}
