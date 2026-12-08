"use client";

import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { auditText } from "@evo/core";
import { useAuditEntries, usePermissions } from "@evo/data";
import { dateTimeBR } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

export default function AuditPage() {
  const { isOwner } = usePermissions();
  const [before, setBefore] = useState<number[]>([]);
  const cursor = before[before.length - 1];
  const { data = [], isLoading, isError, error, refetch } = useAuditEntries(cursor, 50);

  if (!isOwner) {
    return (
      <EmptyState illustration="people" title="Só o dono vê o registro" description="Peça ao dono da empresa para abrir esta tela." action={<Button variant="secondary" href="/configuracoes">Voltar</Button>} />
    );
  }
  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-5">
      <Link href="/configuracoes" className="inline-flex items-center gap-1.5 rounded-ctl text-[14px] text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} /> Configurações
      </Link>
      <PageHeader tag={<SectionTag>Registro</SectionTag>} first="Registro de alterações." second="Quem mexeu em quê, e quando." />
      <Card className="overflow-hidden">
        {data.length === 0 ? (
          <EmptyState illustration="receipt" title="Nada registrado ainda" description="Cancelamentos, ajustes de estoque, mudanças de preço e de permissões aparecem aqui." />
        ) : (
          <TableShell minWidth={640}>
            <thead>
              <tr className="border-b border-[var(--line-light)]">
                <Th className="pl-5">Quando</Th>
                <Th>Quem</Th>
                <Th className="pr-5">O que mudou</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.id} className={trClass}>
                  <td className={`${tdClass} t-data whitespace-nowrap pl-5 text-[13px] text-ink-soft`}>{dateTimeBR(e.createdAt)}</td>
                  <td className={`${tdClass} whitespace-nowrap text-ink`}>{e.userName}</td>
                  <td className={`${tdClass} pr-5 text-ink`}>{auditText(e)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
        {(before.length > 0 || data.length === 50) && (
          <div className="flex justify-between gap-2 border-t border-[var(--line-light)] p-4">
            <Button variant="secondary" size="sm" disabled={before.length === 0} onClick={() => setBefore((b) => b.slice(0, -1))}>
              Mais recentes
            </Button>
            <Button variant="secondary" size="sm" disabled={data.length < 50} onClick={() => setBefore((b) => [...b, data[data.length - 1]!.id])}>
              Mais antigas
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
