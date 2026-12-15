import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { accessibleBrand, parsePublicBrand, parseSiteContent, siteModel } from "@evo/core";
import { SiteView } from "@/components/features/site/SiteView";
import { ContactForm } from "./ContactForm";
import { buscarSite } from "./data";

// Site do negócio (F4 T10): público, sem login, sem dados internos. Atualiza em até 1 minuto.
export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ apelido: string }> }): Promise<Metadata> {
  const { apelido } = await params;
  const s = await buscarSite(apelido);
  if (!s) return { title: "Site não encontrado", robots: { index: false } };
  const c = parseSiteContent(s.content);
  const brand = parsePublicBrand(s.brand);
  const nome = c.name || brand?.businessName || s.company_name;
  const titulo = c.seo.title || nome;
  const descricao = c.seo.description || c.slogan || c.about.slice(0, 160);
  return {
    title: { absolute: titulo },
    description: descricao || undefined,
    openGraph: { title: titulo, description: descricao || undefined, images: s.company_logo_url ? [s.company_logo_url] : undefined },
  };
}

export default async function SitePublico({ params }: { params: Promise<{ apelido: string }> }) {
  const { apelido } = await params;
  const s = await buscarSite(apelido);
  if (!s) notFound();
  const c = parseSiteContent(s.content);
  const brand = parsePublicBrand(s.brand);
  const model = siteModel(s.model);
  const nome = c.name || brand?.businessName || s.company_name;
  const accent = accessibleBrand(brand?.primary ?? model.colors[1]);
  const dark = model.id === "noturno";

  return (
    <main>
      <SiteView
        device="page"
        content={c}
        modelId={s.model}
        brand={{ primary: brand?.primary ?? null, secondary: brand?.secondary ?? null, font: brand?.font ?? "evo" }}
        logoUrl={s.company_logo_url}
        name={nome}
        products={s.products.map((p) => ({ id: p.id, name: p.name, priceCents: p.price_cents, photoUrl: p.photo_url }))}
        contactSlot={
          <ContactForm
            apelido={s.slug}
            accent={accent.brand}
            accentText={accent.contrastText}
            panel={dark ? "rgba(255,255,255,.06)" : "#ffffff"}
            field={dark ? "rgba(255,255,255,.08)" : "#f1f2f8"}
            muted={dark ? "#c6c9e7" : "#4a4f7d"}
          />
        }
      />
    </main>
  );
}
