import type { ReactNode } from "react";
import { Clock, MapPin, MessageCircle } from "lucide-react";
import { BRAND_FONT, accessibleBrand, brandInitials, mascararTelefone, siteModel, type BrandFont, type SiteContent } from "@evo/core";
import { brl, cn, whatsappLink } from "@/lib/format";

export interface SiteViewBrand {
  primary: string | null;
  secondary: string | null;
  font: BrandFont;
}

export interface SiteViewProduct {
  id: string;
  name: string;
  priceCents: number;
  photoUrl: string | null;
}

/**
 * O site do negócio (F4 T10). Sem hooks: a mesma vista serve para a prévia do editor
 * (device "mobile" ou "desktop", num quadro) e para a página pública (device "page").
 */
export function SiteView({
  content,
  modelId,
  brand,
  logoUrl,
  name,
  products,
  device,
  contactSlot,
  urlLabel,
}: {
  content: SiteContent;
  modelId: string;
  brand: SiteViewBrand;
  logoUrl: string | null;
  name: string;
  products: SiteViewProduct[];
  device: "mobile" | "desktop" | "page";
  /** Formulário de contato de verdade (página pública). Sem ele, mostra um formulário de mentira. */
  contactSlot?: ReactNode;
  urlLabel?: string;
}) {
  const model = siteModel(modelId);
  const accent = accessibleBrand(brand.primary ?? model.colors[1]);
  const secondary = brand.secondary ?? model.colors[1];
  const dark = model.id === "noturno";
  const bg = model.colors[0];
  const fg = dark ? "#eaedfe" : "#0a0b1e";
  const muted = dark ? "#c6c9e7" : "#4a4f7d";
  const panel = dark ? "rgba(255,255,255,.06)" : "#ffffff";
  const mobile = device === "mobile";
  const page = device === "page";
  const btn = { background: accent.brand, color: accent.contrastText };
  const wa = content.whatsapp ? whatsappLink(content.whatsapp, `Oi! Vi o site de ${name} e queria saber mais.`) : null;
  const twoCols = page ? "md:grid-cols-2" : mobile ? "" : "grid-cols-2";

  const corpo = (
    <div style={{ background: bg, color: fg, fontFamily: BRAND_FONT[brand.font].css }} className={cn(!page && "max-h-[620px] overflow-y-auto", page && "min-h-screen")}>
      <div className={cn(page && "mx-auto max-w-5xl")}>
        <header className="flex items-center gap-2 px-5 py-4">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-[8px] bg-white object-cover" />
          ) : (
            <span style={btn} className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[12px] font-semibold" aria-hidden>
              {brandInitials(name)}
            </span>
          )}
          <span className="text-[15px] font-semibold">{name}</span>
          {!mobile && (
            <nav className={cn("ml-auto gap-4 text-[13px]", page ? "hidden sm:flex" : "flex")} style={{ color: muted }} aria-label="Menu do site">
              {page ? <a href="#sobre">Sobre</a> : <span>Sobre</span>}
              {products.length > 0 && (page ? <a href="#destaques">Destaques</a> : <span>Destaques</span>)}
              {page ? <a href="#contato">Contato</a> : <span>Contato</span>}
            </nav>
          )}
        </header>

        <section id="sobre" className={cn("grid items-center gap-6 px-5", mobile ? "py-8" : "py-12", twoCols)}>
          <div>
            <h1 className={cn("font-semibold leading-tight", mobile ? "text-[26px]" : "text-[34px]")}>{content.slogan || name}</h1>
            {content.about && (
              <p className="mt-3 whitespace-pre-line text-[15px] leading-6" style={{ color: muted }}>
                {content.about}
              </p>
            )}
            {wa &&
              (page ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" style={btn} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-[15px] font-medium">
                  <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Chamar no WhatsApp
                </a>
              ) : (
                <span style={btn} className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium">
                  <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Chamar no WhatsApp
                </span>
              ))}
          </div>
          {!mobile && <div className={cn("aspect-[4/3] rounded-[16px]", page && "hidden md:block")} style={{ background: `linear-gradient(135deg, ${accent.brand}, ${secondary})`, opacity: 0.85 }} aria-hidden />}
        </section>

        {products.length > 0 && (
          <section id="destaques" className="px-5 pb-10">
            <h2 className="text-[18px] font-semibold">Destaques</h2>
            <ul className={cn("mt-3 grid gap-3", mobile ? "grid-cols-2" : page ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4" : "grid-cols-4")}>
              {products.map((p) => (
                <li key={p.id} className="rounded-[12px] p-3" style={{ background: panel }}>
                  {p.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photoUrl} alt="" className="aspect-square w-full rounded-[8px] object-cover" />
                  ) : (
                    <div className="aspect-square rounded-[8px]" style={{ background: `${accent.brand}22` }} aria-hidden />
                  )}
                  <p className="mt-2 truncate text-[13px]">{p.name}</p>
                  <p className="t-data text-[13px] font-semibold">{brl(p.priceCents)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {content.gallery.length > 0 && (
          <section className="px-5 pb-10" aria-label="Galeria">
            <h2 className="text-[18px] font-semibold">Galeria</h2>
            <div className={cn("mt-3 grid gap-2", mobile ? "grid-cols-3" : page ? "grid-cols-3 md:grid-cols-6" : "grid-cols-6")}>
              {content.gallery.map((g, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={g} alt={`Foto ${i + 1} de ${name}`} className="aspect-square w-full rounded-[8px] object-cover" />
              ))}
            </div>
          </section>
        )}

        <section id="contato" className={cn("grid gap-4 px-5 pb-10", twoCols)}>
          <div className="space-y-2 text-[14px]">
            {content.hours && (
              <p className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden /> {content.hours}
              </p>
            )}
            {content.address && (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden /> {content.address}
              </p>
            )}
            {content.whatsapp && (
              <p className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden /> {mascararTelefone(content.whatsapp)}
              </p>
            )}
            {content.showMap && content.address && (
              page ? (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(content.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-[12px] px-4 py-3 text-[14px] font-medium underline underline-offset-4"
                  style={{ background: panel }}
                >
                  <MapPin className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Ver no mapa
                </a>
              ) : (
                <div className="flex h-28 items-center justify-center rounded-[12px] text-[12px]" style={{ background: panel, color: muted }}>
                  Mapa: {content.address}
                </div>
              )
            )}
          </div>
          {content.contactForm &&
            (contactSlot ?? (
              <div className="space-y-2 rounded-[12px] p-3" style={{ background: panel }}>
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
            ))}
        </section>

        <footer className="px-5 py-5 text-center text-[12px]" style={{ color: muted }}>
          {name} · feito com Evo
        </footer>
      </div>
    </div>
  );

  if (page) return corpo;
  return (
    <div className={cn("mx-auto overflow-hidden border border-[var(--line-light)] shadow-[var(--shadow-soft-md)] transition-[max-width] duration-300", mobile ? "max-w-[360px] rounded-[28px] border-[6px] border-ink" : "max-w-full rounded-[14px]")}>
      {!mobile && (
        <div className="flex items-center gap-1.5 bg-[#e9eaf3] px-3 py-2" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          {urlLabel && <span className="t-data ml-3 truncate rounded-full bg-white px-3 py-0.5 text-[11px] text-ink-soft">{urlLabel}</span>}
        </div>
      )}
      {corpo}
    </div>
  );
}
