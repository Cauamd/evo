"use client";

import { useState } from "react";
import { useSubmitError } from "@/lib/useSubmitError";
import { Check, MessageCircle, Plus, Receipt, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  PAYROLL_SHOWN_LABEL, PAY_TYPE_LABEL, employeeProblems, type EmployeeProblems, formatDate, isoDay, payrollDueDate, payrollShownStatus, periodLabel, receiptPayrollUrl, whatsappLink,
  type PayType,
} from "@evo/core";
import {
  useAddAdvance, useCancelPayroll, useEmployees, useLinkableMembers, useMarkPayrollPaid, usePayrollAdvances, usePayrollPayments, usePreparePayroll, useSaveEmployee,
  type Employee,
} from "@evo/data";
import { brl } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input, Select } from "@/components/ui/Field";
import { Badge, Card, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

type Aba = "folha" | "pessoas" | "vales";

function EmployeeModal({ emp, open, onClose }: { emp: Employee | null; open: boolean; onClose: () => void }) {
  const save = useSaveEmployee();
  const membros = useLinkableMembers();
  const [v, setV] = useState({
    goalCents: emp?.goalCents ?? 0, userId: emp?.userId ?? "",
    name: emp?.name ?? "", role: emp?.role ?? "", cpf: emp?.cpf ?? "", phone: emp?.phone ?? "", pixKey: emp?.pixKey ?? "",
    payType: (emp?.payType ?? "monthly") as PayType, amountCents: emp?.amountCents ?? 0, commissionPct: String(emp?.commissionPct ?? 0), payDay: String(emp?.payDay ?? 5), active: emp?.active ?? true,
  });
  const [err, setErr] = useSubmitError<string | null>(v, null);
  const [campos, setCampos] = useSubmitError<EmployeeProblems>(v, {});
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((x) => ({ ...x, [k]: val }));
  const gravar = async () => {
    const problemas = employeeProblems(v);
    setCampos(problemas);
    if (Object.keys(problemas).length) return;
    try {
      await save.mutateAsync({ id: emp?.id, values: { ...v, userId: v.userId || null, commissionPct: Number(v.commissionPct.replace(",", ".")) || 0, payDay: Number(v.payDay) } });
      toast.success("Pessoa salva");
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal open={open} onClose={onClose} size="lg" title={emp ? "Editar pessoa" : "Nova pessoa"}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={save.isPending} onClick={() => void gravar()}>Salvar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor="eq-nome" error={campos.name}><Input id="eq-nome" invalid={!!campos.name} value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Função" htmlFor="eq-funcao" optional><Input id="eq-funcao" value={v.role} onChange={(e) => set("role", e.target.value)} /></Field>
        <Field label="CPF" htmlFor="eq-cpf" optional hint="Só você vê"><Input id="eq-cpf" inputMode="numeric" value={v.cpf} onChange={(e) => set("cpf", e.target.value)} /></Field>
        <Field label="Telefone" htmlFor="eq-tel" optional><Input id="eq-tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Chave Pix" htmlFor="eq-pix" optional hint="Só você vê" className="sm:col-span-2"><Input id="eq-pix" value={v.pixKey} onChange={(e) => set("pixKey", e.target.value)} /></Field>
        <Field label="Como recebe" htmlFor="eq-tipo">
          <Select id="eq-tipo" value={v.payType} onChange={(e) => set("payType", e.target.value as PayType)}>
            {(Object.keys(PAY_TYPE_LABEL) as PayType[]).map((k) => <option key={k} value={k}>{PAY_TYPE_LABEL[k]}</option>)}
          </Select>
        </Field>
        {v.payType !== "commission" && <Field label={v.payType === "daily" ? "Valor da diária" : "Salário"} htmlFor="eq-valor" error={campos.amount}><CentsInput id="eq-valor" invalid={!!campos.amount} value={v.amountCents} onChange={(c) => set("amountCents", c)} /></Field>}
        <Field label="Comissão (%)" htmlFor="eq-com" optional error={campos.commissionPct}><Input id="eq-com" invalid={!!campos.commissionPct} inputMode="decimal" value={v.commissionPct} onChange={(e) => set("commissionPct", e.target.value)} /></Field>
        <Field label="Dia do pagamento" htmlFor="eq-dia" error={campos.payDay}><Input id="eq-dia" invalid={!!campos.payDay} inputMode="numeric" value={v.payDay} onChange={(e) => set("payDay", e.target.value)} /></Field>
        <Field label="Meta de vendas do mês" htmlFor="eq-meta" optional hint="Aparece no painel da pessoa"><CentsInput id="eq-meta" value={v.goalCents} onChange={(c) => set("goalCents", c)} /></Field>
        <Field label="Entra no sistema como" htmlFor="eq-user" optional hint="Liga a ficha ao login: as vendas dela entram na comissão e no painel">
          <Select id="eq-user" value={v.userId} onChange={(e) => set("userId", e.target.value)}>
            <option value="">Não entra no sistema</option>
            {(membros.data ?? []).map((m) => <option key={m.userId} value={m.userId}>{m.label}</option>)}
          </Select>
        </Field>
      </div>
      {err && <p role="alert" className="mt-3 text-[14px] text-erro-ink">{err}</p>}
    </Modal>
  );
}

function AdvanceModal({ emps, open, onClose }: { emps: Employee[]; open: boolean; onClose: () => void }) {
  const add = useAddAdvance();
  const [emp, setEmp] = useState(emps[0]?.id ?? "");
  const [kind, setKind] = useState<"advance" | "discount">("advance");
  const [valor, setValor] = useState(0);
  const [nota, setNota] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const gravar = async () => {
    try {
      await add.mutateAsync({ employeeId: emp, kind, amountCents: valor, note: nota });
      toast.success("Lançado");
      setValor(0); setNota(""); setErr(null);
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Vale ou desconto" description="Entra no próximo pagamento da pessoa."
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={add.isPending} onClick={() => void gravar()}>Lançar</Button></>}>
      <div className="space-y-4">
        <Field label="Pessoa" htmlFor="va-pessoa"><Select id="va-pessoa" value={emp} onChange={(e) => setEmp(e.target.value)}>{emps.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select></Field>
        <Field label="Tipo" htmlFor="va-tipo"><Select id="va-tipo" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}><option value="advance">Vale (adiantamento)</option><option value="discount">Desconto</option></Select></Field>
        <Field label="Valor" htmlFor="va-valor"><CentsInput id="va-valor" value={valor} onChange={setValor} /></Field>
        <Field label="Motivo" htmlFor="va-nota" optional><Input id="va-nota" value={nota} onChange={(e) => setNota(e.target.value)} /></Field>
        {err && <p role="alert" className="text-[14px] text-erro-ink">{err}</p>}
      </div>
    </Modal>
  );
}

export default function TeamPage() {
  const { data: emps = [], isLoading, isError, error, refetch } = useEmployees();
  const [period, setPeriod] = useState(isoDay().slice(0, 7));
  const { data: pays = [] } = usePayrollPayments(period);
  const { data: advances = [] } = usePayrollAdvances();
  const prepare = usePreparePayroll();
  const pagar = useMarkPayrollPaid();
  const cancelar = useCancelPayroll();
  const [aba, setAba] = useState<Aba>("folha");
  const [editando, setEditando] = useState<Employee | null | "novo">(null);
  const [vale, setVale] = useState(false);
  const [dias, setDias] = useState<Record<string, string>>({});
  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;
  const ativos = emps.filter((e) => e.active);
  const nome = (id: string) => emps.find((e) => e.id === id)?.name ?? "—";

  const preparar = (e: Employee) =>
    prepare.mutate({ employeeId: e.id, period, days: e.payType === "daily" ? Number(dias[e.id] ?? 0) || 0 : undefined }, { onError: (er) => toast.error(er.message) });
  const baseUrl = typeof window === "undefined" ? "" : window.location.origin;

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Equipe</SectionTag>} first="Equipe." second="Quem recebe, quanto e quando."
        actions={<Button variant="primary" icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setEditando("novo")}>Nova pessoa</Button>} />
      <Tabs id="equipe-abas" value={aba} onChange={setAba} items={[{ value: "folha", label: "Folha" }, { value: "pessoas", label: "Pessoas" }, { value: "vales", label: "Vales" }]} />

      {aba === "pessoas" && (emps.length === 0 ? <EmptyState title="Ninguém na equipe ainda" description="Cadastre a primeira pessoa." /> : (
        <Card className="overflow-hidden"><TableShell minWidth={560}>
          <thead><tr><Th>Nome</Th><Th>Função</Th><Th>Recebe</Th><Th align="right">Valor</Th><Th>{""}</Th></tr></thead>
          <tbody>{emps.map((e) => (
            <tr key={e.id} className={trClass}>
              <td className={tdClass}>{e.name}{!e.active && <Badge tone="neutral">Inativo</Badge>}</td>
              <td className={tdClass}>{e.role ?? "—"}</td>
              <td className={tdClass}>{PAY_TYPE_LABEL[e.payType]}{e.commissionPct > 0 ? ` + ${e.commissionPct}%` : ""}</td>
              <td className={`${tdClass} text-right`}>{e.payType === "commission" ? "—" : brl(e.amountCents)}</td>
              <td className={`${tdClass} text-right`}>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" href={`/meu-painel?pessoa=${e.id}`}>Painel</Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditando(e)}>Editar</Button>
                </div>
              </td>
            </tr>))}
          </tbody></TableShell></Card>))}

      {aba === "vales" && (
        <>
          <Button variant="secondary" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} disabled={ativos.length === 0} onClick={() => setVale(true)}>Lançar vale ou desconto</Button>
          {advances.length === 0 ? <EmptyState title="Nenhum vale" description="Vales e descontos lançados aparecem aqui." /> : (
            <Card className="overflow-hidden"><TableShell minWidth={520}>
              <thead><tr><Th>Data</Th><Th>Pessoa</Th><Th>Tipo</Th><Th>Motivo</Th><Th align="right">Valor</Th><Th>Situação</Th></tr></thead>
              <tbody>{advances.map((a) => (
                <tr key={a.id} className={trClass}>
                  <td className={tdClass}>{formatDate(a.occurredOn)}</td><td className={tdClass}>{nome(a.employeeId)}</td>
                  <td className={tdClass}>{a.kind === "advance" ? "Vale" : "Desconto"}</td><td className={tdClass}>{a.note ?? ""}</td>
                  <td className={`${tdClass} text-right`}>{brl(a.amountCents)}</td>
                  <td className={tdClass}>{a.paymentId ? <Badge tone="sucesso">Abatido</Badge> : <Badge tone="aviso">Em aberto</Badge>}</td>
                </tr>))}
              </tbody></TableShell></Card>)}
        </>
      )}

      {aba === "folha" && (
        <>
          <Field label="Mês" htmlFor="eq-mes"><Input id="eq-mes" type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} /></Field>
          <p className="text-[14px] text-ink-soft">Pagamentos de {periodLabel(period)}. O pagamento é feito por você, fora do Evo; aqui você só marca como pago.</p>
          {ativos.length === 0 ? <EmptyState title="Ninguém na equipe ainda" description="Cadastre a primeira pessoa na aba Pessoas." /> : (
            <Card className="overflow-hidden"><TableShell minWidth={720}>
              <thead><tr><Th>Pessoa</Th><Th>Vence</Th><Th align="right">Comissão</Th><Th align="right">Vales</Th><Th align="right">Total</Th><Th>Situação</Th><Th>{""}</Th></tr></thead>
              <tbody>{ativos.map((e) => {
                const p = pays.find((x) => x.employeeId === e.id);
                return (
                  <tr key={e.id} className={trClass}>
                    <td className={tdClass}>{e.name}</td>
                    <td className={tdClass}>{formatDate(p?.dueDate ?? payrollDueDate(period, e.payDay))}</td>
                    <td className={`${tdClass} text-right`}>{p ? brl(p.commissionCents) : "—"}</td>
                    <td className={`${tdClass} text-right`}>{p ? brl(p.advancesCents + p.discountsCents) : "—"}</td>
                    <td className={`${tdClass} text-right`}>{p ? brl(p.totalCents) : "—"}</td>
                    <td className={tdClass}>{p ? (() => {
                      const s = payrollShownStatus(p.status, p.dueDate, isoDay());
                      return <Badge tone={s === "paid" ? "sucesso" : s === "late" ? "erro" : "indigo"}>{PAYROLL_SHOWN_LABEL[s]}</Badge>;
                    })() : <Badge tone="neutral">Não preparado</Badge>}</td>
                    <td className={`${tdClass} flex flex-wrap justify-end gap-2`}>
                      {(!p || p.status === "scheduled") && (
                        <>
                          {e.payType === "daily" && <Input aria-label={`Dias de ${e.name}`} className="w-20" inputMode="numeric" placeholder="Dias" value={dias[e.id] ?? ""} onChange={(ev) => setDias((d) => ({ ...d, [e.id]: ev.target.value }))} />}
                          <Button size="sm" variant="secondary" loading={prepare.isPending} onClick={() => preparar(e)}>{p ? "Recalcular" : "Calcular"}</Button>
                        </>
                      )}
                      {p?.status === "scheduled" && (
                        <>
                          <Button size="sm" variant="primary" icon={<Check className="h-3.5 w-3.5" strokeWidth={2} />} loading={pagar.isPending} onClick={() => pagar.mutate(p.id, { onSuccess: () => toast.success("Marcado como pago"), onError: (er) => toast.error(er.message) })}>Marcar como pago</Button>
                          <Button size="sm" variant="ghost" onClick={() => cancelar.mutate(p.id, { onError: (er) => toast.error(er.message) })}>Cancelar</Button>
                        </>
                      )}
                      {p?.status === "paid" && (
                        <>
                          <Button size="sm" variant="secondary" href={receiptPayrollUrl(baseUrl, p.publicCode)} external icon={<Receipt className="h-3.5 w-3.5" strokeWidth={1.75} />}>Recibo</Button>
                          <Button size="sm" variant="secondary" external icon={<MessageCircle className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            href={whatsappLink(e.phone, `Olá, ${e.name.split(" ")[0]}! Segue seu recibo de ${periodLabel(period)}: ${receiptPayrollUrl(baseUrl, p.publicCode)}`) ?? "#"}>WhatsApp</Button>
                        </>
                      )}
                    </td>
                  </tr>);
              })}</tbody></TableShell></Card>)}
        </>
      )}

      <EmployeeModal key={editando === null ? "x" : editando === "novo" ? "novo" : editando.id} emp={editando === "novo" ? null : editando} open={editando !== null} onClose={() => setEditando(null)} />
      <AdvanceModal key={`v${vale}`} emps={ativos} open={vale} onClose={() => setVale(false)} />
    </div>
  );
}
