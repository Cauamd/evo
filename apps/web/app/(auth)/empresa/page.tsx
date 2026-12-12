"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Building2, Check } from "lucide-react";
import { toast } from "sonner";
import { AuthError, useCompany, usePendingInvites } from "@evo/data";
import { newCompanySchema, SEGMENTS, type NewCompanyValues } from "@evo/core";
import { fieldItem, fieldStagger, useAuthShell } from "@/components/features/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { useAuth } from "@/lib/store/auth";
import { maskDocument } from "@/lib/format";

/** Primeiro acesso: aceitar um convite ou criar a própria empresa. Também serve para criar outra empresa. */
export default function CompanyPage() {
  const { finish } = useAuthShell();
  const { createCompany, acceptInvite, companies } = useCompany();
  const invites = usePendingInvites();
  const session = useAuth((s) => s.session);
  const [done, setDone] = useState(false);
  const [accepting, setAccepting] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<NewCompanyValues>({
    resolver: zodResolver(newCompanySchema),
    defaultValues: { name: session?.business ?? "", document: "", segment: "" },
  });
  const segment = useWatch({ control, name: "segment" });

  const onSubmit = async (v: NewCompanyValues) => {
    setFormError("");
    try {
      await createCompany({ name: v.name.trim(), document: v.document, segment: v.segment || undefined });
      toast.success("Empresa criada.");
      setDone(true);
      finish("/");
    } catch (e) {
      setFormError(e instanceof AuthError ? e.message : "Não deu para criar a empresa agora. Tente de novo em instantes.");
    }
  };

  const accept = async (id: string) => {
    setAccepting(id);
    setFormError("");
    try {
      await acceptInvite(id);
      toast.success("Convite aceito.");
      finish("/");
    } catch (e) {
      setFormError(e instanceof AuthError ? e.message : "Não deu para aceitar agora. Tente de novo em instantes.");
      setAccepting(null);
    }
  };

  const pending = invites.data ?? [];

  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <motion.section variants={fieldStagger} initial="hidden" animate="show" aria-label="Convites para você" className="space-y-3">
          <p className="text-[14px] text-lav-suave">Você foi convidado:</p>
          {pending.map((i) => (
            <motion.div key={i.id} variants={fieldItem} className="flex items-center gap-3 rounded-ctl border border-info/25 bg-info/[0.07] px-3.5 py-3">
              <Building2 className="h-5 w-5 shrink-0 text-info" strokeWidth={1.75} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[15px] text-lav-clara">{i.companyName}</span>
              <Button size="sm" variant="primary" loading={accepting === i.id} onClick={() => accept(i.id)}>
                Entrar
              </Button>
            </motion.div>
          ))}
          <p className="text-[13px] text-lav-suave/70">Ou crie uma empresa sua:</p>
        </motion.section>
      )}

      <motion.form variants={fieldStagger} initial="hidden" animate="show" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <motion.div variants={fieldItem}>
          <Field label="Nome da empresa" htmlFor="company-name" error={errors.name?.message}>
            <Input id="company-name" autoComplete="organization" placeholder="Loja da Maria" invalid={!!errors.name} {...register("name")} />
          </Field>
        </motion.div>
        <motion.div variants={fieldItem} className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
          <Field label="CPF ou CNPJ (opcional)" htmlFor="company-doc" error={errors.document?.message}>
            <Input
              id="company-doc"
              inputMode="numeric"
              placeholder="Só números"
              invalid={!!errors.document}
              {...register("document", { onChange: (e) => setValue("document", maskDocument(e.target.value)) })}
            />
          </Field>
          <Field label="Tipo de negócio" htmlFor="company-segment" error={errors.segment?.message}>
            <Select id="company-segment" invalid={!!errors.segment} value={segment} {...register("segment")}>
              <option value="">Escolher depois</option>
              {SEGMENTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </motion.div>

        {formError && (
          <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="animate-shake rounded-ctl border border-erro/40 bg-erro/10 px-3.5 py-2.5 text-[14px] leading-5 text-lav-clara">
            {formError}
          </motion.p>
        )}

        <motion.div variants={fieldItem}>
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting && !done} icon={done ? <Check className="h-5 w-5" strokeWidth={2.25} /> : undefined}>
            {done ? "Pronto" : isSubmitting ? "Criando…" : "Criar empresa"}
          </Button>
        </motion.div>
        {companies.length > 0 && (
          <motion.p variants={fieldItem} className="text-center text-[14px] text-lav-suave">
            <Link href="/" className="text-lav-deco underline-offset-4 hover:underline">
              Voltar ao painel
            </Link>
          </motion.p>
        )}
      </motion.form>
    </div>
  );
}
