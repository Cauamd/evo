"use client";

import { Suspense, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BellRing, CalendarDays, Eye, EyeOff, FileText, HandCoins, LayoutDashboard, List, MessageCircle, Pencil, Plus, UserCheck, UserPlus, UserX } from "lucide-react";
import { toast } from "sonner";
import { PROFILE_LABEL, computePayroll, formatDate, isoDay, payrollDueDate, periodLabel, periodOf, receiptPayrollUrl, whatsappLink, type PayType, type PayrollStatus } from "@evo/core";
import { useAddAdvance, useCancelPayroll, useCompany, useEmployees, useMarkPayrollPaid, usePayrollAdvances, usePayrollHistory, usePreparePayroll, useSaveEmployee, useSellerSales, useTeam, type Employee, type PayrollPayment } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { brl as money, cn, firstName, maskCPF } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input, Select } from "@/components/ui/Field";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { Avatar, Badge, Callout, Card, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { FilterChips } from "@/components/ui/Table";
import { EmployeeForm } from "@/components/features/team/EmployeeForm";
import { AccessTab, AuditTab } from "@/components/features/team/AccessTab";

const STATUS_LABEL: Record<PayrollStatus, string> = { scheduled: "Agendado", paid: "Pago", canceled: "Cancelado" };
const STATUS_TONE: Record<PayrollStatus, "info" | "sucesso" | "neutral"> = { scheduled: "info", paid: "sucesso", canceled: "neutral" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PAY_TYPE: Record<PayType, string> = { monthly: "Fixo mensal", daily: "Diária", commission: "Comissão" };
const EMPTY: never[] = [];

/** Mostra só o começo e o fim: 123.•••.•••-09 */
const maskCPFView = (cpf: string) => (cpf.length === 11 ? `${cpf.slice(0, 3)}.•••.•••-${cpf.slice(9)}` : "•••");
/** Esconde o meio da chave Pix: an••••@gmail.com */
function maskPixView(key: string) {
  const k = key.trim();
  if (k.includes("@")) {
    const [u, dom] = k.split("@");
    return `${u.slice(0, 2)}••••@${dom}`;
  }
  return k.length <= 6 ? "••••" : `${k.slice(0, 3)}••••${k.slice(-4)}`;
}

/** Quem recebe hoje ou amanhã e ainda não tem pagamento preparado no mês */
function paymentReminders(employees: Employee[], payments: PayrollPayment[]) {
  const out: { employee: Employee; when: "hoje" | "amanhã"; period: string }[] = [];
  for (const [when, offset] of [["hoje", 0], ["amanhã", 1]] as const) {
    const day = isoDay(new Date(Date.now() + offset * 86_400_000));
    const period = periodOf(day);
    for (const e of employees) {
      if (!e.active || payrollDueDate(period, e.payDay) !== day) continue;
      if (payments.some((p) => p.employeeId === e.id && p.period === period && p.status !== "canceled")) continue;
      out.push({ employee: e, when, period });
    }
  }
  return out;
}

/* ───────────── Preparar pagamento ───────────── */
function PrepareModal({ open, onClose, employeeId, period }: { open: boolean; onClose: () => void; employeeId?: string; period?: string }) {
  const { data: all = EMPTY } = useEmployees();
  const employees = all.filter((e) => e.active);
  const { data: advances = EMPTY } = usePayrollAdvances();
  const prepare = usePreparePayroll();
  const [eid, setEid] = useState(employeeId ?? "");
  const [per, setPer] = useState(period ?? periodOf(isoDay()));
  const [days, setDays] = useState(22);
  const [error, setError] = useState("");
  const e = employees.find((x) => x.id === eid) ?? employees[0];
  const { data: sold } = useSellerSales(per);
  // Prévia com a mesma conta do banco; quem grava o valor é o prepare_payroll_payment.
  const periodEnd = payrollDueDate(per, 31);
  const pending = advances.filter((a) => a.employeeId === e?.id && !a.paymentId && a.occurredOn <= periodEnd);
  const sum = (kind: "advance" | "discount") => pending.filter((a) => a.kind === kind).reduce((s, a) => s + a.amountCents, 0);
  const sales = e ? (sold?.get(e.id) ?? 0) : 0;
  const b = e ? computePayroll({ payType: e.payType, amountCents: e.amountCents, commissionPct: e.commissionPct, days, salesCents: sales, advancesCents: sum("advance"), discountsCents: sum("discount") }) : null;
  const save = async () => {
    if (!e || !b) return;
    try {
      await prepare.mutateAsync({ employeeId: e.id, period: per, days: e.payType === "daily" ? days : undefined });
      toast.success(`Pagamento de ${firstName(e.name)} na agenda`, { description: `${money(b.totalCents)} para ${formatDate(payrollDueDate(per, e.payDay))}` });
      onClose();
    } catch (err) {
      setError(errorText(err));
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Preparar pagamento"
      description="Eu somo salário ou diárias, comissão do mês e tiro vales e descontos em aberto."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => void save()} loading={prepare.isPending} disabled={!b}>
            Colocar na agenda
          </Button>
        </>
      }
    >
      {employees.length === 0 ? (
        <p className="text-[14px] text-ink-soft">Cadastre um funcionário ativo primeiro.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Funcionário" htmlFor="pp-emp">
              <Select id="pp-emp" value={e?.id ?? ""} onChange={(ev) => setEid(ev.target.value)} data-autofocus>
                {employees.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Mês de referência" htmlFor="pp-period">
              <Input id="pp-period" type="month" className="t-data" value={per} onChange={(ev) => ev.target.value && setPer(ev.target.value)} />
            </Field>
            {e?.payType === "daily" && (
              <Field label="Dias trabalhados" htmlFor="pp-days" hint={`${money(e.amountCents)} por dia`}>
                <Input id="pp-days" type="number" min={0} max={31} step={1} className="t-data" value={days} onChange={(ev) => setDays(Number(ev.target.value))} />
              </Field>
            )}
          </div>
          {b && (
            <dl className="divide-y divide-[var(--line-light)] rounded-[14px] border border-[var(--line-light)] bg-white text-[14px]">
              {[
                [e?.payType === "daily" ? `Diárias (${days || 0})` : e?.payType === "monthly" ? "Salário" : "Base", b.baseCents, 1],
                [`Comissão (${e?.commissionPct ?? 0}% de ${money(sales)})`, b.commissionCents, 1],
                ["Vales em aberto", b.advancesCents, -1],
                ["Descontos", b.discountsCents, -1],
              ].map(([k, v, sign]) => (
                <div key={k as string} className="flex justify-between gap-3 px-4 py-2.5">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className={cn("t-data", (sign as number) < 0 && (v as number) > 0 ? "text-erro-ink" : "text-ink")}>
                    {(sign as number) < 0 && (v as number) > 0 ? "−" : ""}
                    {money(v as number)}
                  </dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 bg-lav-clara/60 px-4 py-3">
                <dt className="font-medium text-ink">A pagar</dt>
                <dd className="t-data text-[18px] text-ink">{money(b.totalCents)}</dd>
              </div>
            </dl>
          )}
          {error && (
            <p role="alert" className="t-caption animate-shake text-erro-ink">
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ───────────── Calendário do mês ───────────── */
function MonthCalendar({ payments, nameOf }: { payments: PayrollPayment[]; nameOf: (id: string) => string }) {
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const y = cursor.getFullYear();
  const m = cursor.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const byDay = (d: number) => payments.filter((p) => p.dueDate === `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` && p.status !== "canceled");
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <Button size="sm" variant="ghost" onClick={() => setCursor(new Date(y, m - 1, 1))} aria-label="Mês anterior">
          ‹
        </Button>
        <p className="t-h6 capitalize text-ink">{cursor.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>
        <Button size="sm" variant="ghost" onClick={() => setCursor(new Date(y, m + 1, 1))} aria-label="Próximo mês">
          ›
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-ink-soft" aria-hidden>
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const ps = byDay(d);
          const today = d === now.getDate() && m === now.getMonth() && y === now.getFullYear();
          return (
            <div key={i} className={cn("min-h-[64px] rounded-[10px] border p-1.5 text-left", today ? "border-indigo" : "border-[var(--line-light)]", ps.length ? "bg-white" : "bg-white/50")}>
              <span className={cn("t-data text-[12px]", today ? "font-semibold text-indigo" : "text-ink-soft")}>{d}</span>
              {ps.map((p) => (
                <span key={p.id} className="mt-0.5 block truncate rounded-[6px] px-1 text-[11px] leading-4" title={`${nameOf(p.employeeId)} · ${money(p.totalCents)} · ${STATUS_LABEL[p.status]}`}>
                  <Badge tone={STATUS_TONE[p.status]} className="max-w-full truncate px-1 text-[10px]">
                    {firstName(nameOf(p.employeeId))}
                  </Badge>
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── Agenda ───────────── */
function Agenda({ onPrepare, payments, employees }: { onPrepare: () => void; payments: PayrollPayment[]; employees: Employee[] }) {
  const { active } = useCompany();
  const markPaid = useMarkPayrollPaid();
  const cancel = useCancelPayroll();
  const [view, setView] = useState<"lista" | "calendario">("lista");
  const [status, setStatus] = useState<"todos" | PayrollStatus>("todos");
  const [toCancel, setToCancel] = useState<PayrollPayment | null>(null);
  const reduce = useReducedMotion();
  const shown = payments.filter((p) => status === "todos" || p.status === status);
  const count = (s: PayrollStatus) => payments.filter((p) => p.status === s).length;
  const person = (id: string) => employees.find((e) => e.id === id);
  const nameOf = (id: string) => person(id)?.name ?? "Funcionário";
  const receipt = (p: PayrollPayment) => receiptPayrollUrl(window.location.origin, p.publicCode);

  if (!payments.length) {
    return (
      <EmptyState
        illustration="receipt"
        title="Nenhum pagamento na agenda"
        description="Prepare o pagamento do mês: eu calculo salário, comissão e vales."
        action={
          <Button variant="primary" onClick={onPrepare} icon={<Plus className="h-4 w-4" strokeWidth={2} />}>
            Preparar pagamento
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterChips
          label="Status"
          value={status}
          onChange={setStatus}
          items={[
            { value: "todos", label: "Todos", count: payments.length },
            { value: "scheduled", label: "Agendados", count: count("scheduled") },
            { value: "paid", label: "Pagos", count: count("paid") },
            { value: "canceled", label: "Cancelados", count: count("canceled") },
          ]}
        />
        <Tabs
          id="agenda-view"
          value={view}
          onChange={setView}
          items={[
            { value: "lista", label: <span className="inline-flex items-center gap-1.5"><List className="h-4 w-4" aria-hidden /> Lista</span> },
            { value: "calendario", label: <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" aria-hidden /> Calendário</span> },
          ]}
        />
      </div>

      {view === "calendario" ? (
        <MonthCalendar payments={payments} nameOf={nameOf} />
      ) : shown.length === 0 ? (
        <EmptyState illustration="search" title="Nenhum pagamento com esse status" className="py-8" />
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {shown.map((p) => (
              <motion.li key={p.id} layout={!reduce} initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-3 rounded-[16px] border border-[var(--line-light)] bg-white p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={nameOf(p.employeeId)} size={38} />
                  <div className="min-w-0">
                    <p className="truncate text-ink">{nameOf(p.employeeId)}</p>
                    <p className="t-caption text-ink-soft">
                      {cap(periodLabel(p.period))} · vence {formatDate(p.dueDate)}
                      {p.commissionCents > 0 && ` · comissão ${money(p.commissionCents)}`}
                    </p>
                    {p.advancesCents + p.discountsCents > 0 && <p className="t-caption text-ink-soft">Vales e descontos: −{money(p.advancesCents + p.discountsCents)}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="t-data text-[16px] text-ink">{money(p.totalCents)}</span>
                  <Badge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                  {p.status === "scheduled" && (
                    <>
                      <Button size="sm" variant="secondary" loading={markPaid.isPending && markPaid.variables === p.id} onClick={() => markPaid.mutate(p.id, { onSuccess: () => toast.success("Marcado como pago", { description: "O recibo já está disponível." }), onError: (e) => toast.error(errorText(e)) })}>
                        Marcar como pago
                      </Button>
                      <Button size="sm" variant="ghost" className="hover:text-erro-ink" onClick={() => setToCancel(p)}>
                        Cancelar
                      </Button>
                    </>
                  )}
                  {p.status === "paid" && (
                    <>
                      <Button size="sm" variant="secondary" href={receipt(p)} external icon={<FileText className="h-4 w-4" strokeWidth={1.75} />}>
                        Recibo
                      </Button>
                      {person(p.employeeId)?.phone && (
                        <Button
                          size="sm"
                          variant="ghost"
                          external
                          icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}
                          href={whatsappLink(person(p.employeeId)!.phone, `Olá, ${firstName(nameOf(p.employeeId))}! Segue seu recibo de ${periodLabel(p.period)}: ${receipt(p)}${active ? ` (${active.name})` : ""}`) ?? "#"}
                        >
                          WhatsApp
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <ConfirmDialog
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        onConfirm={() => {
          if (toCancel) cancel.mutate(toCancel.id, { onSuccess: () => toast("Pagamento cancelado", { description: "Os vales e descontos voltaram a ficar em aberto." }), onError: (e) => toast.error(errorText(e)) });
        }}
        title="Cancelar este pagamento?"
        description={toCancel ? `${nameOf(toCancel.employeeId)} · ${money(toCancel.totalCents)}` : undefined}
        confirmLabel="Cancelar pagamento"
      />
    </div>
  );
}

/* ───────────── Funcionários ───────────── */
function Secret({ value, mask, label }: { value: string; mask: (v: string) => string; label: string }) {
  const [show, setShow] = useState(false);
  if (!value) return <span className="text-ink-soft">—</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="t-data text-[13px]">{show ? (label === "CPF" ? maskCPF(value) : value) : mask(value)}</span>
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? `Esconder ${label}` : `Mostrar ${label}`} aria-pressed={show} className="rounded-[6px] p-1 text-ink-soft hover:bg-indigo/[0.07] hover:text-ink">
        {show ? <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} /> : <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
      </button>
    </span>
  );
}

function People({ employees, onEdit, onNew }: { employees: Employee[]; onEdit: (e: Employee) => void; onNew: () => void }) {
  const { active } = useCompany();
  const { data: team } = useTeam(active?.id ?? null);
  const { data: sold } = useSellerSales(periodOf(isoDay()));
  const save = useSaveEmployee();
  const [toDeactivate, setToDeactivate] = useState<Employee | null>(null);
  const setActive = (e: Employee, on: boolean) =>
    save.mutate(
      { id: e.id, values: { name: e.name, role: e.role ?? "", cpf: e.cpf ?? "", phone: e.phone ?? "", pixKey: e.pixKey ?? "", payType: e.payType, amountCents: e.amountCents, commissionPct: e.commissionPct, payDay: e.payDay, active: on } },
      { onSuccess: () => toast(on ? "Funcionário reativado" : "Funcionário desativado", { description: e.name }), onError: (err) => toast.error(errorText(err)) },
    );
  if (!employees.length) {
    return (
      <EmptyState
        illustration="people"
        title="Ninguém cadastrado ainda"
        description="Cadastre quem trabalha com você para organizar salário, comissão e dia de pagar."
        action={
          <Button variant="primary" onClick={onNew} icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}>
            Cadastrar funcionário
          </Button>
        }
      />
    );
  }
  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2">
        {employees.map((e) => {
          const salesTotal = sold?.get(e.id) ?? 0;
          const c = e.commissionPct > 0 ? { salesTotal, commission: Math.round((salesTotal * e.commissionPct) / 100) } : null;
          const m = team?.members.find((x) => x.userId === e.userId);
          return (
            <li key={e.id} className={cn("rounded-[18px] border border-[var(--line-light)] bg-white p-4", !e.active && "opacity-60")}>
              <div className="flex items-start gap-3">
                <Avatar name={e.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-ink">{e.name}</p>
                  <p className="t-caption text-ink-soft">
                    {e.role && `${e.role} · `}
                    {PAY_TYPE[e.payType]}
                    {e.payType !== "commission" && ` ${money(e.amountCents)}${e.payType === "daily" ? "/dia" : ""}`} · dia {e.payDay}
                  </p>
                  {m ? (
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
                      <span className="t-data min-w-0 truncate text-ink">{m.email}</span> · {m.role === "owner" ? "Dono" : PROFILE_LABEL[m.profile]}
                      {m.blockedAt ? <Badge tone="erro">Acesso bloqueado</Badge> : <Badge tone="sucesso">Acesso ativo</Badge>}
                    </p>
                  ) : (
                    <p className="mt-1 text-[13px] text-ink-soft">Sem acesso ao sistema</p>
                  )}
                </div>
                {!e.active && <Badge tone="neutral">Inativo</Badge>}
                <Button size="icon-sm" variant="ghost" aria-label={`Editar ${e.name}`} onClick={() => onEdit(e)}>
                  <Pencil className="h-4 w-4" strokeWidth={1.75} />
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Painel de ${e.name}`} href={`/meu-painel?pessoa=${e.id}`}>
                  <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />
                </Button>
                {e.active ? (
                  <Button size="icon-sm" variant="ghost" aria-label={`Desativar ${e.name}`} className="hover:text-erro-ink" onClick={() => setToDeactivate(e)}>
                    <UserX className="h-4 w-4" strokeWidth={1.75} />
                  </Button>
                ) : (
                  <Button size="icon-sm" variant="ghost" aria-label={`Reativar ${e.name}`} onClick={() => setActive(e, true)}>
                    <UserCheck className="h-4 w-4" strokeWidth={1.75} />
                  </Button>
                )}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                <div>
                  <dt className="t-caption text-ink-soft">CPF</dt>
                  <dd>
                    <Secret value={e.cpf ?? ""} mask={maskCPFView} label="CPF" />
                  </dd>
                </div>
                <div>
                  <dt className="t-caption text-ink-soft">Chave Pix</dt>
                  <dd className="min-w-0 truncate">
                    <Secret value={e.pixKey ?? ""} mask={maskPixView} label="chave Pix" />
                  </dd>
                </div>
                {c && (
                  <div className="col-span-2 rounded-[10px] bg-lav-clara/60 px-3 py-2">
                    <dt className="t-caption text-ink-soft">Comissão no mês ({e.commissionPct}%)</dt>
                    <dd className="t-data text-ink">
                      {money(c.commission)} <span className="text-ink-soft">sobre {money(c.salesTotal)} vendidos</span>
                    </dd>
                  </div>
                )}
              </dl>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={!!toDeactivate}
        onClose={() => setToDeactivate(null)}
        onConfirm={() => toDeactivate && setActive(toDeactivate, false)}
        title={`Desativar ${toDeactivate?.name ?? ""}?`}
        description="Sai da agenda e dos lembretes. Os pagamentos e recibos antigos continuam guardados, e dá para reativar quando quiser."
        confirmLabel="Desativar"
      />
    </>
  );
}

/* ───────────── Vales e descontos ───────────── */
function Adjustments({ employees, payments }: { employees: Employee[]; payments: PayrollPayment[] }) {
  const { data: list = EMPTY } = usePayrollAdvances();
  const add = useAddAdvance();
  const [eid, setEid] = useState(employees.find((e) => e.active)?.id ?? "");
  const [type, setType] = useState<"advance" | "discount">("advance");
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const name = (id: string) => employees.find((e) => e.id === id)?.name ?? "Excluído";
  if (!employees.length) return <EmptyState illustration="people" title="Cadastre um funcionário primeiro" className="py-8" />;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <form
        className="space-y-3 rounded-[18px] border border-[var(--line-light)] bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!(amount > 0) || !eid) return;
          add.mutate(
            { employeeId: eid, kind: type, amountCents: amount, note },
            {
              onSuccess: () => {
                toast.success(type === "advance" ? "Vale registrado" : "Desconto registrado", { description: "Ele sai do próximo pagamento." });
                setAmount(0);
                setNote("");
              },
              onError: (err) => toast.error(errorText(err)),
            },
          );
        }}
      >
        <Field label="Funcionário" htmlFor="aj-emp">
          <Select id="aj-emp" value={eid} onChange={(e) => setEid(e.target.value)}>
            {employees.filter((e) => e.active).map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tipo" htmlFor="aj-type">
          <Select id="aj-type" value={type} onChange={(e) => setType(e.target.value as "advance" | "discount")}>
            <option value="advance">Vale / adiantamento</option>
            <option value="discount">Desconto</option>
          </Select>
        </Field>
        <Field label="Valor" htmlFor="aj-amount">
          <CentsInput id="aj-amount" value={amount} onChange={setAmount} />
        </Field>
        <Field label="Motivo" htmlFor="aj-note" optional>
          <Input id="aj-note" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: adiantamento do dia 15" />
        </Field>
        <Button type="submit" variant="primary" className="w-full" loading={add.isPending} disabled={!(amount > 0)} icon={<HandCoins className="h-4 w-4" strokeWidth={1.75} />}>
          Registrar
        </Button>
      </form>
      <div>
        <h3 className="t-h6 text-ink">Histórico</h3>
        {list.length === 0 ? (
          <p className="mt-2 text-[14px] text-ink-soft">Nenhum vale ou desconto ainda.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {list.map((a) => {
              const p = a.paymentId ? payments.find((x) => x.id === a.paymentId) : null;
              return (
                <li key={a.id} className="flex items-center gap-3 rounded-[14px] border border-[var(--line-light)] bg-white px-3.5 py-2.5">
                  <Badge tone={a.kind === "advance" ? "aviso" : "erro"}>{a.kind === "advance" ? "Vale" : "Desconto"}</Badge>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-ink">
                      {name(a.employeeId)}
                      {a.note && ` · ${a.note}`}
                    </span>
                    <span className="t-caption block text-ink-soft">
                      {formatDate(a.occurredOn)} · {p ? `abatido no pagamento de ${periodLabel(p.period)}` : a.paymentId ? "abatido" : "em aberto"}
                    </span>
                  </span>
                  <span className="t-data text-[14px] text-erro-ink">−{money(a.amountCents)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ───────────── Página ───────────── */
function TeamInner() {
  const { data: employees = EMPTY, isLoading, isError, error, refetch } = useEmployees();
  const { data: payments = EMPTY } = usePayrollHistory();
  const [novo, clearNovo] = useQueryParam("novo");
  const [aba] = useQueryParam("aba");
  const [tab, setTab] = useState<"agenda" | "pessoas" | "vales" | "acessos" | "auditoria">(novo ? "pessoas" : aba === "acessos" ? "acessos" : "agenda");
  const [form, setForm] = useState<{ employee: Employee | null; key: number } | null>(novo ? { employee: null, key: 0 } : null);
  const [prepare, setPrepare] = useState<{ employeeId?: string; period?: string; key: number } | null>(null);
  const reminders = paymentReminders(employees, payments);

  const openForm = (employee: Employee | null) => setForm({ employee, key: Date.now() });
  const closeForm = () => {
    setForm(null);
    if (novo) clearNovo();
  };

  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Equipe</SectionTag>}
        first="Minha equipe."
        second="Quem trabalha com você e quando pagar."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => openForm(null)}>
              Novo funcionário
            </Button>
            <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setPrepare({ key: Date.now() })} disabled={!employees.some((e) => e.active)}>
              Preparar pagamento
            </Button>
          </div>
        }
      />

      <Callout tone="info" title="Isto organiza e agenda pagamentos.">
        Não substitui folha, eSocial ou obrigações trabalhistas. Para isso, fale com o seu contador.
      </Callout>

      <AnimatePresence initial={false}>
        {reminders.map((r) => (
          <Callout
            key={`${r.employee.id}-${r.period}`}
            tone="aviso"
            title={`${r.when === "hoje" ? "Hoje" : "Amanhã"} é dia de pagar ${r.employee.name.split(" ")[0]}. Quer que eu prepare?`}
            action={
              <Button size="sm" variant="secondary" icon={<BellRing className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setPrepare({ employeeId: r.employee.id, period: r.period, key: Date.now() })}>
                Preparar agora
              </Button>
            }
          />
        ))}
      </AnimatePresence>

      <Card className="p-4 sm:p-5">
        <Tabs
          id="equipe"
          value={tab}
          onChange={setTab}
          className="mb-5 max-w-full overflow-x-auto"
          items={[
            { value: "agenda", label: <span className="whitespace-nowrap">Agenda</span> },
            { value: "pessoas", label: <span className="whitespace-nowrap">Funcionários ({employees.length})</span> },
            { value: "vales", label: <span className="whitespace-nowrap">Vales e descontos</span> },
            { value: "acessos", label: <span className="whitespace-nowrap">Acessos</span> },
            { value: "auditoria", label: <span className="whitespace-nowrap">Auditoria</span> },
          ]}
        />
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {tab === "agenda" && <Agenda payments={payments} employees={employees} onPrepare={() => setPrepare({ key: Date.now() })} />}
            {tab === "pessoas" && <People employees={employees} onEdit={openForm} onNew={() => openForm(null)} />}
            {tab === "vales" && <Adjustments employees={employees} payments={payments} />}
            {tab === "acessos" && <AccessTab onEditEmployee={openForm} />}
            {tab === "auditoria" && <AuditTab />}
          </motion.div>
        </AnimatePresence>
      </Card>

      <EmployeeForm key={form?.key ?? "closed"} open={!!form} onClose={closeForm} employee={form?.employee} />
      <PrepareModal key={prepare?.key ?? "prepare-closed"} open={!!prepare} onClose={() => setPrepare(null)} employeeId={prepare?.employeeId} period={prepare?.period} />
    </div>
  );
}

export default function TeamPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamInner />
    </Suspense>
  );
}
