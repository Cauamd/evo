"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useCompany, useInviteStaff, useLinkableMembers, useSaveEmployee, type Employee } from "@evo/data";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, Select } from "@/components/ui/Field";
import { CentsInput } from "@/components/ui/CentsInput";
import { errorText } from "@/components/ui/LoadError";
import { firstName, maskCPF, maskPhone, onlyDigits } from "@/lib/format";

const schema = z
  .object({
    name: z.string().trim().min(2, "Diga o nome").max(120),
    role: z.string().trim().max(60),
    cpf: z.string().refine((v) => [0, 11].includes(onlyDigits(v).length), "CPF com 11 números"),
    phone: z.string().refine((v) => [0, 10, 11].includes(onlyDigits(v).length), "Telefone com DDD"),
    pixKey: z.string().trim().max(140),
    payType: z.enum(["monthly", "daily", "commission"]),
    amountCents: z.number().min(0),
    commissionPct: z.number({ message: "Use um número de 0 a 100" }).min(0, "De 0 a 100").max(100, "De 0 a 100"),
    payDay: z.number({ message: "Use um dia de 1 a 31" }).int("Use um dia de 1 a 31").min(1, "De 1 a 31").max(31, "De 1 a 31"),
    goalCents: z.number().min(0),
    active: z.boolean(),
    userId: z.string(),
    invite: z
      .string()
      .trim()
      .refine((v) => v === "" || z.string().email().safeParse(v).success, "Confira o e-mail"),
  })
  .refine((v) => v.payType === "commission" || v.amountCents > 0, { path: ["amountCents"], message: "Diga o valor" });
type Values = z.infer<typeof schema>;

/** Cadastro/edição de funcionário. Montado de novo a cada abertura (key no pai). */
export function EmployeeForm({ open, onClose, employee }: { open: boolean; onClose: () => void; employee?: Employee | null }) {
  const { active } = useCompany();
  const save = useSaveEmployee();
  const invite = useInviteStaff(active?.id ?? null);
  const { data: members = [] } = useLinkableMembers();
  const [formError, setFormError] = useState("");
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: employee?.name ?? "",
      role: employee?.role ?? "",
      cpf: maskCPF(employee?.cpf ?? ""),
      phone: maskPhone(employee?.phone ?? ""),
      pixKey: employee?.pixKey ?? "",
      payType: employee?.payType ?? "monthly",
      amountCents: employee?.amountCents ?? 0,
      commissionPct: employee?.commissionPct ?? 0,
      payDay: employee?.payDay ?? 5,
      goalCents: employee?.goalCents ?? 0,
      active: employee?.active ?? true,
      userId: employee?.userId ?? "",
      invite: "",
    },
  });
  const payType = useWatch({ control, name: "payType" });
  const userId = useWatch({ control, name: "userId" });

  const onSubmit = async ({ invite: email, ...v }: Values) => {
    setFormError("");
    try {
      await save.mutateAsync({ id: employee?.id, values: { ...v, amountCents: v.payType === "commission" ? 0 : v.amountCents, userId: v.userId || null } });
    } catch (e) {
      return setFormError(errorText(e));
    }
    if (employee) toast.success("Funcionário salvo");
    else toast.success("Funcionário cadastrado", { description: `${firstName(v.name)}. Eu te lembro do pagamento na véspera.` });
    if (email && !v.userId) {
      // A ficha já está salva: se o convite falhar, dá para convidar de novo pela aba Acessos.
      try {
        await invite.mutateAsync({ email: email.toLowerCase(), redirectTo: `${window.location.origin}/nova-senha` });
        toast.success("Convite enviado", { description: "Quando a pessoa entrar, ligue o login dela a esta ficha." });
      } catch (e) {
        toast.error("O convite não saiu", { description: errorText(e) });
      }
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={employee ? "Editar funcionário" : "Novo funcionário"}
      description="CPF e chave Pix ficam escondidos na lista e só aparecem quando você pede."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="employee-form" loading={isSubmitting}>
            {employee ? "Salvar" : "Cadastrar"}
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome" htmlFor="em-name" error={errors.name?.message}>
          <Input id="em-name" data-autofocus placeholder="Ana Souza" invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label="Função" htmlFor="em-role" error={errors.role?.message} optional>
          <Input id="em-role" placeholder="Atendente" invalid={!!errors.role} {...register("role")} />
        </Field>
        <Field label="CPF" htmlFor="em-cpf" error={errors.cpf?.message} optional>
          <Controller control={control} name="cpf" render={({ field }) => <Input id="em-cpf" inputMode="numeric" className="t-data" placeholder="000.000.000-00" invalid={!!errors.cpf} value={field.value} onBlur={field.onBlur} onChange={(e) => field.onChange(maskCPF(e.target.value))} />} />
        </Field>
        <Field label="Telefone" htmlFor="em-phone" error={errors.phone?.message} optional>
          <Controller control={control} name="phone" render={({ field }) => <Input id="em-phone" type="tel" inputMode="numeric" className="t-data" placeholder="(14) 99999-9999" invalid={!!errors.phone} value={field.value} onBlur={field.onBlur} onChange={(e) => field.onChange(maskPhone(e.target.value))} />} />
        </Field>
        <Field label="Chave Pix" htmlFor="em-pix" error={errors.pixKey?.message} optional hint="Fica à mão na hora de pagar" className="sm:col-span-2">
          <Input id="em-pix" placeholder="CPF, e-mail, telefone ou chave aleatória" invalid={!!errors.pixKey} {...register("pixKey")} />
        </Field>
        <Field label="Como recebe" htmlFor="em-type">
          <Select id="em-type" {...register("payType")}>
            <option value="monthly">Fixo mensal</option>
            <option value="daily">Por diária</option>
            <option value="commission">Só comissão</option>
          </Select>
        </Field>
        {payType !== "commission" ? (
          <Field label={payType === "monthly" ? "Salário do mês" : "Valor da diária"} htmlFor="em-amount" error={errors.amountCents?.message}>
            <Controller control={control} name="amountCents" render={({ field }) => <CentsInput id="em-amount" value={field.value} onChange={field.onChange} invalid={!!errors.amountCents} />} />
          </Field>
        ) : (
          <div />
        )}
        <Field label="Comissão sobre vendas (%)" htmlFor="em-pct" error={errors.commissionPct?.message} hint="Sobre as vendas em que ele é o vendedor">
          <Input id="em-pct" type="number" inputMode="decimal" min={0} max={100} step={0.5} className="t-data" invalid={!!errors.commissionPct} {...register("commissionPct", { valueAsNumber: true })} />
        </Field>
        <Field label="Dia do pagamento" htmlFor="em-day" error={errors.payDay?.message} hint="Dia 31 vira o último dia em meses curtos">
          <Input id="em-day" type="number" inputMode="numeric" min={1} max={31} step={1} className="t-data" invalid={!!errors.payDay} {...register("payDay", { valueAsNumber: true })} />
        </Field>
        <Field label="Meta de vendas do mês" htmlFor="em-goal" optional hint="Aparece no painel dele, com a barra de progresso">
          <Controller control={control} name="goalCents" render={({ field }) => <CentsInput id="em-goal" value={field.value} onChange={field.onChange} />} />
        </Field>
        <div />
        <Controller control={control} name="active" render={({ field }) => <Checkbox className="sm:col-span-2" checked={field.value} onChange={field.onChange} label="Ativo (aparece na agenda e nos lembretes)" />} />

        <section aria-labelledby="em-access" className="space-y-4 rounded-[16px] border border-[var(--line-light)] bg-white p-4 sm:col-span-2">
          <div>
            <h3 id="em-access" className="t-h6 text-ink">
              Acesso ao sistema
            </h3>
            <p className="t-caption text-ink-soft">Ligue a ficha ao login: as vendas dele entram na comissão e no painel.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Entra no sistema como" htmlFor="em-user" optional>
              <Select id="em-user" {...register("userId")}>
                <option value="">Ainda não entra</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </Field>
            {!userId && (
              <Field label="Convidar por e-mail" htmlFor="em-invite" optional error={errors.invite?.message} hint="Ele recebe um link e cria a própria senha">
                <Input id="em-invite" type="email" autoComplete="off" placeholder="pessoa@email.com" invalid={!!errors.invite} {...register("invite")} />
              </Field>
            )}
          </div>
        </section>
        {formError && (
          <p role="alert" className="rounded-ctl bg-erro/10 px-3 py-2 text-[14px] text-erro-ink sm:col-span-2">
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}
