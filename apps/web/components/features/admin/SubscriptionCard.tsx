"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@evo/core";
import { useAdminSetSubscription, useAdminSubscription, type AdminSubscription } from "@/lib/admin";
import { brl } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Badge, Card, CardHeader } from "@/components/ui/primitives";

const STATE_LABEL: Record<AdminSubscription["state"], string> = {
  trial: "Em teste",
  trial_expired: "Teste vencido",
  active: "Em dia",
  grace: "Na tolerância",
  overdue: "Em atraso",
  canceled: "Cancelada",
};

function Form({ id, sub }: { id: string; sub: AdminSubscription }) {
  const set = useAdminSetSubscription(id);
  const [status, setStatus] = useState(sub.status);
  const [trial, setTrial] = useState(sub.trial_ends_at ?? "");
  const [paid, setPaid] = useState(sub.paid_until ?? "");
  const [price, setPrice] = useState(sub.price_cents ?? 0);
  const [notes, setNotes] = useState(sub.notes ?? "");

  const salvar = () =>
    set.mutate(
      { status, trialEndsAt: status === "trial" ? trial || null : trial || null, paidUntil: paid || null, priceCents: price || null, notes },
      { onSuccess: () => toast.success("Assinatura salva"), onError: (e) => toast.error(e.message) },
    );

  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field label="Situação" htmlFor="sub-status">
        <Select id="sub-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="trial">Teste grátis</option>
          <option value="active">Assinante</option>
          <option value="canceled">Cancelada</option>
        </Select>
      </Field>
      <Field label="Valor combinado" htmlFor="sub-price" hint="Por mês, para sua anotação" optional>
        <CentsInput id="sub-price" value={price} onChange={setPrice} />
      </Field>
      <Field label="Teste vai até" htmlFor="sub-trial" optional={status !== "trial"}>
        <Input id="sub-trial" type="date" value={trial} onChange={(e) => setTrial(e.target.value)} />
      </Field>
      <Field label="Pago até" htmlFor="sub-paid" hint="Depois disso há 7 dias de tolerância" optional>
        <Input id="sub-paid" type="date" value={paid} onChange={(e) => setPaid(e.target.value)} />
      </Field>
      <Field label="Anotações" htmlFor="sub-notes" className="sm:col-span-2" optional>
        <Textarea id="sub-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <div className="sm:col-span-2">
        <Button variant="primary" loading={set.isPending} onClick={salvar}>
          Salvar assinatura
        </Button>
      </div>
    </div>
  );
}

/** Assinatura de uma conta (equipe Evo): teste, vencimento e valor combinado. */
export function SubscriptionCard({ id }: { id: string }) {
  const { data: sub } = useAdminSubscription(id);
  if (!sub) return null;
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<CreditCard className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Assinatura"
        subtitle={sub.paid_until ? `Pago até ${formatDate(sub.paid_until)}${sub.price_cents ? ` · ${brl(sub.price_cents)}` : ""}` : sub.trial_ends_at ? `Teste até ${formatDate(sub.trial_ends_at)}` : undefined}
        actions={<Badge tone={sub.state === "active" || sub.state === "trial" ? "sucesso" : sub.state === "grace" ? "aviso" : "erro"}>{STATE_LABEL[sub.state]}</Badge>}
      />
      <Form key={`${sub.status}-${sub.trial_ends_at}-${sub.paid_until}-${sub.price_cents}`} id={id} sub={sub} />
    </Card>
  );
}
