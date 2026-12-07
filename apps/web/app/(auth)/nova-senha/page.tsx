"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Check, Eye, EyeOff, Lock } from "lucide-react";
import { toast } from "sonner";
import { newPasswordSchema, type NewPasswordValues } from "@evo/core";
import { ShellLink, fieldItem, fieldStagger, useAuthShell } from "@/components/features/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { AuthError, useAuth } from "@/lib/store/auth";

/** Destino do link "Esqueci a senha": o Supabase entra com uma sessão de recuperação e pedimos a senha nova. */
export default function NewPasswordPage() {
  const { finish } = useAuthShell();
  const ready = useAuth((s) => s.ready);
  const session = useAuth((s) => s.session);
  const updatePassword = useAuth((s) => s.updatePassword);
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordValues>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "", confirm: "" } });

  const onSubmit = async (v: NewPasswordValues) => {
    setFormError("");
    try {
      await updatePassword(v.password);
      toast.success("Senha nova salva.");
      setDone(true);
      finish("/dashboard");
    } catch (e) {
      setFormError(e instanceof AuthError ? e.message : "Não deu para salvar agora. Tente de novo em instantes.");
    }
  };

  if (ready && !session) {
    return (
      <div className="space-y-4" role="alert">
        <p className="text-[15px] leading-6 text-lav-clara">
          Esse link venceu ou já foi usado. Peça um novo em “Esqueci a senha” na tela de entrada.
        </p>
        <ShellLink href="/login" className="inline-block font-medium text-lav-deco underline-offset-4 hover:underline">
          Voltar para o login
        </ShellLink>
      </div>
    );
  }

  return (
    <motion.form variants={fieldStagger} initial="hidden" animate="show" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <motion.div variants={fieldItem}>
        <Field label="Senha nova" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Pelo menos 8 caracteres"
            leading={<Lock className="h-4 w-4" strokeWidth={1.75} />}
            invalid={!!errors.password}
            trailing={
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show} className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-lav-suave hover:bg-surface-1 hover:text-lav-clara">
                {show ? <EyeOff className="h-4 w-4" strokeWidth={1.75} /> : <Eye className="h-4 w-4" strokeWidth={1.75} />}
              </button>
            }
            {...register("password")}
          />
        </Field>
      </motion.div>
      <motion.div variants={fieldItem}>
        <Field label="Repita a senha" htmlFor="confirm" error={errors.confirm?.message}>
          <Input id="confirm" type={show ? "text" : "password"} autoComplete="new-password" placeholder="Digite de novo" leading={<Lock className="h-4 w-4" strokeWidth={1.75} />} invalid={!!errors.confirm} {...register("confirm")} />
        </Field>
      </motion.div>

      {formError && (
        <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="animate-shake rounded-ctl border border-erro/40 bg-erro/10 px-3.5 py-2.5 text-[14px] leading-5 text-lav-clara">
          {formError}
        </motion.p>
      )}

      <motion.div variants={fieldItem}>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting && !done} icon={done ? <Check className="h-5 w-5" strokeWidth={2.25} /> : undefined}>
          {done ? "Pronto" : isSubmitting ? "Salvando…" : "Salvar senha nova"}
        </Button>
      </motion.div>
    </motion.form>
  );
}
