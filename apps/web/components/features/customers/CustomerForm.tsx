"use client";

import { useLayoutEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { FUNNEL_STAGES, customerSchema, duplicateText, emptyCustomer, maskCep, maskDocument, mascararTelefone, type CustomerValues } from "@evo/core";
import Link from "next/link";
import { useDuplicateCustomers, useModules, useSaveCustomer, type Customer } from "@evo/data";
import { TagsInput } from "./TagsInput";
import { Drawer } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { errorText } from "@/components/ui/LoadError";

type Masked = "phone" | "document" | "cep";
const MASKS: Record<Masked, (v: string) => string> = {
  phone: mascararTelefone,
  document: maskDocument,
  cep: maskCep,
};
const digits = (v: string) => v.replace(/\D/g, "");

export function toValues(c: Customer): CustomerValues {
  return {
    name: c.name,
    phone: mascararTelefone(c.phone ?? ""),
    email: c.email ?? "",
    document: maskDocument(c.document ?? ""),
    cep: maskCep(c.address.cep ?? ""),
    street: c.address.street ?? "",
    number: c.address.number ?? "",
    district: c.address.district ?? "",
    city: c.address.city ?? "",
    state: c.address.state ?? "",
    birthday: c.birthday ?? "",
    notes: c.notes ?? "",
    stage: c.stage,
    tags: c.tags,
  };
}

export function CustomerForm({ open, onClose, customer, onSaved, quick }: { open: boolean; onClose: () => void; customer?: Customer | null; onSaved?: (c: Customer) => void; quick?: boolean }) {
  const { has } = useModules();
  const save = useSaveCustomer();
  const [cepState, setCepState] = useState<"idle" | "loading" | "ok" | "erro">("idle");
  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CustomerValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: emptyCustomer,
  });

  const phoneValue = useWatch({ control, name: "phone" });
  const docValue = useWatch({ control, name: "document" });
  const { data: dups = [] } = useDuplicateCustomers(open ? phoneValue : "", open ? docValue : "", customer?.id);

  // Antes da pintura: quem digita logo ao abrir não perde o que escreveu.
  useLayoutEffect(() => {
    if (!open) return;
    setCepState("idle");
    reset(customer ? toValues(customer) : emptyCustomer);
  }, [open, customer, reset]);

  const lookupCep = async (cep: string) => {
    const d = digits(cep);
    if (d.length !== 8) return;
    setCepState("loading");
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = (await r.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (j.erro) throw new Error("cep");
      setValue("street", j.logradouro ?? "");
      setValue("district", j.bairro ?? "");
      setValue("city", j.localidade ?? "");
      setValue("state", j.uf ?? "");
      setCepState("ok");
      setFocus("number");
    } catch {
      setCepState("erro");
    }
  };

  const onSubmit = async (v: CustomerValues) => {
    try {
      const c = await save.mutateAsync({ id: customer?.id, values: v });
      toast.success(customer ? "Cliente salvo" : "Cliente cadastrado", { description: c.name });
      onSaved?.(c);
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const masked = (
    name: Masked,
    props: {
      id: string;
      placeholder?: string;
      inputMode?: "numeric" | "tel";
      onComplete?: (v: string) => void;
    },
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Input
          id={props.id}
          inputMode={props.inputMode ?? "numeric"}
          placeholder={props.placeholder}
          className="t-data"
          invalid={!!errors[name]}
          value={field.value}
          onBlur={field.onBlur}
          onChange={(e) => {
            const v = MASKS[name](e.target.value);
            field.onChange(v);
            props.onComplete?.(v);
          }}
        />
      )}
    />
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={customer ? "Editar cliente" : quick ? "Cliente novo" : "Novo cliente"}
      description={customer ? undefined : quick ? "Nome e telefone bastam. O resto você completa depois." : "Só o nome é obrigatório. O resto você completa quando quiser."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="customer-form" loading={isSubmitting}>
            {customer ? "Salvar" : "Cadastrar cliente"}
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="t-tag mb-3 text-indigo">[01] Contato</legend>
          <Field label="Nome" htmlFor="c-name" error={errors.name?.message} className="sm:col-span-2">
            <Input id="c-name" data-autofocus placeholder="Nome do cliente ou da empresa" invalid={!!errors.name} {...register("name")} />
          </Field>
          <Field label="Telefone (WhatsApp)" htmlFor="c-phone" error={errors.phone?.message} optional>
            {masked("phone", { id: "c-phone", placeholder: "(14) 99112-1573", inputMode: "tel" })}
          </Field>
          {dups.length > 0 && (
            <div role="status" className="rounded-ctl border border-[var(--line-light)] bg-lav-clara/50 px-4 py-3 text-[14px] text-ink sm:col-span-2">
              {dups.map((d) => (
                <p key={d.customerId}>
                  {duplicateText(d)}{" "}
                  <Link href={`/clientes/${d.customerId}`} className="text-indigo underline underline-offset-4">
                    Ver cadastro
                  </Link>
                </p>
              ))}
              <p className="mt-1 text-ink-soft">Você ainda pode salvar, se for outra pessoa.</p>
            </div>
          )}
          {!quick && (
            <>
              <Field label="E-mail" htmlFor="c-email" error={errors.email?.message} optional>
                <Input id="c-email" type="email" placeholder="cliente@email.com" invalid={!!errors.email} {...register("email")} />
              </Field>
              <Field label="CPF ou CNPJ" htmlFor="c-doc" error={errors.document?.message} optional>
                {masked("document", { id: "c-doc", placeholder: "000.000.000-00" })}
              </Field>
              <Field label="Aniversário" htmlFor="c-birthday" error={errors.birthday?.message} optional>
                <Input id="c-birthday" type="date" {...register("birthday")} />
              </Field>
              <Field label="Tags" htmlFor="c-tags" error={errors.tags?.message as string | undefined} hint="Para separar seus clientes, ex.: atacado" className="sm:col-span-2" optional>
                <Controller control={control} name="tags" render={({ field }) => <TagsInput id="c-tags" value={field.value ?? []} onChange={field.onChange} />} />
              </Field>
              {has("funnel") && (
                <Field label="Etapa no funil" htmlFor="c-stage" className="sm:col-span-2">
                  <Select id="c-stage" {...register("stage")}>
                    {FUNNEL_STAGES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </>
          )}
        </fieldset>

        {!quick && (
          <fieldset className="grid gap-4 sm:grid-cols-6">
            <legend className="t-tag mb-3 text-indigo">[02] Endereço</legend>
            <Field
              label="CEP"
              htmlFor="c-cep"
              error={errors.cep?.message ?? (cepState === "erro" ? "Não achei esse CEP. Confira os números ou preencha o endereço à mão." : undefined)}
              hint={cepState === "ok" ? "Endereço preenchido pelo CEP" : "Digite e eu preencho o resto"}
              className="sm:col-span-3"
              optional
            >
              <div className="relative">
                {masked("cep", {
                  id: "c-cep",
                  placeholder: "17500-000",
                  onComplete: (v) => digits(v).length === 8 && void lookupCep(v),
                })}
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft">
                  {cepState === "loading" ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Buscando CEP" /> : <MapPin className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
                </span>
              </div>
            </Field>
            <Field label="Número" htmlFor="c-number" className="sm:col-span-3" optional>
              <Input id="c-number" placeholder="123" {...register("number")} />
            </Field>
            <Field label="Endereço" htmlFor="c-street" className="sm:col-span-6" optional>
              <Input id="c-street" placeholder="Rua, avenida…" {...register("street")} />
            </Field>
            <Field label="Bairro" htmlFor="c-district" className="sm:col-span-2" optional>
              <Input id="c-district" {...register("district")} />
            </Field>
            <Field label="Cidade" htmlFor="c-city" className="sm:col-span-3" optional>
              <Input id="c-city" placeholder="Marília" {...register("city")} />
            </Field>
            <Field label="UF" htmlFor="c-state" className="sm:col-span-1" optional>
              <Input id="c-state" maxLength={2} placeholder="SP" {...register("state")} />
            </Field>
            <Field label="Anotações" htmlFor="c-notes" className="sm:col-span-6" error={errors.notes?.message} optional>
              <Textarea id="c-notes" rows={3} placeholder="Preferências, tamanhos, combinados…" {...register("notes")} />
            </Field>
          </fieldset>
        )}
      </form>
    </Drawer>
  );
}
