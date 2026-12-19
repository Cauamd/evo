"use client";

import { useMemo, useState } from "react";
import { KeyRound, Mail, ShieldCheck, UserCog, UserPlus, UserX } from "lucide-react";
import { toast } from "sonner";
import { PROFILE_LABEL, auditText, canSpecial, inviteStaffSchema, planById } from "@evo/core";
import { useAuditEntries, useAuth as useAuthApi, useCancelInvite, useCompany, useEmployees, useFeature, useInviteStaff, usePlan, useRemoveMember, useSetMemberBlocked, useTeam, type Employee, type TeamMember } from "@evo/data";
import { cn, dateTimeBR, firstName } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input } from "@/components/ui/Field";
import { Avatar, Badge, ConfirmDialog, EmptyState, Skeleton } from "@/components/ui/primitives";
import { FilterChips } from "@/components/ui/Table";
import { errorText } from "@/components/ui/LoadError";
import { FeatureGate, useLockModal } from "@/components/layout/LockedModuleModal";
import { MemberAccessModal } from "./MemberAccessModal";

function InviteModal({ companyId, name, onClose }: { companyId: string; name: string | null; onClose: () => void }) {
  const invite = useInviteStaff(companyId);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const send = async () => {
    const v = inviteStaffSchema.safeParse({ email });
    if (!v.success) return setError(v.error.issues[0]?.message ?? "Confira o e-mail.");
    try {
      const r = await invite.mutateAsync({ email: v.data.email.trim().toLowerCase(), redirectTo: `${window.location.origin}/nova-senha` });
      toast.success(r.emailSent ? "Convite enviado por e-mail." : r.existingAccount ? "Convite criado. Essa pessoa já tem conta e vê o convite ao entrar." : "Convite criado, mas o e-mail não saiu. Avise a pessoa para entrar no Evo.");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={name ? `Criar acesso para ${name}` : "Convidar pessoa"}
      description="A pessoa recebe um e-mail, cria a própria senha e entra como Vendedor. Depois você ajusta o perfil dela."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" loading={invite.isPending} onClick={() => void send()}>
            Enviar convite
          </Button>
        </>
      }
    >
      <Field label="E-mail" htmlFor="ac-email" error={error}>
        <Input id="ac-email" type="email" autoComplete="off" data-autofocus placeholder="pessoa@email.com" invalid={!!error} value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void send())} />
      </Field>
    </Modal>
  );
}

/** Quem entra no sistema e com qual perfil. O login é por convite de e-mail (ADR 0030). */
export function AccessTab({ onEditEmployee }: { onEditEmployee: (e: Employee) => void }) {
  const { active } = useCompany();
  const companyId = active?.id ?? null;
  const plan = usePlan();
  const unlimited = useFeature("usuarios-ilimitados");
  const { resetPassword } = useAuthApi();
  const { data: employees = [] } = useEmployees();
  const { data: team, isLoading } = useTeam(companyId);
  const block = useSetMemberBlocked(companyId);
  const removeMember = useRemoveMember(companyId);
  const cancelInvite = useCancelInvite(companyId);
  const openFeature = useLockModal((s) => s.openFeature);
  const [edit, setEdit] = useState<TeamMember | null>(null);
  const [remove, setRemove] = useState<TeamMember | null>(null);
  const [inviting, setInviting] = useState<{ name: string | null } | null>(null);

  if (!companyId) return null;
  if (isLoading) return <Skeleton className="h-40 w-full" />;

  const members = team?.members ?? [];
  const invites = team?.invites ?? [];
  const staff = members.filter((m) => m.role !== "owner");
  const limit = planById(plan).limits.users;
  const used = members.length + invites.length; // convite pendente já ocupa a vaga
  const full = limit !== null && used >= limit;
  const linked = new Set(employees.map((e) => e.userId).filter(Boolean));
  const rows: { key: string; name: string; employee: Employee | null; member: TeamMember | null }[] = [
    ...employees.map((e) => ({ key: e.id, name: e.name, employee: e, member: staff.find((m) => m.userId === e.userId) ?? null })),
    ...staff.filter((m) => !linked.has(m.userId)).map((m) => ({ key: m.userId, name: m.name || m.email, employee: null, member: m })),
  ];
  const tryInvite = (name: string | null) => (full ? openFeature("usuarios-ilimitados") : setInviting({ name }));

  return (
    <FeatureGate feature="perfis-acesso" title="Acessos da equipe com perfis">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-[14px] text-ink-soft">
          <ShieldCheck className="h-4 w-4 text-indigo" strokeWidth={1.75} aria-hidden />
          <span>
            Usuários: <span className="t-data text-ink">{used}</span> de {limit === null ? "ilimitados" : limit} (você incluído).
          </span>
          {unlimited && <Badge tone="lavanda">Ilimitados no seu plano</Badge>}
          <span className="flex-1" />
          <Button size="sm" variant="secondary" icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => tryInvite(null)}>
            Convidar por e-mail
          </Button>
        </div>

        {invites.length > 0 && (
          <section aria-labelledby="inv-h" className="rounded-[16px] border border-[var(--line-light)] bg-white p-4">
            <h3 id="inv-h" className="t-h6 flex items-center gap-2 text-ink">
              <Mail className="h-4 w-4 text-indigo" strokeWidth={1.75} aria-hidden /> Convites esperando resposta ({invites.length})
            </h3>
            <ul className="mt-3 divide-y divide-[var(--line-light)]">
              {invites.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <Avatar name={i.email} size={32} />
                  <span className="t-data min-w-0 flex-1 truncate text-[14px] text-ink">{i.email}</span>
                  <Badge tone="aviso">Pendente</Badge>
                  <Button size="sm" variant="secondary" onClick={() => cancelInvite.mutate(i.id, { onSuccess: () => toast("Convite cancelado"), onError: (e) => toast.error(errorText(e)) })}>
                    Cancelar
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {rows.length === 0 ? (
          <EmptyState illustration="people" title="Cadastre um funcionário primeiro" description="Depois é só convidar por e-mail: ele cria a própria senha." />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {rows.map(({ key, name, employee, member: m }) => (
              <li key={key} className="rounded-[16px] border border-[var(--line-light)] bg-white p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="t-h6 text-ink">{name}</p>
                    {m ? (
                      <p className="text-[13px] text-ink-soft [overflow-wrap:anywhere]">
                        <span className="t-data">{m.email}</span> · {PROFILE_LABEL[m.profile]}
                      </p>
                    ) : (
                      <p className="text-[13px] text-ink-soft">Ainda sem acesso ao sistema</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {employee && !employee.active && <Badge tone="neutral">Inativo</Badge>}
                      {m?.blockedAt && <Badge tone="erro">Acesso bloqueado</Badge>}
                      {m && !canSpecial(m.permissions, "see_costs") && <Badge tone="info">Não vê lucro</Badge>}
                      {m && !employee && <Badge tone="neutral">Sem ficha de funcionário</Badge>}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!m && employee && (
                    <>
                      <Button size="sm" variant="primary" icon={<UserCog className="h-4 w-4" strokeWidth={1.75} />} onClick={() => tryInvite(firstName(name))}>
                        Criar acesso
                      </Button>
                      {staff.some((x) => !linked.has(x.userId)) && (
                        <Button size="sm" variant="secondary" onClick={() => onEditEmployee(employee)}>
                          Ligar a um login
                        </Button>
                      )}
                    </>
                  )}
                  {m && (
                    <>
                      <Button size="sm" variant="secondary" icon={<UserCog className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setEdit(m)}>
                        Editar acesso
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<KeyRound className="h-4 w-4" strokeWidth={1.75} />}
                        onClick={() =>
                          void resetPassword(m.email, `${window.location.origin}/nova-senha`).then(
                            () => toast.success("E-mail enviado", { description: `${firstName(name)} recebe um link para criar uma senha nova.` }),
                            (e) => toast.error(errorText(e)),
                          )
                        }
                      >
                        Redefinir senha
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={block.isPending && block.variables?.userId === m.userId}
                        onClick={() => block.mutate({ userId: m.userId, blocked: !m.blockedAt }, { onSuccess: () => toast(m.blockedAt ? "Acesso desbloqueado" : "Acesso bloqueado. A pessoa não vê mais nada da empresa."), onError: (e) => toast.error(errorText(e)) })}
                      >
                        {m.blockedAt ? "Desbloquear" : "Bloquear"}
                      </Button>
                      <Button size="sm" variant="ghost" icon={<UserX className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setRemove(m)}>
                        Remover acesso
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <MemberAccessModal companyId={companyId} member={edit} onClose={() => setEdit(null)} />
      {inviting && <InviteModal companyId={companyId} name={inviting.name} onClose={() => setInviting(null)} />}
      <ConfirmDialog
        open={!!remove}
        onClose={() => setRemove(null)}
        onConfirm={() => {
          if (remove) removeMember.mutate(remove.userId, { onSuccess: () => toast("Acesso removido"), onError: (e) => toast.error(errorText(e)) });
        }}
        title={`Remover o acesso de ${firstName(remove?.name || remove?.email || "")}?`}
        description="O cadastro, os pagamentos e o histórico continuam. Só o login deixa de funcionar."
        confirmLabel="Remover acesso"
      />
    </FeatureGate>
  );
}

export function AuditTab() {
  const { data: audit = [], isLoading } = useAuditEntries(undefined, 200);
  const { active } = useCompany();
  const { data: team } = useTeam(active?.id ?? null);
  const owners = useMemo(() => new Set((team?.members ?? []).filter((m) => m.role === "owner").map((m) => m.userId)), [team]);
  const [who, setWho] = useState("todos");
  const people = useMemo(() => [...new Map(audit.filter((a) => a.userId).map((a) => [String(a.userId), a.userName])).entries()], [audit]);
  const rows = who === "todos" ? audit : audit.filter((a) => a.userId === who);
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips
          label="Filtrar por pessoa"
          value={who}
          onChange={setWho}
          items={[{ value: "todos", label: "Todos", count: audit.length }, ...people.map(([id, name]) => ({ value: id, label: owners.has(id) ? "Dono" : firstName(name ?? ""), count: audit.filter((a) => a.userId === id).length }))]}
        />
        <Button size="sm" variant="ghost" href="/auditoria">
          Ver registro completo
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState illustration="search" title="Nada registrado ainda" description="Cancelamentos, ajustes, mudanças de preço e de permissões da equipe aparecem aqui." className="py-8" />
      ) : (
        <ol className="relative space-y-1 border-l border-[var(--line-light)] pl-5">
          {rows.map((a) => (
            <li key={a.id} className="relative py-2">
              <span className={cn("absolute -left-[25px] top-3.5 h-2.5 w-2.5 rounded-full ring-4 ring-white", a.userId && owners.has(a.userId) ? "bg-indigo" : "bg-brand")} aria-hidden />
              <p className="text-[14px] text-ink">
                <span className="font-medium">{a.userName}</span> · {auditText(a)}
              </p>
              <p className="t-caption text-ink-soft">
                <time dateTime={a.createdAt}>{dateTimeBR(a.createdAt)}</time>
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
