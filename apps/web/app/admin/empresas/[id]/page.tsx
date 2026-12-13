"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BarChart3, Boxes, Building2, History, Users } from "lucide-react";
import { toast } from "sonner";
import { MODULES, SEGMENTS, activeDependents, formatDate, formatDateTime, formatDocument, mascararTelefone, missingDependencies, type ModuleKey } from "@evo/core";
import { ACTION_LABEL, useAdminCompany, useAdminLog, useAdminSetModule } from "@/lib/admin";
import { brl, cn, relativeDays } from "@/lib/format";
import { Badge, Card, CardHeader, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { LoadError } from "@/components/ui/LoadError";
import { SubscriptionCard } from "@/components/features/admin/SubscriptionCard";

/** Ficha de uma conta para suporte. Abrir a ficha e mudar módulo ficam no registro de acesso. */
export default function AdminEmpresa() {
  const { id } = useParams<{ id: string }>();
  const { data: c, isLoading, error, refetch } = useAdminCompany(id);
  const log = useAdminLog(id);
  const setModule = useAdminSetModule(id);

  if (isLoading) return <PageSkeleton />;
  if (error || !c) return <LoadError message={error?.message} onRetry={() => void refetch()} />;

  const toggle = (key: ModuleKey, enabled: boolean) =>
    setModule.mutate(
      { key, enabled },
      {
        onSuccess: () => toast.success(enabled ? "Módulo ligado" : "Módulo desligado"),
        onError: (e) => toast.error(e.message),
      },
    );

  const dono = c.members.find((m) => m.role === "owner");
  const n = c.counts;

  return (
    <div className="space-y-5">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-[14px] text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Contas
      </Link>
      <PageHeader tag={<SectionTag>Conta</SectionTag>} first={c.name} second={`Cliente desde ${formatDate(c.created_at)}`} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <CardHeader icon={<Building2 className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Dados" />
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
            <dt className="text-ink-soft">CPF/CNPJ</dt>
            <dd>{c.document ? formatDocument(c.document) : "—"}</dd>
            <dt className="text-ink-soft">Segmento</dt>
            <dd>{SEGMENTS.find((s) => s.value === c.segment)?.label ?? "—"}</dd>
            <dt className="text-ink-soft">Telefone</dt>
            <dd>{c.phone ? mascararTelefone(c.phone) : "—"}</dd>
            <dt className="text-ink-soft">E-mail</dt>
            <dd>{c.email ?? "—"}</dd>
            <dt className="text-ink-soft">Dono</dt>
            <dd>{dono ? `${dono.name ?? ""} ${dono.email}`.trim() : "—"}</dd>
            <dt className="text-ink-soft">Início guiado</dt>
            <dd>{c.onboarded_at ? `Concluído em ${formatDate(c.onboarded_at)}` : "Não concluído"}</dd>
            <dt className="text-ink-soft">Venda sem estoque</dt>
            <dd>{c.stock_policy === "block" ? "Bloqueia" : "Avisa"}</dd>
          </dl>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader icon={<BarChart3 className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Uso" />
          <dl className="mt-4 grid grid-cols-2 gap-4">
            {[
              ["Produtos", String(n.products)],
              ["Clientes", String(n.customers)],
              ["Vendas", String(n.sales)],
              ["Vendas em 30 dias", String(n.sales_30d)],
              ["Faturado em 30 dias", brl(n.revenue_30d_cents)],
              ["Última venda", n.last_sale_at ? relativeDays(n.last_sale_at) : "Nunca"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="t-caption text-ink-soft">{k}</dt>
                <dd className="t-data text-[18px] text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader icon={<Users className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Usuários" subtitle={c.pending_invites ? `${c.pending_invites} convite(s) esperando resposta` : undefined} />
          <ul className="mt-4 divide-y divide-indigo/10">
            {c.members.map((m) => (
              <li key={m.email} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-ink">{m.name || m.email}</p>
                  <p className="t-caption truncate text-ink-soft">
                    {m.email} · último acesso {m.last_sign_in_at ? formatDateTime(m.last_sign_in_at) : "nunca"}
                  </p>
                </div>
                <Badge tone={m.role === "owner" ? "indigo" : "neutral"}>{m.role === "owner" ? "Dono" : "Funcionário"}</Badge>
                {!m.active && <Badge tone="aviso">Inativo</Badge>}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader icon={<Boxes className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Módulos" subtitle="Mesmas dependências que o dono vê. Cada mudança fica no registro." />
          <ul aria-label="Módulos da conta" className="mt-4 divide-y divide-indigo/10">
            {MODULES.map((m) => {
              const on = c.modules.includes(m.key);
              const falta = on ? [] : missingDependencies(m.key, c.modules as ModuleKey[]);
              const usam = on ? activeDependents(m.key, c.modules as ModuleKey[]) : [];
              const bloqueado = falta.length > 0 || usam.length > 0;
              return (
                <li key={m.key} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{m.label}</p>
                    {bloqueado && <p className="t-caption text-ink-soft">{falta.length ? `Precisa de: ${falta.map((f) => f.label).join(", ")}` : `Em uso por: ${usam.map((d) => d.label).join(", ")}`}</p>}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${m.label}: ${on ? "ligado" : "desligado"}`}
                    disabled={bloqueado || setModule.isPending}
                    onClick={() => toggle(m.key, !on)}
                    className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-45", on ? "bg-indigo" : "bg-indigo/25")}
                  >
                    <span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]", on ? "left-[22px]" : "left-0.5")} />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <SubscriptionCard id={id} />

      <Card className="p-5 sm:p-6">
        <CardHeader icon={<History className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Acessos da equipe Evo a esta conta" />
        <ul className="mt-4 space-y-1.5 text-[14px]">
          {(log.data ?? []).slice(0, 30).map((l) => (
            <li key={l.id} className="flex flex-wrap gap-x-2 text-ink-soft">
              <span className="t-data">{formatDateTime(l.createdAt)}</span>
              <span className="text-ink">{l.adminEmail ?? "—"}</span>
              <span>
                {ACTION_LABEL[l.action]}
                {l.action === "set_module" ? `: ${String(l.detail.module)} ${l.detail.enabled ? "ligado" : "desligado"}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
