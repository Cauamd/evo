"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, LockOpen, Mail, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { inviteStaffSchema, PROFILE_LABEL, ROLE_LABEL, type InviteStaffValues } from "@evo/core";
import { AuthError, useCancelInvite, useCompany, useInviteStaff, useRemoveMember, useSetMemberBlocked, useTeam, type TeamMember } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Badge, Card, CardHeader, ConfirmDialog, EmptyState, Skeleton } from "@/components/ui/primitives";
import { useAuth } from "@/lib/store/auth";
import { MemberAccessModal } from "./MemberAccessModal";

/** Equipe da empresa: só o dono vê. Convida por e-mail, define o acesso de cada um (ADR 0030), bloqueia e remove. */
export function TeamCard() {
  const { active } = useCompany();
  const isOwner = active?.role === "owner";
  const companyId = isOwner ? active.id : null;
  const team = useTeam(companyId);
  const invite = useInviteStaff(companyId);
  const cancel = useCancelInvite(companyId);
  const remove = useRemoveMember(companyId);
  const block = useSetMemberBlocked(companyId);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const me = useAuth((s) => s.session?.email);
  const [toRemove, setToRemove] = useState<{ userId: string; label: string } | null>(null);
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteStaffValues>({ resolver: zodResolver(inviteStaffSchema), defaultValues: { email: "" } });

  if (!isOwner) return null;

  const onSubmit = async (v: InviteStaffValues) => {
    setFormError("");
    try {
      const r = await invite.mutateAsync({ email: v.email.trim().toLowerCase(), redirectTo: `${window.location.origin}/nova-senha` });
      reset();
      toast.success(
        r.emailSent
          ? "Convite enviado por e-mail."
          : r.existingAccount
            ? "Convite criado. Essa pessoa já tem conta e vê o convite ao entrar."
            : "Convite criado, mas o e-mail não saiu. Avise a pessoa para entrar no Evo.",
      );
    } catch (e) {
      setFormError(e instanceof AuthError ? e.message : "Não deu para convidar agora. Tente de novo em instantes.");
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<Users className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Usuários e convites" subtitle={`Quem acessa ${active.name}. Cada funcionário vê só o que o perfil dele libera.`} />

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
        <div className="flex-1">
          <Field label="Convidar funcionário por e-mail" htmlFor="invite-email" error={errors.email?.message ?? formError}>
            <Input id="invite-email" type="email" autoComplete="off" placeholder="pessoa@email.com" invalid={!!errors.email || !!formError} {...register("email")} />
          </Field>
        </div>
        <Button type="submit" variant="primary" className="sm:mt-[26px]" loading={invite.isPending} icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}>
          Enviar convite
        </Button>
      </form>

      <div className="mt-6 space-y-5">
        {team.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : team.isError ? (
          <p role="alert" className="text-[14px] text-erro-ink">Não deu para carregar a equipe agora. Recarregue a página.</p>
        ) : (
          <>
            <ul aria-label="Membros" className="divide-y divide-indigo/10">
              {team.data?.members.map((m) => (
                <li key={m.userId} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{m.name || m.email}</p>
                    <p className="t-data truncate text-[13px] text-ink-soft">{m.email}</p>
                  </div>
                  {m.blockedAt && <Badge tone="erro">Acesso bloqueado</Badge>}
                  <Badge tone={m.role === "owner" ? "indigo" : "neutral"}>{m.role === "owner" ? ROLE_LABEL.owner : PROFILE_LABEL[m.profile]}</Badge>
                  {m.role !== "owner" && m.email !== me && (
                    <div className="flex flex-wrap gap-1">
                      <Button variant="secondary" size="sm" aria-label={`Acesso de ${m.name || m.email}`} icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setEditing(m)}>
                        Acesso
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${m.blockedAt ? "Liberar" : "Bloquear"} o acesso de ${m.name || m.email}`}
                        icon={m.blockedAt ? <LockOpen className="h-4 w-4" strokeWidth={1.75} /> : <Lock className="h-4 w-4" strokeWidth={1.75} />}
                        loading={block.isPending && block.variables?.userId === m.userId}
                        onClick={() =>
                          block.mutate(
                            { userId: m.userId, blocked: !m.blockedAt },
                            {
                              onSuccess: () => toast(m.blockedAt ? "Acesso liberado" : "Acesso bloqueado. A pessoa não vê mais nada da empresa."),
                              onError: () => toast.error("Não deu para mudar o acesso agora. Tente de novo."),
                            },
                          )
                        }
                      >
                        {m.blockedAt ? "Liberar" : "Bloquear"}
                      </Button>
                      <Button variant="ghost" size="sm" aria-label={`Remover ${m.name || m.email}`} icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setToRemove({ userId: m.userId, label: m.name || m.email })}>
                        Remover
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>

            <div>
              <h3 className="t-tag mb-2 text-ink-soft">Convites esperando resposta</h3>
              {team.data?.invites.length ? (
                <ul aria-label="Convites pendentes" className="divide-y divide-indigo/10">
                  {team.data.invites.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                      <Mail className="h-4 w-4 shrink-0 text-ink-soft" strokeWidth={1.75} aria-hidden />
                      <span className="t-data min-w-0 flex-1 truncate text-[14px]">{i.email}</span>
                      <Badge tone="aviso">Pendente</Badge>
                      <Button variant="ghost" size="sm" onClick={() => cancel.mutate(i.id, { onSuccess: () => toast("Convite cancelado") })}>
                        Cancelar
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState illustration="people" title="Nenhum convite pendente" description="Convide quem vai vender com você. A pessoa recebe um e-mail e entra na sua empresa." />
              )}
            </div>
          </>
        )}
      </div>

      <MemberAccessModal companyId={active.id} member={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={!!toRemove}
        onClose={() => setToRemove(null)}
        onConfirm={() => {
          if (toRemove) remove.mutate(toRemove.userId, { onSuccess: () => toast.success("Pessoa removida da equipe") });
        }}
        title={`Remover ${toRemove?.label ?? ""}?`}
        description="Ela deixa de acessar os dados da empresa. Vendas e cadastros feitos por ela continuam."
        impact="A pessoa precisa ser convidada de novo para voltar."
        confirmLabel="Remover"
      />
    </Card>
  );
}
