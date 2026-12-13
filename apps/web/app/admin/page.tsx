"use client";

import { useDeferredValue, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { SEGMENTS, formatDate, formatDocument } from "@evo/core";
import { useAdminCompanies } from "@/lib/admin";
import { relativeDays } from "@/lib/format";
import { Card, EmptyState, PageHeader, SectionTag, Skeleton } from "@/components/ui/primitives";
import { SearchInput, TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError } from "@/components/ui/LoadError";

const segmento = (v: string | null) => SEGMENTS.find((s) => s.value === v)?.label ?? "—";

/** Contas do Evo: busca por empresa, CPF/CNPJ ou e-mail do dono. Cada busca fica no registro. */
export default function AdminContas() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const busca = useDeferredValue(q.trim());
  const { data, isLoading, error, refetch } = useAdminCompanies(busca.length >= 2 ? busca : "");

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Admin</SectionTag>} first="Contas." second="Quem usa o Evo e como." />
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5">
          <SearchInput value={q} onChange={setQ} placeholder="Empresa, CPF/CNPJ ou e-mail do dono" className="sm:max-w-[420px]" />
        </div>
        {error ? (
          <div className="p-5">
            <LoadError message={error.message} onRetry={() => void refetch()} />
          </div>
        ) : isLoading ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : !data?.length ? (
          <EmptyState illustration="box" title="Nenhuma conta encontrada" description={busca ? "Tente outro nome, documento ou e-mail." : "Ainda não há empresas no Evo."} />
        ) : (
          <TableShell minWidth={960}>
            <thead>
              <tr>
                <Th className="pl-5">Empresa</Th>
                <Th>Dono</Th>
                <Th>Segmento</Th>
                <Th align="right">Usuários</Th>
                <Th align="right">Módulos</Th>
                <Th align="right">Vendas</Th>
                <Th>Última venda</Th>
                <Th className="pr-5">Criada</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className={trClass}>
                  <td className={`${tdClass} pl-5`}>
                    <button type="button" className="text-left font-medium text-ink hover:underline" aria-label={`Abrir ${c.name}`} onClick={() => router.push(`/admin/empresas/${c.id}`)}>
                      {c.name}
                    </button>
                    <span className="t-caption flex items-center gap-1 text-ink-soft">
                      {c.document ? formatDocument(c.document) : "Sem documento"}
                      {c.deletionScheduledFor && <span className="font-medium text-erro-ink">Exclusão em {formatDate(c.deletionScheduledFor)}</span>}
                      {c.onboarded && <CheckCircle2 className="h-3.5 w-3.5 text-sucesso-ink" aria-label="Início guiado concluído" />}
                    </span>
                  </td>
                  <td className={`${tdClass} text-[14px] text-ink-soft`}>{c.ownerEmail ?? "—"}</td>
                  <td className={`${tdClass} text-[14px]`}>{segmento(c.segment)}</td>
                  <td className={`${tdClass} t-data text-right`}>{c.members}</td>
                  <td className={`${tdClass} t-data text-right`}>{c.modules.length}</td>
                  <td className={`${tdClass} t-data text-right`}>{c.sales}</td>
                  <td className={`${tdClass} text-[14px] text-ink-soft`}>{c.lastSaleAt ? relativeDays(c.lastSaleAt) : "Nunca"}</td>
                  <td className={`${tdClass} pr-5 text-[14px] text-ink-soft`}>{formatDate(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>
    </div>
  );
}
