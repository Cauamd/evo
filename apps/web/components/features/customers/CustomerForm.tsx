"use client";

import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Drawer } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { customerSchema, type CustomerValues } from "@/lib/validators";
import { customersApi, STAGES } from "@/lib/store/customers";
import { maskCEP, maskCNPJ, maskCPF, maskPhone, onlyDigits } from "@/lib/format";
import type { Customer } from "@/lib/types";

const EMPTY: CustomerValues = { name: "", phone: "", email: "", cpf: "", cnpj: "", cep: "", street: "", number: "", district: "", city: "", stage: "conversando" };

type Masked = "phone" | "cpf" | "cnpj" | "cep";
const MASKS: Record<Masked, (v: string) => string> = { phone: maskPhone, cpf: maskCPF, cnpj: maskCNPJ, cep: maskCEP };

export function CustomerForm({ open, onClose, customer, onSaved }: { open: boolean; onClose: () => void; customer?: Customer | null; onSaved?: (c: Customer) => void }) {
  const [cepState, setCepState] = useState<"idle" | "loading" | "ok" | "erro">("idle");
  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CustomerValues>({ resolver: zodResolver(customerSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    setCepState("idle");
    reset(customer ? { ...EMPTY, ...customer } : EMPTY);
  }, [open, customer, reset]);

  const lookupCep = async (cep: string) => {
    const d = onlyDigits(cep);
    if (d.length !== 8) return;
    setCepState("loading");
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = (await r.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (j.erro) throw new Error("cep");
      setValue("street", j.logradouro ?? "");
      setValue("district", j.bairro ?? "");
      setValue("city", j.localidade ? `${j.localidade} - ${j.uf}` : "");
      setCepState("ok");
      setFocus("number");
    } catch {
      setCepState("erro");
    }
  };

  const onSubmit = async (v: CustomerValues) => {
    await new Promise((r) => setTimeout(r, 250));
    if (customer) {
      customersApi.update(customer.id, v);
      toast.success("Cliente salvo");
      onSaved?.({ ...customer, ...v });
    } else {
      const c = customersApi.create(v);
      toast.success("Cliente cadastrado", { description: c.name });
      onSaved?.(c);
    }
    onClose();
  };

  const masked = (name: Masked, props: { id: string; placeholder?: string; inputMode?: "numeric" | "tel"; onComplete?: (v: string) => void }) => (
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
      title={customer ? "Editar cliente" : "Novo cliente"}
      description={customer ? undefined : "Só o nome é obrigatório. O resto você completa quando quiser."}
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
          <Field label="Telefone" htmlFor="c-phone" error={errors.phone?.message} optional>
            {masked("phone", { id: "c-phone", placeholder: "(14) 99112-1573", inputMode: "tel" })}
          </Field>
          <Field label="E-mail" htmlFor="c-email" error={errors.email?.message} optional>
            <Input id="c-email" type="email" placeholder="cliente@email.com" invalid={!!errors.email} {...register("email")} />
          </Field>
          <Field label="CPF" htmlFor="c-cpf" error={errors.cpf?.message} optional>
            {masked("cpf", { id: "c-cpf", placeholder: "000.000.000-00" })}
          </Field>
          <Field label="CNPJ" htmlFor="c-cnpj" error={errors.cnpj?.message} optional>
            {masked("cnpj", { id: "c-cnpj", placeholder: "00.000.000/0000-00" })}
          </Field>
          <Field label="Etapa no funil" htmlFor="c-stage" className="sm:col-span-2">
            <Select id="c-stage" {...register("stage")}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </fieldset>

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
              {masked("cep", { id: "c-cep", placeholder: "17500-000", onComplete: (v) => onlyDigits(v).length === 8 && lookupCep(v) })}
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
          <Field label="Bairro" htmlFor="c-district" className="sm:col-span-3" optional>
            <Input id="c-district" {...register("district")} />
          </Field>
          <Field label="Cidade" htmlFor="c-city" className="sm:col-span-3" optional>
            <Input id="c-city" placeholder="Marília - SP" {...register("city")} />
          </Field>
        </fieldset>
      </form>
    </Drawer>
  );
}
