"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BUSINESS_TYPES, PAINS, SALES_CHANNELS, TEAM_SIZES, businessProfileSchema, type BusinessProfileValues } from "@evo/core";
import { useBusinessProfile, useSaveBusinessProfile } from "@evo/data";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Card, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn("rounded-full border px-4 py-2 text-[14px] transition-colors", on ? "border-indigo bg-indigo text-white" : "border-[var(--line-light)] bg-white text-ink hover:bg-lav-clara")}>
      {children}
    </button>
  );
}

/** Perfil do negócio: poucas perguntas, depois do cadastro. Também dá para refazer em Configurações. */
export default function WelcomePage() {
  const { data, isLoading } = useBusinessProfile();
  const save = useSaveBusinessProfile();
  const router = useRouter();
  const [v, setV] = useState<BusinessProfileValues>({ segment: "commerce", segmentOther: "", salesChannels: [], teamSize: "solo", pains: [], customerTerm: "auto" });
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setV((x) => ({
      ...x,
      segment: (data.segment as BusinessProfileValues["segment"]) ?? x.segment,
      segmentOther: data.segmentOther ?? "",
      salesChannels: data.salesChannels as BusinessProfileValues["salesChannels"],
      pains: data.pains as BusinessProfileValues["pains"],
      teamSize: (data.teamSize as BusinessProfileValues["teamSize"]) ?? x.teamSize,
      customerTerm: data.customerTerm,
    }));
  }, [data]);

  if (isLoading) return <PageSkeleton />;
  const toggle = <K extends "salesChannels" | "pains">(k: K, id: BusinessProfileValues[K][number]) =>
    setV((x) => ({ ...x, [k]: (x[k] as string[]).includes(id) ? (x[k] as string[]).filter((i) => i !== id) : [...(x[k] as string[]), id] }) as BusinessProfileValues);

  const gravar = async () => {
    const r = businessProfileSchema.safeParse(v);
    if (!r.success) return setErr(r.error.issues[0]?.message ?? "Confira as respostas.");
    setErr(null);
    try {
      await save.mutateAsync({ ...r.data });
      toast.success("Perfil salvo");
      router.push("/dashboard");
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <div className="mx-auto max-w-[720px] space-y-5">
      <PageHeader tag={<SectionTag>Bem-vindo</SectionTag>} first="Conte sobre o seu negócio." second="Assim o Evo fala a sua língua." />
      <Card className="space-y-6 p-5 sm:p-6">
        <Field label="O que você faz?" htmlFor="bv-tipo">
          <Select id="bv-tipo" value={v.segment} onChange={(e) => setV({ ...v, segment: e.target.value as typeof v.segment })}>
            {BUSINESS_TYPES.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </Select>
        </Field>
        {v.segment === "other" && <Field label="Conte em poucas palavras" htmlFor="bv-outro"><Input id="bv-outro" value={v.segmentOther} onChange={(e) => setV({ ...v, segmentOther: e.target.value })} /></Field>}
        <fieldset><legend className="mb-2 text-[14px] font-medium">Como você vende?</legend>
          <div className="flex flex-wrap gap-2">{SALES_CHANNELS.map((c) => <Chip key={c.value} on={v.salesChannels.includes(c.value)} onClick={() => toggle("salesChannels", c.value)}>{c.label}</Chip>)}</div></fieldset>
        <fieldset><legend className="mb-2 text-[14px] font-medium">Tamanho do time</legend>
          <div className="flex flex-wrap gap-2">{TEAM_SIZES.map((t) => <Chip key={t.value} on={v.teamSize === t.value} onClick={() => setV({ ...v, teamSize: t.value })}>{t.label}</Chip>)}</div></fieldset>
        <fieldset><legend className="mb-2 text-[14px] font-medium">O que mais pesa hoje?</legend>
          <div className="flex flex-wrap gap-2">{PAINS.map((p) => <Chip key={p.value} on={v.pains.includes(p.value)} onClick={() => toggle("pains", p.value)}>{p.label}</Chip>)}</div></fieldset>
        <Field label="Como chamar quem compra?" htmlFor="bv-termo">
          <Select id="bv-termo" value={v.customerTerm} onChange={(e) => setV({ ...v, customerTerm: e.target.value as typeof v.customerTerm })}>
            <option value="auto">Cliente</option><option value="paciente">Paciente</option><option value="aluno">Aluno</option>
          </Select>
        </Field>
        {err && <p role="alert" className="text-[14px] text-erro-ink">{err}</p>}
        <div className="flex justify-end"><Button variant="primary" loading={save.isPending} onClick={() => void gravar()}>Salvar e continuar</Button></div>
      </Card>
    </div>
  );
}
