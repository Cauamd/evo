"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Eye, EyeOff, Check } from "lucide-react";
import { toast } from "sonner";
import { ShellLink, fieldItem, fieldStagger, useAuthShell } from "@/components/features/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input } from "@/components/ui/Field";
import { AuthError, useAuth } from "@/lib/store/auth";
import { useUI } from "@/lib/store/ui";
import { db } from "@/lib/store/db";
import { passwordStrength, signupSchema, type SignupValues } from "@/lib/validators";
import { maskPhone, cn } from "@/lib/format";

const STRENGTH_COLORS = ["#FF6B7A", "#FF6B7A", "#F5C451", "#8FA8FF", "#5FD3A0"];

export default function SignupPage() {
  const { finish } = useAuthShell();
  const [done, setDone] = useState(false);
  const signup = useAuth((s) => s.signup);
  const setUI = useUI((s) => s.set);
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", business: "", email: "", phone: "", password: "", terms: false },
  });
  const pw = watch("password");
  const strength = passwordStrength(pw ?? "");

  const onSubmit = async (v: SignupValues) => {
    setFormError("");
    try {
      const session = await signup({ name: v.name.trim(), business: v.business.trim(), email: v.email, phone: v.phone, password: v.password });
      if (!session) {
        // Conta criada, mas o e-mail precisa ser confirmado antes do primeiro acesso.
        setConfirmEmail(v.email.trim().toLowerCase());
        return;
      }
      // conta nova: começa com dados de exemplo, teste grátis, tour e checklist zerados
      db.resetToSample();
      setUI({
        plan: "teste",
        trialStartedAt: new Date().toISOString(),
        onboarding: { produto: false, cliente: false, venda: false, fornecedor: false },
        checklistCollapsed: false,
        checklistHidden: false,
        tourDone: false,
        tourOpen: true,
        dismissedTips: [],
        dismissedAlerts: [],
      });
      toast.success("Conta criada. Bora organizar o negócio.");
      setDone(true);
      finish("/");
    } catch (e) {
      setFormError(e instanceof AuthError ? e.message : "Não deu para criar a conta agora. Tente de novo em instantes.");
    }
  };

  return (
    <>
      <motion.form variants={fieldStagger} initial="hidden" animate="show" onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <motion.div variants={fieldItem} className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
          <Field label="Seu nome" htmlFor="name" error={errors.name?.message}>
            <Input id="name" autoComplete="name" placeholder="Maria Souza" invalid={!!errors.name} {...register("name")} />
          </Field>
          <Field label="Nome do negócio" htmlFor="business" error={errors.business?.message}>
            <Input id="business" autoComplete="organization" placeholder="Doces da Maria" invalid={!!errors.business} {...register("business")} />
          </Field>
        </motion.div>
        <motion.div variants={fieldItem}>
          <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" placeholder="voce@email.com" invalid={!!errors.email} {...register("email")} />
          </Field>
        </motion.div>
        <motion.div variants={fieldItem}>
          <Field label="WhatsApp" htmlFor="phone" error={errors.phone?.message}>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="(14) 99112-1573" invalid={!!errors.phone} value={field.value} onBlur={field.onBlur} onChange={(e) => field.onChange(maskPhone(e.target.value))} />
              )}
            />
          </Field>
        </motion.div>
        <motion.div variants={fieldItem}>
          <Field label="Senha" htmlFor="password" error={errors.password?.message}>
            <Input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Pelo menos 8 caracteres"
              invalid={!!errors.password}
              trailing={
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show} className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-lav-suave hover:bg-surface-1 hover:text-lav-clara">
                  {show ? <EyeOff className="h-4 w-4" strokeWidth={1.75} /> : <Eye className="h-4 w-4" strokeWidth={1.75} />}
                </button>
              }
              {...register("password")}
            />
          </Field>
          {pw && (
            <div className="mt-2.5" aria-live="polite">
              <div className="flex gap-1.5" aria-hidden>
                {[0, 1, 2, 3].map((k) => (
                  <span key={k} className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <motion.span
                      className="block h-full rounded-full"
                      initial={false}
                      animate={{ width: k < strength.level ? "100%" : "0%", backgroundColor: STRENGTH_COLORS[strength.level] }}
                      transition={{ duration: 0.25 }}
                    />
                  </span>
                ))}
              </div>
              <p className="t-caption mt-1.5 text-lav-suave">
                Força da senha: <span className="text-lav-clara">{strength.label}</span>
                {strength.level < 3 && " · misture letras maiúsculas, números e símbolos"}
              </p>
            </div>
          )}
        </motion.div>
        <motion.div variants={fieldItem}>
          <Controller
            control={control}
            name="terms"
            render={({ field }) => (
              <Checkbox
                checked={field.value}
                onChange={field.onChange}
                invalid={!!errors.terms}
                label={
                  <>
                    Li e aceito os <Link href="/termos" target="_blank" onClick={(e) => e.stopPropagation()} className="text-lav-deco underline underline-offset-4">termos de uso</Link> e a <Link href="/privacidade" target="_blank" onClick={(e) => e.stopPropagation()} className="text-lav-deco underline underline-offset-4">política de privacidade</Link>.
                  </>
                }
              />
            )}
          />
          {errors.terms && <p role="alert" className={cn("t-caption mt-1.5 text-erro")}>{errors.terms.message}</p>}
        </motion.div>

        {confirmEmail && (
          <motion.p role="status" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-ctl border border-sucesso/40 bg-sucesso/10 px-3.5 py-2.5 text-[14px] leading-5 text-lav-clara">
            Conta criada. Enviamos um link para {confirmEmail}. Abra a mensagem, confirme o e-mail e depois entre.
          </motion.p>
        )}
        {formError && (
          <p role="alert" className="animate-shake rounded-ctl border border-erro/40 bg-erro/10 px-3.5 py-2.5 text-[14px] leading-5 text-lav-clara">
            {formError}
          </p>
        )}

        <motion.div variants={fieldItem}>
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting && !done} icon={done ? <Check className="h-5 w-5" strokeWidth={2.25} /> : undefined}>
            {done ? "Conta criada" : isSubmitting ? "Criando sua conta…" : "Criar minha conta"}
          </Button>
        </motion.div>
      </motion.form>
      <p className="mt-6 border-t border-[rgba(234,237,254,0.12)] pt-5 text-center text-[14px] text-lav-suave">
        <ShellLink href="/login" className="font-medium text-lav-deco underline-offset-4 hover:underline">
          Já tenho conta
        </ShellLink>
      </p>
    </>
  );
}
