"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Eye, EyeOff, Mail, Lock, Info, Check } from "lucide-react";
import { toast } from "sonner";
import { ShellLink, fieldItem, fieldStagger, useAuthShell } from "@/components/features/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { AuthError, DEMO, useAuth } from "@/lib/store/auth";
import { loginSchema, type LoginValues } from "@/lib/validators";
import { delay } from "@/lib/store/db";
import { useUI } from "@/lib/store/ui";

function ForgotModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal
      open={open}
      onClose={() => {
        onClose();
        setTimeout(() => setSent(false), 300);
      }}
      tone="dark"
      size="sm"
      title={sent ? "Confira seu e-mail" : "Esqueci a senha"}
      description={sent ? `Se existir uma conta com ${email}, você vai receber um link para criar uma senha nova.` : "Digite o e-mail da sua conta. Eu te mando um link para criar uma senha nova."}
    >
      {sent ? (
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Voltar para o login
        </Button>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Digite um e-mail válido, ex.: voce@email.com");
            setError("");
            setLoading(true);
            await delay(800);
            setLoading(false);
            setSent(true);
          }}
        >
          <Field label="E-mail" htmlFor="forgot-email" error={error}>
            <Input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!error} data-autofocus />
          </Field>
          <Button type="submit" variant="secondary" className="w-full" loading={loading}>
            Enviar link
          </Button>
          <p className="t-caption text-lav-suave/70">Simulação: nenhum e-mail é enviado de verdade.</p>
        </form>
      )}
    </Modal>
  );
}

export default function LoginPage() {
  const { finish } = useAuthShell();
  const [done, setDone] = useState(false);
  const login = useAuth((s) => s.login);
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "", remember: true } });

  const onSubmit = async (v: LoginValues) => {
    setFormError("");
    try {
      const s = await login(v.email, v.password, v.remember);
      if (!useUI.getState().tourDone) useUI.getState().set({ tourOpen: true });
      toast.success(`Que bom te ver, ${s.name.split(" ")[0]}.`);
      const back = new URLSearchParams(window.location.search).get("voltar");
      setDone(true);
      finish(back && back.startsWith("/") && !back.startsWith("//") ? back : "/dashboard");
    } catch (e) {
      setFormError(e instanceof AuthError ? e.message : "Não deu para entrar agora. Tente de novo em instantes.");
    }
  };

  return (
    <>
      <motion.form variants={fieldStagger} initial="hidden" animate="show" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <motion.div variants={fieldItem}>
          <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" placeholder="voce@email.com" leading={<Mail className="h-4 w-4" strokeWidth={1.75} />} invalid={!!errors.email} {...register("email")} />
          </Field>
        </motion.div>
        <motion.div variants={fieldItem}>
          <Field label="Senha" htmlFor="password" error={errors.password?.message}>
            <Input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Sua senha"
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
        <motion.div variants={fieldItem} className="flex items-center justify-between gap-3">
          <Controller control={control} name="remember" render={({ field }) => <Checkbox checked={field.value} onChange={field.onChange} label="Lembrar de mim" />} />
          <button type="button" onClick={() => setForgot(true)} className="text-[14px] text-lav-deco underline-offset-4 hover:underline">
            Esqueci a senha
          </button>
        </motion.div>

        {formError && (
          <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="animate-shake rounded-ctl border border-erro/40 bg-erro/10 px-3.5 py-2.5 text-[14px] leading-5 text-lav-clara">
            {formError}
          </motion.p>
        )}

        <motion.div variants={fieldItem}>
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting && !done} icon={done ? <Check className="h-5 w-5" strokeWidth={2.25} /> : undefined}>
            {done ? "Pronto" : isSubmitting ? "Entrando…" : "Entrar"}
          </Button>
        </motion.div>

        <motion.div variants={fieldItem} className="flex items-start gap-2.5 rounded-ctl border border-info/25 bg-info/[0.07] px-3.5 py-3 text-[13px] leading-5 text-lav-suave">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" strokeWidth={1.75} aria-hidden />
          <span>
            Conta de demonstração: <span className="t-data text-lav-clara">{DEMO.email}</span> · <span className="t-data text-lav-clara">{DEMO.password}</span>{" "}
            <button
              type="button"
              className="text-lav-deco underline-offset-4 hover:underline"
              onClick={() => {
                setValue("email", DEMO.email, { shouldValidate: true });
                setValue("password", DEMO.password, { shouldValidate: true });
              }}
            >
              Preencher
            </button>
          </span>
        </motion.div>
      </motion.form>
      <ForgotModal open={forgot} onClose={() => setForgot(false)} />
      <p className="mt-6 border-t border-[rgba(234,237,254,0.12)] pt-5 text-center text-[14px] text-lav-suave">
        Ainda não tem conta?{" "}
        <ShellLink href="/cadastro" className="font-medium text-lav-deco underline-offset-4 hover:underline">
          Criar conta
        </ShellLink>
      </p>
    </>
  );
}
