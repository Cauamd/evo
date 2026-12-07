"use client";

import Link from "next/link";
import { formatDateTime } from "@evo/core";
import { ACTION_LABEL, useAdminLog } from "@/lib/admin";
import { Card, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError } from "@/components/ui/LoadError";

/** Registro de acesso da equipe do Evo às contas (os 200 mais recentes). */
export default function AdminRegistro() {
  const { data, isLoading, error, refetch } = useAdminLog();
  if (isLoading) return <PageSkeleton />;
  if (error) return <LoadError message={error.message} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Admin</SectionTag>} first="Registro de acesso." second="Quem da equipe viu ou mudou o quê." />
      <Card className="overflow-hidden">
        {!data?.length ? (
          <EmptyState illustration="box" title="Nada registrado ainda" description="Buscas, fichas abertas e mudanças de módulo aparecem aqui." />
        ) : (
          <TableShell minWidth={720}>
            <thead>
              <tr>
                <Th className="pl-5">Quando</Th>
                <Th>Quem</Th>
                <Th>O quê</Th>
                <Th className="pr-5">Conta</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((l) => (
                <tr key={l.id} className={trClass}>
                  <td className={`${tdClass} t-data pl-5 text-[13px] text-ink-soft`}>{formatDateTime(l.createdAt)}</td>
                  <td className={`${tdClass} text-[14px]`}>{l.adminEmail ?? "—"}</td>
                  <td className={`${tdClass} text-[14px]`}>
                    {ACTION_LABEL[l.action]}
                    {l.action === "set_module" ? `: ${String(l.detail.module)} ${l.detail.enabled ? "ligado" : "desligado"}` : ""}
                    {l.action === "list_companies" && l.detail.search ? ` “${String(l.detail.search)}”` : ""}
                  </td>
                  <td className={`${tdClass} pr-5 text-[14px]`}>
                    {l.companyId ? (
                      <Link href={`/admin/empresas/${l.companyId}`} className="text-indigo hover:underline">
                        {l.companyName ?? "Conta"}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>
    </div>
  );
}
