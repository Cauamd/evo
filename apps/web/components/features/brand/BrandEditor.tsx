"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, RotateCcw, Trash2 } from "lucide-react";
import { BRAND_FONT, BRAND_PALETTES, EVO_BRAND, accessibleBrand, contrast, cpfCnpjValido, isHex, type Brand, type BrandFont } from "@evo/core";
import { useCompanyBrand, useResetBrand, useSaveBrand, useUploadCompanyLogo } from "@evo/data";
import { maskDocument, maskPhone, onlyDigits, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { LoadError } from "@/components/ui/LoadError";
import { Card, CardHeader, ConfirmDialog, PageSkeleton } from "@/components/ui/primitives";
import { BrandLogo, BrandPreview } from "./BrandPreview";
import { LogoUpload } from "./LogoCropper";

function Segmented<T extends string>({ label, value, onChange, items }: { label: string; value: T; onChange: (v: T) => void; items: { value: T; label: string }[] }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[14px] font-medium text-ink">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {items.map((it) => (
          <button
            key={it.value}
            type="button"
            role="radio"
            aria-checked={value === it.value}
            onClick={() => onChange(it.value)}
            className={cn(
              "h-11 rounded-ctl border px-3 text-[14px] transition-colors",
              value === it.value ? "border-brand-solid bg-brand-solid text-brand-solid-contrast" : "border-[var(--line-light)] bg-white text-ink hover:border-[var(--line-light-hover)]",
            )}
          >
            {it.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ColorField({ id, label, value, onChange, error }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string | undefined }) {
  return (
    <Field label={label} htmlFor={id} error={error}>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label}: seletor`} value={isHex(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-11 w-14 cursor-pointer rounded-ctl border border-[var(--line-light)] bg-white p-1" />
        <Input id={id} value={value} onChange={(e) => onChange(e.target.value.trim())} className="t-data" maxLength={7} invalid={!!error} />
      </div>
    </Field>
  );
}

type Erros = Partial<Record<"primary" | "secondary" | "businessName" | "doc" | "phone" | "address" | "receiptFooter" | "thanks", string>>;

function validar(b: Brand): Erros {
  const e: Erros = {};
  if (!isHex(b.primary)) e.primary = "Use o formato #RRGGBB";
  if (!isHex(b.secondary)) e.secondary = "Use o formato #RRGGBB";
  if (b.businessName.trim().length > 40) e.businessName = "Até 40 caracteres";
  const doc = onlyDigits(b.business.doc);
  if (doc && !((doc.length === 11 || doc.length === 14) && cpfCnpjValido(doc))) e.doc = "CPF ou CNPJ inválido";
  if (b.business.phone && onlyDigits(b.business.phone).length < 10) e.phone = "Telefone com DDD";
  if (b.business.address.length > 120) e.address = "Até 120 caracteres";
  if (b.business.receiptFooter.length > 120) e.receiptFooter = "Até 120 caracteres";
  if (b.business.thanks.length > 160) e.thanks = "Até 160 caracteres";
  return e;
}

/** Logo novo ainda não enviado (undefined = sem mudança; null = tirar o logo). */
type LogoNovo = { blob: Blob; preview: string } | null | undefined;

export function BrandEditor() {
  const salvo = useCompanyBrand();
  if (salvo.isLoading) return <PageSkeleton />;
  if (salvo.isError || !salvo.data) return <LoadError message="Não deu para carregar a marca." onRetry={() => void salvo.refetch()} />;
  return <Editor inicial={salvo.data.brand} logoSalvo={salvo.data.logoUrl} empresa={salvo.data.companyName} />;
}

function Editor({ inicial, logoSalvo, empresa }: { inicial: Brand; logoSalvo: string | null; empresa: string }) {
  const [draft, setDraft] = useState<Brand>(inicial);
  const [logo, setLogo] = useState<LogoNovo>(undefined);
  const [erros, setErros] = useState<Erros>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const upload = useUploadCompanyLogo();
  const save = useSaveBrand();
  const reset = useResetBrand();

  const logoUrl = logo === undefined ? logoSalvo : logo?.preview ?? null;
  const nome = draft.businessName.trim() || empresa;
  const sujo = logo !== undefined || JSON.stringify(draft) !== JSON.stringify(inicial);
  const c = accessibleBrand(isHex(draft.primary) ? draft.primary : EVO_BRAND.primary);
  const bruto = isHex(draft.primary) ? contrast(draft.primary, c.contrastText) : 0;

  const set = <K extends keyof Brand>(k: K, v: Brand[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setBiz = <K extends keyof Brand["business"]>(k: K, v: string) => setDraft((d) => ({ ...d, business: { ...d.business, [k]: v } }));

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const er = validar(draft);
    setErros(er);
    if (Object.keys(er).length) {
      toast.error("Confira os campos marcados.");
      return;
    }
    try {
      let novaUrl: string | null | undefined = undefined;
      if (logo === null) novaUrl = null;
      else if (logo) novaUrl = await upload.mutateAsync({ body: logo.blob, contentType: "image/png" });
      await save.mutateAsync({ brand: draft, ...(novaUrl !== undefined ? { logoUrl: novaUrl } : {}) });
      setLogo(undefined);
      toast.success("Marca salva", { description: "Sistema, recibos e orçamentos já estão com a sua cara." });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não deu para salvar a marca.");
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
      <form onSubmit={(e) => void salvar(e)} className="space-y-5" noValidate>
        <Card className="p-5 sm:p-6">
          <CardHeader title="Logo e nome" subtitle="Aparecem no menu, nos recibos e nos orçamentos." />
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <div className="flex gap-3" aria-label="Prévia do logo em fundo claro e escuro">
              <span className="flex h-20 w-20 items-center justify-center rounded-[16px] border border-[var(--line-light)] bg-white">
                <BrandLogo brand={draft} logoUrl={logoUrl} name={nome} size={52} />
              </span>
              <span className="flex h-20 w-20 items-center justify-center rounded-[16px] bg-base">
                <BrandLogo brand={draft} logoUrl={logoUrl} name={nome} size={52} dark />
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <LogoUpload onChange={(blob, preview) => setLogo({ blob, preview })} />
              {logoUrl && (
                <Button type="button" variant="ghost" icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setLogo(null)}>
                  Tirar logo
                </Button>
              )}
            </div>
          </div>
          <Field label="Nome do negócio" htmlFor="br-name" error={erros.businessName} className="mt-5" hint={`Em branco, usa “${empresa}”`}>
            <Input id="br-name" placeholder={empresa} value={draft.businessName} maxLength={40} onChange={(e) => set("businessName", e.target.value)} invalid={!!erros.businessName} />
          </Field>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader title="Cores" subtitle="Escolha uma paleta pronta ou as suas cores. O botão laranja de ação continua o do Evo." />
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Paletas prontas">
            {BRAND_PALETTES.map((p) => {
              const on = draft.primary === p.primary && draft.secondary === p.secondary;
              return (
                <button
                  key={p.name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDraft((d) => ({ ...d, primary: p.primary, secondary: p.secondary }))}
                  className={cn("flex min-h-11 items-center gap-2 rounded-full border bg-white py-1 pl-1 pr-3 text-[13px]", on ? "border-ink" : "border-[var(--line-light)]")}
                >
                  <span className="flex">
                    <span className="h-6 w-6 rounded-full" style={{ background: p.primary }} />
                    <span className="-ml-2 h-6 w-6 rounded-full ring-2 ring-white" style={{ background: p.secondary }} />
                  </span>
                  {p.name}
                  {on && <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />}
                </button>
              );
            })}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <ColorField id="br-primary" label="Cor principal" value={draft.primary} onChange={(v) => set("primary", v.toLowerCase())} error={erros.primary} />
            <ColorField id="br-secondary" label="Cor secundária" value={draft.secondary} onChange={(v) => set("secondary", v.toLowerCase())} error={erros.secondary} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-[14px]" aria-live="polite">
            <span className="rounded-ctl px-3 py-1.5 font-medium" style={{ background: c.brand, color: c.contrastText }}>
              Texto no botão
            </span>
            {c.adjusted ? (
              <span className="flex items-start gap-2 text-aviso-ink">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                Essa cor fica difícil de ler (contraste {bruto.toFixed(1).replace(".", ",")}:1). O Evo ajusta o tom para {c.ratio.toFixed(1).replace(".", ",")}:1, o mínimo para todo mundo ler bem.
              </span>
            ) : (
              <span className="text-sucesso-ink">Contraste {c.ratio.toFixed(1).replace(".", ",")}:1. Leitura confortável.</span>
            )}
          </div>
        </Card>

        <Card className="space-y-5 p-5 sm:p-6">
          <CardHeader title="Jeito do sistema" subtitle="Vale para você e para a sua equipe." />
          <Segmented label="Tema" value={draft.theme} onChange={(v) => set("theme", v)} items={[{ value: "evo", label: "Evo" }, { value: "claro", label: "Claro" }, { value: "escuro", label: "Escuro" }]} />
          <Segmented label="Fonte" value={draft.font} onChange={(v) => set("font", v)} items={(Object.keys(BRAND_FONT) as BrandFont[]).map((f) => ({ value: f, label: BRAND_FONT[f].label }))} />
          <Segmented label="Cantos" value={draft.corners} onChange={(v) => set("corners", v)} items={[{ value: "arredondado", label: "Arredondados" }, { value: "reto", label: "Retos" }]} />
          <Segmented label="Densidade" value={draft.density} onChange={(v) => set("density", v)} items={[{ value: "confortavel", label: "Confortável" }, { value: "compacta", label: "Compacta" }]} />
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader title="Dados do negócio" subtitle="Saem nos recibos e orçamentos que você manda." />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="CPF ou CNPJ" htmlFor="br-doc" error={erros.doc} optional>
              <Input id="br-doc" className="t-data" inputMode="numeric" value={draft.business.doc} invalid={!!erros.doc} onChange={(e) => setBiz("doc", maskDocument(e.target.value))} />
            </Field>
            <Field label="Telefone" htmlFor="br-phone" error={erros.phone} optional>
              <Input id="br-phone" type="tel" className="t-data" value={draft.business.phone} invalid={!!erros.phone} onChange={(e) => setBiz("phone", maskPhone(e.target.value))} />
            </Field>
            <Field label="Endereço" htmlFor="br-addr" className="sm:col-span-2" error={erros.address} optional>
              <Input id="br-addr" value={draft.business.address} maxLength={120} onChange={(e) => setBiz("address", e.target.value)} />
            </Field>
            <Field label="Rodapé do recibo" htmlFor="br-foot" error={erros.receiptFooter}>
              <Input id="br-foot" value={draft.business.receiptFooter} maxLength={120} onChange={(e) => setBiz("receiptFooter", e.target.value)} />
            </Field>
            <Field label="Mensagem de agradecimento" htmlFor="br-thanks" error={erros.thanks}>
              <Textarea id="br-thanks" rows={2} value={draft.business.thanks} maxLength={160} onChange={(e) => setBiz("thanks", e.target.value)} />
            </Field>
          </div>
        </Card>

        <div className="sticky bottom-3 z-10 flex flex-wrap justify-end gap-2 rounded-card border border-[var(--line-light)] bg-white/95 p-3 shadow-[var(--shadow-soft-md)] backdrop-blur">
          <Button type="button" variant="ghost" icon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setConfirmReset(true)}>
            Voltar ao padrão Evo
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending || upload.isPending} disabled={!sujo}>
            {sujo ? "Salvar" : "Tudo salvo"}
          </Button>
        </div>
      </form>

      <aside className="xl:sticky xl:top-4 xl:self-start" aria-label="Prévia ao vivo">
        <p className="t-h6 mb-3 text-ink">Prévia ao vivo</p>
        <BrandPreview brand={draft} logoUrl={logoUrl} name={nome} />
      </aside>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() =>
          reset.mutate(undefined, {
            onSuccess: () => {
              setDraft(EVO_BRAND);
              setConfirmReset(false);
              toast("Voltou para o padrão Evo");
            },
            onError: (e) => toast.error(e.message),
          })
        }
        title="Voltar para o padrão Evo?"
        description="Cores, fonte e dados do recibo voltam para o padrão. O logo continua."
        confirmLabel="Voltar ao padrão"
      />
    </div>
  );
}
