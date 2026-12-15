"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { KeyRound, User } from "lucide-react";
import { changePasswordSchema, profileSchema, type ChangePasswordValues, type ProfileValues } from "@evo/core";
import { AuthError, useAuth } from "@/lib/store/auth";
import { maskPhone, onlyDigits } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Card, CardHeader } from "@/components/ui/primitives";

const msg = (e: unknown) => (e instanceof AuthError ? e.message : "Não deu para salvar agora. Tente de novo em instantes.");

/** Meu perfil (F4 T13): nome, e-mail e WhatsApp de quem usa o sistema. */
export function ProfileForm() {
  const session = useAuth((s) => s.session)!;
  const updateProfile = useAuth((s) => s.updateProfile);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: session.name, email: session.email, phone: session.phone ? maskPhone(session.phone) : "" },
  });
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<User className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Seus dados" subtitle="Quem você é no Evo. Os dados da empresa ficam em Configurações." />
      <form
        noValidate
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit(async (v) => {
          try {
            const trocouEmail = await updateProfile({ name: v.name.trim(), email: v.email.trim().toLowerCase(), phone: onlyDigits(v.phone) });
            toast.success("Dados salvos", trocouEmail ? { description: "Enviamos um link para o e-mail novo. Ele passa a valer depois que você confirmar." } : undefined);
          } catch (e) {
            toast.error(msg(e));
          }
        })}
      >
        <Field label="Seu nome" htmlFor="pf-name" error={errors.name?.message}>
          <Input id="pf-name" autoComplete="name" invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label="E-mail" htmlFor="pf-email" error={errors.email?.message} hint="Ao trocar, confirme pelo link que chega no e-mail novo.">
          <Input id="pf-email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="WhatsApp" htmlFor="pf-phone" error={errors.phone?.message} optional>
          <Input id="pf-phone" type="tel" autoComplete="tel" className="t-data" invalid={!!errors.phone} {...register("phone", { onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue("phone", maskPhone(e.target.value)) })} />
        </Field>
        <div className="flex items-end justify-end sm:col-span-2">
          <Button type="submit" variant="primary" loading={isSubmitting}>
            Salvar
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Troca de senha pelo Supabase Auth, conferindo a senha atual. */
export function PasswordCard() {
  const changePassword = useAuth((s) => s.changePassword);
  const [show, setShow] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema), defaultValues: { current: "", password: "", confirm: "" } });
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<KeyRound className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Senha" subtitle="Troque quando quiser. Os outros aparelhos continuam conectados." />
      <form
        noValidate
        className="mt-5 grid gap-4 sm:grid-cols-3"
        onSubmit={handleSubmit(async (v) => {
          try {
            await changePassword(v.current, v.password);
            toast.success("Senha trocada");
            reset();
          } catch (e) {
            const m = msg(e);
            if (m === "A senha atual não confere.") setError("current", { message: m });
            else toast.error(m);
          }
        })}
      >
        <Field label="Senha atual" htmlFor="pw-cur" error={errors.current?.message}>
          <Input id="pw-cur" type={show ? "text" : "password"} autoComplete="current-password" invalid={!!errors.current} {...register("current")} />
        </Field>
        <Field label="Senha nova" htmlFor="pw-new" error={errors.password?.message} hint="Pelo menos 8 caracteres.">
          <Input id="pw-new" type={show ? "text" : "password"} autoComplete="new-password" invalid={!!errors.password} {...register("password")} />
        </Field>
        <Field label="Repita a senha nova" htmlFor="pw-conf" error={errors.confirm?.message}>
          <Input id="pw-conf" type={show ? "text" : "password"} autoComplete="new-password" invalid={!!errors.confirm} {...register("confirm")} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
          <label className="flex items-center gap-2 text-[14px] text-ink-soft">
            <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={show} onChange={(e) => setShow(e.target.checked)} />
            Mostrar as senhas
          </label>
          <Button type="submit" variant="primary" loading={isSubmitting}>
            Trocar senha
          </Button>
        </div>
      </form>
    </Card>
  );
}
