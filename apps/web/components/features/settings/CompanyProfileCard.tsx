"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { SEGMENTS, companyProfileSchema, maskDocument, mascararTelefone, type CompanyProfileValues } from "@evo/core";
import { useCompany, useCompanyProfile, useSaveCompanyProfile, useUploadCompanyLogo } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Card, CardHeader, Skeleton } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";

const vazio: CompanyProfileValues = { name: "", document: "", segment: "", phone: "", email: "" };

/** Dados cadastrais da empresa: nome, CPF/CNPJ, segmento, logo e contato. Só o dono altera. */
export function CompanyProfileCard({ onSaved, submitLabel = "Salvar dados" }: { onSaved?: () => void; submitLabel?: string }) {
  const { active } = useCompany();
  const isOwner = active?.role === "owner";
  const { data: profile, isLoading } = useCompanyProfile();
  const save = useSaveCompanyProfile();
  const upload = useUploadCompanyLogo();
  const fileRef = useRef<HTMLInputElement>(null);
  // undefined = sem mudança: mostra o logo salvo.
  const [logoNovo, setLogo] = useState<string | null | undefined>(undefined);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CompanyProfileValues>({ resolver: zodResolver(companyProfileSchema), defaultValues: vazio });

  useEffect(() => {
    if (!profile) return;
    reset({
      name: profile.name,
      document: maskDocument(profile.document ?? ""),
      segment: (profile.segment ?? "") as CompanyProfileValues["segment"],
      phone: mascararTelefone(profile.phone ?? ""),
      email: profile.email ?? "",
    });
  }, [profile, reset]);

  const logo = logoNovo === undefined ? (profile?.logoUrl ?? null) : logoNovo;

  const onLogo = async (f: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 2 * 1024 * 1024) {
      toast.error("Use um logo JPG, PNG ou WEBP de até 2 MB.");
      return;
    }
    try {
      setLogo(await upload.mutateAsync({ body: f, contentType: f.type as "image/jpeg" }));
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const onSubmit = async (v: CompanyProfileValues) => {
    try {
      await save.mutateAsync({ name: v.name, document: v.document, segment: v.segment || null, phone: v.phone, email: v.email, logoUrl: logo });
      toast.success("Dados da empresa salvos");
      onSaved?.();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const logoMudou = logoNovo !== undefined && logoNovo !== (profile?.logoUrl ?? null);

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<Building2 className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Dados da empresa" subtitle={isOwner ? "Aparecem nos recibos e para a sua equipe." : "Só o dono da empresa altera estes dados."} />
      {isLoading || !profile ? (
        <Skeleton className="mt-5 h-40 w-full" />
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
          <fieldset disabled={!isOwner} className="contents">
            <Field label="Nome da empresa" htmlFor="emp-nome" error={errors.name?.message} className="sm:col-span-2">
              <Input id="emp-nome" autoComplete="organization" invalid={!!errors.name} {...register("name")} />
            </Field>
            <Field label="CPF ou CNPJ" htmlFor="emp-doc" error={errors.document?.message} optional>
              <Input id="emp-doc" inputMode="numeric" invalid={!!errors.document} {...register("document", { onChange: (e) => setValue("document", maskDocument(e.target.value)) })} />
            </Field>
            <Field label="Tipo de negócio" htmlFor="emp-seg" error={errors.segment?.message} optional>
              <Select id="emp-seg" {...register("segment")}>
                <option value="">Não informado</option>
                {SEGMENTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Telefone ou WhatsApp" htmlFor="emp-tel" error={errors.phone?.message} optional>
              <Input id="emp-tel" inputMode="tel" autoComplete="tel" invalid={!!errors.phone} {...register("phone", { onChange: (e) => setValue("phone", mascararTelefone(e.target.value)) })} />
            </Field>
            <Field label="E-mail" htmlFor="emp-email" error={errors.email?.message} optional>
              <Input id="emp-email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
            </Field>
            <Field label="Logo" htmlFor="emp-logo" optional className="sm:col-span-2">
              <div className="flex items-center gap-3">
                {logo && (
                  <span className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logo} alt="Logo da empresa" className="h-14 w-14 rounded-ctl border border-[var(--line-light)] object-contain" />
                    {isOwner && (
                      <button type="button" onClick={() => setLogo(null)} aria-label="Tirar o logo" className="absolute -right-2 -top-2 rounded-full bg-white p-0.5 shadow">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                )}
                <input ref={fileRef} id="emp-logo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void onLogo(e.target.files?.[0])} />
                {isOwner && (
                  <Button variant="secondary" size="sm" loading={upload.isPending} icon={<ImagePlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => fileRef.current?.click()}>
                    {logo ? "Trocar logo" : "Enviar logo"}
                  </Button>
                )}
              </div>
            </Field>
          </fieldset>
          {isOwner && (
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" loading={isSubmitting} disabled={!onSaved && !isDirty && !logoMudou}>
                {submitLabel}
              </Button>
            </div>
          )}
        </form>
      )}
    </Card>
  );
}
