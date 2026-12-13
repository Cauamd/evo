"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { EXPORT_KINDS, PLAN_LABEL, TRIAL_PLAN_LABEL, exportFileName, exportHeader, exportRows, formatDate, subscriptionBanner, type ExportKind } from "@evo/core";
import { useExportData, usePermissions, useSubscription } from "@evo/data";
import { brl, downloadCSV } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Badge, Card, CardHeader, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { LoadError, errorText } from "@/components/ui/LoadError";

const STATE_LABEL = {
  trial: "Teste grátis",
  trial_expired: "Teste vencido",
  active: "Em dia",
  grace: "Vencida, na tolerância",
  overdue: "Em atraso",
  canceled: "Cancelada",
} as const;

export default function SubscriptionPage() {
  const { data: s, isLoading, isError, error, refetch } = useSubscription();
  const { isOwner } = usePermissions();
  const exporta = useExportData();
  const [baixando, setBaixando] = useState<ExportKind | null>(null);

  if (isLoading) return <PageSkeleton />;
  if (isError || !s) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;
  const banner = subscriptionBanner(s);

  const baixar = async (what: ExportKind) => {
    setBaixando(what);
    try {
      const data = await exporta.mutateAsync(what);
      downloadCSV(exportFileName(what), exportHeader(data), exportRows(data));
      toast.success("Planilha baixada", { description: `${data.rows.length} linhas` });
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBaixando(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Assinatura</SectionTag>} first="Sua assinatura." second="Situação, vencimento e seus dados." />

      <Card className="p-5 sm:p-6">
        <CardHeader title="Situação" actions={<Badge tone={s.writable ? "sucesso" : "erro"}>{STATE_LABEL[s.state]}</Badge>} />
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
          {s.status === "trial" && (
            <>
              <dt className="text-ink-soft">Teste vai até</dt>
              <dd>{s.trialEndsAt ? formatDate(s.trialEndsAt) : "—"}</dd>
            </>
          )}
          {s.status === "active" && (
            <>
              <dt className="text-ink-soft">Pago até</dt>
              <dd>{s.paidUntil ? formatDate(s.paidUntil) : "Sem vencimento"}</dd>
              {s.graceEndsAt && (
                <>
                  <dt className="text-ink-soft">Tolerância até</dt>
                  <dd>{formatDate(s.graceEndsAt)}</dd>
                </>
              )}
            </>
          )}
          {s.priceCents != null && (
            <>
              <dt className="text-ink-soft">Valor combinado</dt>
              <dd>{brl(s.priceCents)} por mês</dd>
            </>
          )}
          <dt className="text-ink-soft">Plano</dt>
          <dd>{s.state === "trial" ? TRIAL_PLAN_LABEL : PLAN_LABEL[s.plan]}</dd>
        </dl>
        {banner && <p className="mt-4 text-[14px] text-ink-soft">{banner.text}</p>}
        <p className="mt-4 text-[14px] text-ink-soft">Para trocar de plano, veja a página Planos. A cobrança é combinada com a equipe do Evo.</p>
      </Card>

      {isOwner && (
        <Card className="p-5 sm:p-6">
          <CardHeader icon={<Download className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Seus dados" subtitle="Baixe uma planilha de cada parte. Fica sempre disponível, até com a conta só para consulta." />
          <div className="mt-5 flex flex-wrap gap-2">
            {EXPORT_KINDS.map((k) => (
              <Button key={k.value} variant="secondary" loading={baixando === k.value} onClick={() => void baixar(k.value)}>
                {k.label}
              </Button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
