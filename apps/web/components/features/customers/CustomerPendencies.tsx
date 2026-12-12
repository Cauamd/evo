"use client";

import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { formatDate, QUOTE_STATUS_LABEL } from "@evo/core";
import { useCustomerPendencies } from "@evo/data";
import { brl } from "@/lib/format";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/primitives";

/** HIS-05: orçamentos em aberto/aprovados e fiados em aberto do cliente, na mesma ficha. */
export function CustomerPendencies({ customerId }: { customerId: string }) {
  const p = useCustomerPendencies(customerId);
  if (!p.available) return null;
  const vazio = p.quotes.length === 0 && p.receivables.length === 0;
  return (
    <Card className="p-5">
      <CardHeader
        icon={<ClipboardList className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Orçamentos e pendências"
        subtitle={p.receivableCents > 0 ? `Deve ${brl(p.receivableCents)} em fiado` : undefined}
      />
      {p.loading ? (
        <Skeleton className="mt-4 h-20 w-full" />
      ) : p.error ? (
        <p role="alert" className="mt-3 text-[14px] text-erro-ink">Não deu para carregar as pendências agora. Tente de novo mais tarde.</p>
      ) : vazio ? (
        <p className="mt-3 text-[14px] text-ink-soft">Nada pendente com este cliente.</p>
      ) : (
        <div className="mt-3 space-y-4">
          {p.quotes.length > 0 && (
            <section aria-label="Orçamentos">
              <h3 className="text-[13px] font-medium text-ink-soft">Orçamentos</h3>
              <ul className="mt-1 divide-y divide-[var(--line-light)]">
                {p.quotes.map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                    <span className="min-w-0">
                      <Link href="/orcamentos" className="font-medium text-ink hover:underline">
                        Orçamento {q.number}
                      </Link>
                      <span className="t-caption block text-ink-soft">válido até {formatDate(q.validUntil)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge tone={q.kind === "approved" ? "sucesso" : "neutral"}>{QUOTE_STATUS_LABEL[q.kind === "approved" ? "approved" : q.status]}</Badge>
                      <span className="t-data">{brl(q.totalCents)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {p.receivables.length > 0 && (
            <section aria-label="Fiado em aberto">
              <h3 className="text-[13px] font-medium text-ink-soft">Fiado em aberto</h3>
              <ul className="mt-1 divide-y divide-[var(--line-light)]">
                {p.receivables.map((r) => (
                  <li key={r.salePaymentId} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                    <span className="min-w-0">
                      <Link href="/receber" className="font-medium text-ink hover:underline">
                        Venda {r.saleNumber}
                      </Link>
                      <span className="t-caption block text-ink-soft">vence em {formatDate(r.dueDate)}</span>
                    </span>
                    <span className="t-data shrink-0">{brl(r.remainingCents)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Card>
  );
}
