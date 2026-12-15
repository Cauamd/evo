"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Check, EyeOff, ImagePlus, Lock, Monitor, Rocket, Save, Smartphone, Trash2 } from "lucide-react";
import { EMPTY_SITE_CONTENT, SITE_LIMITS, SITE_MODELS, mascararTelefone, siteContentProblems, slugProblem, slugify, type SiteContent, type SiteModelId } from "@evo/core";
import {
  useActiveBrand,
  useCompany,
  useFeature,
  useMarkSiteLeadsRead,
  usePermissions,
  useProducts,
  useSaveSite,
  useSetSitePublished,
  useSite,
  useSiteLeads,
  useUploadSiteImage,
  type CompanySite,
} from "@evo/data";
import { cn, dateTimeBR, maskPhone, whatsappLink } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { LoadError } from "@/components/ui/LoadError";
import { Switch } from "@/components/ui/Switch";
import { Badge, Callout, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { CopyField } from "@/components/features/charges/ChargeParts";
import { SiteView } from "@/components/features/site/SiteView";

type Aba = "modelo" | "conteudo" | "endereco" | "seo" | "contatos";

/** Item da Intermediária (Deluxe) fora do plano: aparece com cadeado. */
function Trava({ liberado, titulo, children }: { liberado: boolean; titulo: string; children: React.ReactNode }) {
  if (liberado) return <>{children}</>;
  return (
    <a href="/planos" className="flex w-full items-center gap-3 rounded-ctl border border-dashed border-[var(--line-light-hover)] bg-lav-clara/50 p-4 text-left">
      <Lock className="h-4 w-4 shrink-0 text-ink-soft" strokeWidth={1.75} aria-hidden />
      <span className="min-w-0">
        <span className="block text-[14px] font-medium text-ink">{titulo}</span>
        <span className="t-caption text-ink-soft">Faz parte do plano Deluxe. Toque para ver os planos.</span>
      </span>
    </a>
  );
}

function Contatos() {
  const leads = useSiteLeads();
  const marcar = useMarkSiteLeadsRead();
  if (leads.isLoading) return <PageSkeleton />;
  if (leads.isError) return <LoadError message="Não deu para carregar as mensagens." onRetry={() => void leads.refetch()} />;
  const lista = leads.data ?? [];
  const novas = lista.filter((l) => !l.readAt).length;
  return (
    <Card className="p-5">
      <CardHeader
        title="Mensagens do site"
        subtitle="Quem escreveu pelo formulário de contato."
        actions={novas > 0 ? <Button size="sm" variant="ghost" loading={marcar.isPending} onClick={() => marcar.mutate()}>Marcar como lidas</Button> : undefined}
      />
      {lista.length === 0 ? (
        <EmptyState title="Ninguém escreveu ainda" description="Quando alguém mandar mensagem pelo site, ela aparece aqui e no sino." />
      ) : (
        <ul className="mt-3 divide-y divide-[var(--line-light)]">
          {lista.map((l) => (
            <li key={l.id} className="flex flex-wrap items-start gap-3 py-3 text-[14px]">
              <div className="min-w-0 flex-1">
                <p className="text-ink">
                  <strong>{l.name}</strong> · <span className="t-data">{mascararTelefone(l.phone)}</span> {!l.readAt && <Badge tone="indigo">Nova</Badge>}
                </p>
                <p className="whitespace-pre-line text-ink-soft">{l.message}</p>
                <p className="t-caption text-ink-soft">{dateTimeBR(l.createdAt)}</p>
              </div>
              <Button size="sm" variant="secondary" href={whatsappLink(l.phone, `Oi, ${l.name.split(" ")[0]}! Vi sua mensagem no nosso site.`)} external>
                Responder no WhatsApp
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Editor({ salvo, empresa }: { salvo: CompanySite | null; empresa: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const inter = useFeature("landing-dominio");
  const { brand, custom, logoUrl } = useActiveBrand();
  const products = useProducts();
  const save = useSaveSite();
  const publicar = useSetSitePublished();
  const upload = useUploadSiteImage();
  const galeria = useRef<HTMLInputElement>(null);
  const leads = useSiteLeads();
  const novas = (leads.data ?? []).filter((l) => !l.readAt).length;

  const inicial = { slug: salvo?.slug ?? slugify(empresa), model: salvo?.model ?? ("aurora" as SiteModelId), content: salvo?.content ?? { ...EMPTY_SITE_CONTENT, name: empresa } };
  const [slug, setSlug] = useState(inicial.slug);
  const [model, setModel] = useState<SiteModelId>(inicial.model);
  const [c, setC] = useState<SiteContent>(inicial.content);
  const [device, setDevice] = useState<"mobile" | "desktop">("desktop");
  const aba: Aba = (["modelo", "conteudo", "endereco", "seo", "contatos"] as const).find((a) => a === params.get("aba")) ?? "modelo";
  const set = (p: Partial<SiteContent>) => setC((x) => ({ ...x, ...p }));

  const sujo = !salvo || slug !== salvo.slug || model !== salvo.model || JSON.stringify(c) !== JSON.stringify(salvo.content);
  const erros = siteContentProblems(c);
  const erroSlug = slugProblem(slug);
  const origem = typeof window === "undefined" ? "" : window.location.origin;
  const url = `${origem}/site/${salvo?.slug ?? slug}`;
  const ativos = (products.data ?? []).filter((p) => p.active && p.kind !== "supply");
  const destaques = c.featured.map((id) => ativos.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p);

  const salvar = async () => {
    if (erroSlug || Object.keys(erros).length) {
      toast.error("Confira os campos marcados.");
      return false;
    }
    try {
      await save.mutateAsync({ slug, model, content: c });
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para salvar o site.");
      return false;
    }
  };

  const publicarAgora = async () => {
    if (sujo && !(await salvar())) return;
    publicar.mutate(true, {
      onSuccess: () => toast.success(salvo?.published ? "Site atualizado" : "Seu site está no ar!", { description: url }),
      onError: (e) => toast.error(e.message),
    });
  };

  const enviarFotos = async (files: File[]) => {
    const cabem = files.slice(0, SITE_LIMITS.gallery - c.gallery.length);
    const novas: string[] = [];
    for (const f of cabem) {
      if (f.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
        toast(`${f.name} ficou de fora: use JPG, PNG ou WEBP de até 2 MB.`);
        continue;
      }
      try {
        novas.push(await upload.mutateAsync({ body: f, contentType: f.type as "image/jpeg" | "image/png" | "image/webp" }));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não deu para enviar a foto.");
      }
    }
    if (novas.length) setC((x) => ({ ...x, gallery: [...x.gallery, ...novas] }));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Minha empresa</SectionTag>}
        first="Seu site."
        second="Uma página bonita para mandar no WhatsApp e aparecer no Google."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="lavanda">{inter ? "Intermediária" : "Básica"}</Badge>
            <Button variant="secondary" icon={<Save className="h-4 w-4" strokeWidth={1.75} />} loading={save.isPending} disabled={!sujo} onClick={() => void salvar().then((ok) => ok && toast.success("Rascunho salvo"))}>
              Salvar
            </Button>
            <Button variant="primary" loading={publicar.isPending} icon={<Rocket className="h-4 w-4" strokeWidth={1.75} />} onClick={() => void publicarAgora()}>
              {salvo?.published ? "Publicar alterações" : "Publicar site"}
            </Button>
          </div>
        }
      />
      {salvo?.published ? (
        <Callout
          tone="sucesso"
          title="Seu site está no ar"
          action={
            <Button size="sm" variant="ghost" icon={<EyeOff className="h-4 w-4" strokeWidth={1.75} />} onClick={() => publicar.mutate(false, { onSuccess: () => toast("Site fora do ar"), onError: (e) => toast.error(e.message) })}>
              Tirar do ar
            </Button>
          }
        >
          <a href={url} target="_blank" rel="noopener noreferrer" className="t-data underline underline-offset-4">
            {url}
          </a>
          {salvo.publishedAt ? ` · publicado em ${dateTimeBR(salvo.publishedAt)}` : ""}. As mudanças aparecem em até 1 minuto.
        </Callout>
      ) : (
        <Callout tone="info" title="Ainda não publicado">
          Monte o site com a prévia ao lado e toque em Publicar quando estiver pronto.
        </Callout>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Tabs
            id="site-tab"
            value={aba}
            onChange={(v: Aba) => router.replace(v === "modelo" ? "/site" : `/site?aba=${v}`)}
            className="max-w-full overflow-x-auto"
            items={[
              { value: "modelo", label: "Modelo" },
              { value: "conteudo", label: "Conteúdo" },
              { value: "endereco", label: "Endereço" },
              { value: "seo", label: "Google" },
              { value: "contatos", label: novas ? `Contatos (${novas})` : "Contatos" },
            ]}
          />

          {aba === "modelo" && (
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Modelo do site">
              {SITE_MODELS.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={model === m.id} onClick={() => setModel(m.id)} className={cn("overflow-hidden rounded-card border-2 bg-white text-left transition-colors", model === m.id ? "border-ink" : "border-transparent hover:border-[var(--line-light-hover)]")}>
                  <div className="relative h-24 p-3" style={{ background: m.colors[0] }} aria-hidden>
                    <div className="h-2 w-16 rounded-full" style={{ background: m.colors[1] }} />
                    <div className="mt-2 h-2 w-24 rounded-full opacity-40" style={{ background: m.colors[1] }} />
                    <div className="mt-4 h-5 w-14 rounded-full" style={{ background: m.colors[1] }} />
                    {model === m.id && <Check className="absolute right-2 top-2 h-5 w-5 rounded-full bg-brand-solid p-1 text-brand-solid-contrast" strokeWidth={2.5} />}
                  </div>
                  <div className="p-3">
                    <p className="text-[14px] font-medium text-ink">{m.name}</p>
                    <p className="t-caption text-ink-soft">{m.vibe}</p>
                  </div>
                </button>
              ))}
              <p className="t-caption col-span-2 text-ink-soft">{custom ? "As cores de destaque vêm da sua marca (Perfil e marca)." : "Com a marca própria (Deluxe), o site usa as suas cores."}</p>
            </div>
          )}

          {aba === "conteudo" && (
            <Card className="space-y-4 p-5">
              <Field label="Nome do negócio" htmlFor="st-name" error={erros.name}>
                <Input id="st-name" value={c.name} placeholder={empresa} maxLength={SITE_LIMITS.name} onChange={(e) => set({ name: e.target.value })} invalid={!!erros.name} />
              </Field>
              <Field label="Frase principal" htmlFor="st-slogan" error={erros.slogan} hint={`${c.slogan.length}/${SITE_LIMITS.slogan}`}>
                <Input id="st-slogan" maxLength={SITE_LIMITS.slogan} value={c.slogan} onChange={(e) => set({ slogan: e.target.value })} />
              </Field>
              <Field label="Sobre" htmlFor="st-about" error={erros.about} hint={`${c.about.length}/${SITE_LIMITS.about}`}>
                <Textarea id="st-about" rows={3} maxLength={SITE_LIMITS.about} value={c.about} onChange={(e) => set({ about: e.target.value })} />
              </Field>
              <Field label="WhatsApp do botão" htmlFor="st-wa" error={erros.whatsapp} optional>
                <Input id="st-wa" type="tel" className="t-data" value={maskPhone(c.whatsapp)} onChange={(e) => set({ whatsapp: e.target.value.replace(/\D/g, "") })} invalid={!!erros.whatsapp} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Horário" htmlFor="st-h" error={erros.hours} optional>
                  <Input id="st-h" maxLength={SITE_LIMITS.hours} placeholder="Seg a sex, 8h às 18h" value={c.hours} onChange={(e) => set({ hours: e.target.value })} />
                </Field>
                <Field label="Endereço" htmlFor="st-a" error={erros.address} optional>
                  <Input id="st-a" maxLength={SITE_LIMITS.address} value={c.address} onChange={(e) => set({ address: e.target.value })} />
                </Field>
              </div>
              <fieldset>
                <legend className="mb-2 text-[14px] font-medium text-ink">Produtos em destaque</legend>
                {ativos.length === 0 ? (
                  <p className="text-[14px] text-ink-soft">Cadastre produtos para escolher os destaques.</p>
                ) : (
                  <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                    {ativos.slice(0, 60).map((p) => {
                      const on = c.featured.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => set({ featured: on ? c.featured.filter((x) => x !== p.id) : [...c.featured, p.id].slice(0, SITE_LIMITS.featured) })}
                          className={cn("min-h-9 rounded-full border px-3 py-1 text-[13px]", on ? "border-brand-solid bg-brand-solid text-brand-solid-contrast" : "border-[var(--line-light)] bg-white text-ink")}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                <p className="t-caption mt-1 text-ink-soft">Até {SITE_LIMITS.featured}. Nome, foto e preço vêm do cadastro.</p>
              </fieldset>
              <Trava liberado={inter} titulo="Galeria, mapa e formulário de contato">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14px] font-medium text-ink">
                      Galeria <span className="t-data text-ink-soft">({c.gallery.length}/{SITE_LIMITS.gallery})</span>
                    </p>
                    <Button size="sm" variant="secondary" loading={upload.isPending} icon={<ImagePlus className="h-4 w-4" strokeWidth={1.75} />} disabled={c.gallery.length >= SITE_LIMITS.gallery} onClick={() => galeria.current?.click()}>
                      Adicionar fotos
                    </Button>
                    <input
                      ref={galeria}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="sr-only"
                      aria-label="Fotos da galeria"
                      onChange={(e) => {
                        const files = [...(e.target.files ?? [])];
                        e.target.value = "";
                        void enviarFotos(files);
                      }}
                    />
                  </div>
                  {c.gallery.length > 0 && (
                    <ul className="grid grid-cols-4 gap-2">
                      {c.gallery.map((g, i) => (
                        <li key={g} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={g} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded-[8px] object-cover" />
                          <button type="button" aria-label={`Tirar a foto ${i + 1}`} onClick={() => set({ gallery: c.gallery.filter((x) => x !== g) })} className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-ink/80 text-white">
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Switch id="st-map" checked={c.showMap} onChange={(on) => set({ showMap: on })} label="Botão do mapa" description="Abre o endereço no mapa do celular." />
                  <Switch id="st-form" checked={c.contactForm} onChange={(on) => set({ contactForm: on })} label="Formulário de contato" description="As mensagens chegam no sino e na aba Contatos." />
                </div>
              </Trava>
              <div className="flex items-center gap-3 rounded-ctl border border-dashed border-[var(--line-light-hover)] p-4">
                <Lock className="h-4 w-4 shrink-0 text-ink-soft" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0 text-[14px] text-ink">
                  Vitrine com pedido pelo WhatsApp <Badge tone="neutral">Em breve</Badge>
                </span>
              </div>
            </Card>
          )}

          {aba === "endereco" && (
            <Card className="space-y-4 p-5">
              <Field label="Endereço do site" htmlFor="st-slug" error={erroSlug ?? undefined} hint={`${origem}/site/${slug || "…"}`}>
                <Input id="st-slug" className="t-data" value={slug} maxLength={40} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} invalid={!!erroSlug} />
              </Field>
              {salvo?.published && <CopyField id="st-url" label="Link para mandar" value={url} />}
              {salvo?.published && salvo.slug !== slug && <Callout tone="aviso" title="O link vai mudar">Quem tem o endereço antigo deixa de achar o site quando você publicar.</Callout>}
              <div className="flex items-center gap-3 rounded-ctl border border-dashed border-[var(--line-light-hover)] p-4">
                <Lock className="h-4 w-4 shrink-0 text-ink-soft" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0 text-[14px] text-ink">
                  Domínio próprio (www.seunegocio.com.br) <Badge tone="neutral">Em breve</Badge>
                </span>
              </div>
            </Card>
          )}

          {aba === "seo" && (
            <Card className="space-y-4 p-5">
              <Trava liberado={inter} titulo="Como o site aparece no Google e no WhatsApp">
                <div className="space-y-4">
                  <Field label="Título" htmlFor="seo-t" error={erros.seoTitle} hint={`${(c.seo.title || c.name).length}/${SITE_LIMITS.seoTitle}`}>
                    <Input id="seo-t" maxLength={SITE_LIMITS.seoTitle} placeholder={c.name || empresa} value={c.seo.title} onChange={(e) => set({ seo: { ...c.seo, title: e.target.value } })} />
                  </Field>
                  <Field label="Descrição" htmlFor="seo-d" error={erros.seoDescription} hint={`${c.seo.description.length}/${SITE_LIMITS.seoDescription}`}>
                    <Textarea id="seo-d" rows={2} maxLength={SITE_LIMITS.seoDescription} value={c.seo.description} onChange={(e) => set({ seo: { ...c.seo, description: e.target.value } })} />
                  </Field>
                  <div className="rounded-ctl border border-[var(--line-light)] bg-white p-3" aria-label="Prévia no Google">
                    <p className="t-data truncate text-[12px] text-[#1a7f37]">{url}</p>
                    <p className="truncate text-[16px] text-[#1a0dab]">{c.seo.title || c.name || empresa}</p>
                    <p className="line-clamp-2 text-[13px] text-ink-soft">{c.seo.description || c.slogan || c.about}</p>
                  </div>
                </div>
              </Trava>
            </Card>
          )}

          {aba === "contatos" && <Contatos />}
        </div>

        <div className="space-y-3 xl:sticky xl:top-4 xl:self-start">
          <div className="flex items-center justify-between">
            <p className="t-h6 text-ink">Prévia ao vivo</p>
            <div className="flex gap-1" role="radiogroup" aria-label="Tamanho da prévia">
              <Button size="sm" variant={device === "mobile" ? "dark" : "ghost"} role="radio" aria-checked={device === "mobile"} icon={<Smartphone className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setDevice("mobile")}>
                Celular
              </Button>
              <Button size="sm" variant={device === "desktop" ? "dark" : "ghost"} role="radio" aria-checked={device === "desktop"} icon={<Monitor className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setDevice("desktop")}>
                Computador
              </Button>
            </div>
          </div>
          <SiteView
            device={device}
            content={inter ? c : { ...c, gallery: [], showMap: false, contactForm: false }}
            modelId={model}
            brand={{ primary: custom ? brand.primary : null, secondary: custom ? brand.secondary : null, font: custom ? brand.font : "evo" }}
            logoUrl={logoUrl}
            name={c.name || empresa}
            products={destaques.map((p) => ({ id: p.id, name: p.name, priceCents: p.priceCents, photoUrl: p.photoUrl }))}
            urlLabel={`${origem.replace(/^https?:\/\//, "")}/site/${slug}`}
          />
        </div>
      </div>
    </div>
  );
}

function SiteInner() {
  const allowed = useFeature("landing-basica");
  const { isOwner } = usePermissions();
  const { active } = useCompany();
  const site = useSite();
  if (!allowed)
    return (
      <div className="space-y-5">
        <PageHeader tag={<SectionTag>Minha empresa</SectionTag>} first="Seu site." second="Uma página bonita para mandar no WhatsApp e aparecer no Google." />
        <Callout tone="info" title="Faz parte dos planos Completo e Deluxe" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
          Monte a página do seu negócio com botão de WhatsApp, seus produtos e o seu endereço, sem precisar de programador.
        </Callout>
      </div>
    );
  if (!isOwner)
    return (
      <div className="space-y-5">
        <PageHeader tag={<SectionTag>Minha empresa</SectionTag>} first="Seu site." second="Mensagens que chegaram pelo site." />
        <Contatos />
      </div>
    );
  if (site.isLoading) return <PageSkeleton />;
  if (site.isError) return <LoadError message="Não deu para carregar o site." onRetry={() => void site.refetch()} />;
  return <Editor salvo={site.data ?? null} empresa={active?.name ?? ""} />;
}

export default function SitePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SiteInner />
    </Suspense>
  );
}
