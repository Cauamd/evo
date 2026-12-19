"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { PAYABLE_STATUS_LABEL, formatDate, isoDay, payableDueText, payableStatus, payableTotals, type PayableStatus } from "@evo/core";
import { useAccountsPayable, useAddPayable, useDeletePayable, useFeature, useMarkAccountPaid, useModules, usePermissions } from "@evo/data";
import { brl } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input } from "@/components/ui/Field";
import { Badge, Callout, Card, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { useSubmitError } from "@/lib/useSubmitError";
import { LoadError, errorText } from "@/components/ui/LoadError";

const TONE: Record<PayableStatus, "sucesso" | "erro" | "aviso" | "neutral"> = { paid: "sucesso", overdue: "erro", due_soon: "aviso", open: "neutral" };

function NewModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useAddPayable();
  const [v, setV] = useState({ description: "", supplier: "", amountCents: 0, dueOn: isoDay(), note: "" });
  const [err, setErr] = useSubmitError<string | null>(v, null);
  const gravar = async () => {
    if (v.description.trim().length < 2) return setErr("Digite o que é a conta.");
    if (v.amountCents <= 0) return setErr("Informe o valor.");
    try {
      await add.mutateAsync(v);
      toast.success("Conta lançada");
      setV({ description: "", supplier: "", amountCents: 0, dueOn: isoDay(), note: "" });
      setErr(null);
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal open={open} onClose={onClose} size="md" title="Nova conta a pagar"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={add.isPending} onClick={() => void gravar()}>Lançar</Button></>}>
      <div className="space-y-4">
        <Field label="O que é" htmlFor="cp-desc"><Input id="cp-desc" placeholder="Ex.: Aluguel" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
        <Field label="Fornecedor" htmlFor="cp-forn" optional><Input id="cp-forn" value={v.supplier} onChange={(e) => setV({ ...v, supplier: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Valor" htmlFor="cp-valor"><CentsInput id="cp-valor" value={v.amountCents} onChange={(c) => setV({ ...v, amountCents: c })} /></Field>
          <Field label="Vencimento" htmlFor="cp-venc"><Input id="cp-venc" type="date" value={v.dueOn} onChange={(e) => setV({ ...v, dueOn: e.target.value })} /></Field>
        </div>
        <Field label="Observação" htmlFor="cp-nota" optional><Input id="cp-nota" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
        {err && <p role="alert" className="text-[14px] text-erro-ink">{err}</p>}
      </div>
    </Modal>
  );
}

export default function PayablesPage() {
  const allowed = useFeature("contas-pagar");
  const { isOwner } = usePermissions();
  // Contas lançadas e compras ainda não pagas, na mesma lista e nos mesmos totais (P2).
  const { data, isLoading, isError, error, refetch } = useAccountsPayable();
  const pagar = useMarkAccountPaid();
  const { has } = useModules();
  const apagar = useDeletePayable();
  const [novo, setNovo] = useState(false);
  const hoje = isoDay();

  if (!isOwner) return <EmptyState title="Só o dono vê as contas a pagar" description="Peça ao dono da empresa para lançar e acompanhar." />;
  if (!allowed)
    return (
      <div className="space-y-5">
        <PageHeader tag={<SectionTag>Contas a pagar</SectionTag>} first="Contas a pagar." second="Quem você deve e quando vence." />
        <Callout tone="info" title="Faz parte do plano Completo" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
          Lance aluguel, fornecedores e boletos e veja o que vence primeiro.
        </Callout>
      </div>
    );
  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const lista = data.map((p) => ({ ...p, status: payableStatus(p, hoje) }));
  const t = payableTotals(data, hoje);
  const ordem = [...lista].sort((a, b) => Number(!!a.paidAt) - Number(!!b.paidAt) || a.dueOn.localeCompare(b.dueOn));

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Contas a pagar</SectionTag>} first="Contas a pagar." second={has("purchases") ? "Quem você deve e quando vence, com as compras ainda não pagas." : "Quem você deve e quando vence."}
        actions={<Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setNovo(true)}>Nova conta</Button>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-[13px] text-ink-soft">A pagar</p><p className="t-data text-[22px] text-ink">{brl(t.openCents)}</p></Card>
        <Card className="p-4"><p className="text-[13px] text-ink-soft">Atrasadas</p><p className="t-data text-[22px] text-erro-ink">{brl(t.overdueCents)}</p></Card>
        <Card className="p-4"><p className="text-[13px] text-ink-soft">Vencem em 3 dias</p><p className="t-data text-[22px] text-ink">{brl(t.dueSoonCents)}</p></Card>
      </div>
      {ordem.length === 0 ? <EmptyState title="Nada a pagar" description={has("purchases") ? "Sem contas lançadas nem compras em aberto. Lance a primeira para acompanhar os vencimentos." : "Lance a primeira para acompanhar os vencimentos."} /> : (
        <Card className="overflow-hidden"><TableShell minWidth={640}>
          <thead><tr><Th>Conta</Th><Th>Vencimento</Th><Th align="right">Valor</Th><Th>Situação</Th><Th>{""}</Th></tr></thead>
          <tbody>{ordem.map((p) => (
            <tr key={p.id} className={trClass}>
              <td className={tdClass}>{p.origin === "purchase" ? <Link href="/compras" className="underline decoration-line-light-hover underline-offset-2 hover:text-indigo">{p.description}</Link> : p.description}{p.supplier ? <span className="text-ink-soft"> · {p.supplier}</span> : null}</td>
              <td className={tdClass}>{formatDate(p.dueOn)}{!p.paidAt && <span className="block text-[12px] text-ink-soft">{payableDueText(p.dueOn, hoje)}</span>}</td>
              <td className={`${tdClass} text-right`}>{brl(p.amountCents)}</td>
              <td className={tdClass}><Badge tone={TONE[p.status]}>{PAYABLE_STATUS_LABEL[p.status]}</Badge></td>
              <td className={`${tdClass} flex justify-end gap-2`}>
                <Button size="sm" variant={p.paidAt ? "ghost" : "primary"} icon={p.paidAt ? <Undo2 className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                  onClick={() => pagar.mutate({ item: p, paid: !p.paidAt }, { onError: (e) => toast.error(e.message) })}>{p.paidAt ? "Desfazer" : "Marcar paga"}</Button>
                {p.origin === "payable" && <Button size="sm" variant="ghost" aria-label={`Excluir ${p.description}`} icon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => { if (window.confirm(`Excluir a conta "${p.description}"?`)) apagar.mutate(p.id, { onError: (e) => toast.error(e.message) }); }} />}
              </td>
            </tr>))}
          </tbody></TableShell></Card>)}
      <NewModal open={novo} onClose={() => setNovo(false)} />
    </div>
  );
}
