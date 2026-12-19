"use client";

import { Suspense, useMemo, useState } from "react";
import { HandCoins, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { useSubmitError } from "@/lib/useSubmitError";
import { RECEIVE_METHODS, checkReceive, dueText, formatDate, isoDay, receivableState, totalRemaining, whatsappLink, type ReceiveMethod } from "@evo/core";
import { useReceivables, useReceivePayment, type Receivable } from "@evo/data";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Select } from "@/components/ui/Field";
import { Badge, Card, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { SearchInput, TableShell, Th, matches, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

const hoje = () => isoDay();

function stateBadge(r: Receivable) {
  const s = receivableState(r.dueDate, hoje());
  const tone = s === "overdue" ? "erro" : s === "due_today" ? "aviso" : "neutral";
  return <Badge tone={tone}>{dueText(r.dueDate, hoje())}</Badge>;
}

function cobranca(r: Receivable): string | null {
  const nome = (r.customerName ?? "").split(" ")[0];
  const texto = `Olá${nome ? `, ${nome}` : ""}! Passando para lembrar do valor de ${brl(r.remainingCents)} da compra #${r.saleNumber}, com vencimento em ${formatDate(r.dueDate)}.`;
  return whatsappLink(r.customerPhone, texto);
}

function ReceiveModal({ item, onClose }: { item: Receivable | null; onClose: () => void }) {
  const receive = useReceivePayment();
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<ReceiveMethod>("pix");
  const [err, setErr] = useSubmitError<string | null>({ amount, method }, null);

  // Ao abrir outro fiado, começa pelo valor que falta (padrão do React para reiniciar estado quando a prop muda).
  const [aberto, setAberto] = useState<string | null>(null);
  if ((item?.salePaymentId ?? null) !== aberto) {
    setAberto(item?.salePaymentId ?? null);
    setAmount(item?.remainingCents ?? 0);
    setMethod("pix");
    setErr(null);
  }

  const submit = async () => {
    if (!item) return;
    const e = checkReceive(amount, item.remainingCents);
    setErr(e);
    if (e) return;
    try {
      const falta = await receive.mutateAsync({ salePaymentId: item.salePaymentId, amountCents: amount, method });
      toast.success(falta === 0 ? "Fiado quitado" : "Recebimento registrado", {
        description: falta === 0 ? `${item.customerName ?? "Cliente"} · ${brl(amount)}` : `Ainda faltam ${brl(falta)}`,
      });
      onClose();
    } catch (er) {
      toast.error(errorText(er));
    }
  };

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      size="sm"
      title="Receber fiado"
      description={item ? `${item.customerName ?? "Sem cliente"} · venda #${item.saleNumber}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" loading={receive.isPending} onClick={() => void submit()}>
            Registrar recebimento
          </Button>
        </>
      }
    >
      {item && (
        <div className="space-y-4">
          <p className="text-[15px] text-ink">
            Faltam <strong>{brl(item.remainingCents)}</strong> de {brl(item.amountCents)}.
          </p>
          <Field label="Quanto o cliente pagou" htmlFor="rc-amount" error={err ?? undefined}>
            <CentsInput id="rc-amount" data-autofocus value={amount} onChange={setAmount} invalid={!!err} />
          </Field>
          {amount !== item.remainingCents && (
            <button type="button" className="text-[14px] text-indigo underline underline-offset-4" onClick={() => setAmount(item.remainingCents)}>
              Receber tudo ({brl(item.remainingCents)})
            </button>
          )}
          <Field label="Como pagou" htmlFor="rc-method">
            <Select id="rc-method" value={method} onChange={(e) => setMethod(e.target.value as ReceiveMethod)}>
              {RECEIVE_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}
    </Modal>
  );
}

function ReceivablesInner() {
  const { data: list = [], isLoading, isError, error, refetch } = useReceivables();
  const [q, setQ] = useState("");
  const [item, setItem] = useState<Receivable | null>(null);

  const filtered = useMemo(() => list.filter((r) => matches(q, r.customerName ?? "", String(r.saleNumber))), [list, q]);
  const atrasado = useMemo(() => list.filter((r) => receivableState(r.dueDate, hoje()) === "overdue"), [list]);

  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag n={3}>A receber</SectionTag>} first="Fiado em aberto." second="Quem ainda vai pagar, e quando." />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <p className="t-caption text-ink-soft">Total a receber</p>
          <p className="t-data mt-1 text-[28px] font-medium text-ink">{brl(totalRemaining(list))}</p>
          <p className="t-caption text-ink-soft">{list.length === 1 ? "1 fiado em aberto" : `${list.length} fiados em aberto`}</p>
        </Card>
        <Card className="p-5">
          <p className="t-caption text-ink-soft">Atrasado</p>
          <p className={cn("t-data mt-1 text-[28px] font-medium", atrasado.length ? "text-erro-ink" : "text-ink")}>{brl(totalRemaining(atrasado))}</p>
          <p className="t-caption text-ink-soft">{atrasado.length === 1 ? "1 fiado vencido" : `${atrasado.length} fiados vencidos`}</p>
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar cliente ou número da venda" />
      </Card>

      <Card>
        {list.length === 0 ? (
          <EmptyState illustration="receipt" title="Nada a receber" description="Quando você vender no fiado, o que falta receber aparece aqui, com o vencimento." />
        ) : filtered.length === 0 ? (
          <EmptyState illustration="search" title="Nenhum fiado nessa busca" description="Tente outro nome ou número." action={<Button variant="secondary" onClick={() => setQ("")}>Limpar busca</Button>} />
        ) : (
          <>
            <div className="hidden md:block">
              <TableShell minWidth={720}>
                <thead>
                  <tr>
                    <Th className="pl-5">Cliente</Th>
                    <Th>Venda</Th>
                    <Th>Vencimento</Th>
                    <Th align="right">Falta receber</Th>
                    <Th className="pr-5" align="right">
                      <span className="sr-only">Ações</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const zap = cobranca(r);
                    return (
                      <tr key={r.salePaymentId} className={trClass}>
                        <td className={cn(tdClass, "pl-5")}>
                          <span className="block max-w-[220px] truncate text-ink">{r.customerName ?? "Sem cliente"}</span>
                        </td>
                        <td className={tdClass}>
                          <span className="t-data text-[13px] text-ink">#{r.saleNumber}</span>
                          <span className="t-caption block text-ink-soft">{formatDate(r.soldAt)}</span>
                        </td>
                        <td className={tdClass}>
                          <span className="t-data block text-[13px] text-ink">{formatDate(r.dueDate)}</span>
                          {stateBadge(r)}
                        </td>
                        <td className={cn(tdClass, "text-right")}>
                          <span className="t-data block text-[14px] font-medium text-ink">{brl(r.remainingCents)}</span>
                          {r.receivedCents > 0 && <span className="t-caption text-ink-soft">já pagou {brl(r.receivedCents)}</span>}
                        </td>
                        <td className={cn(tdClass, "pr-5 text-right")}>
                          <div className="flex justify-end gap-2">
                            {zap && (
                              <Button variant="secondary" size="sm" href={zap} external icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}>
                                Cobrar
                              </Button>
                            )}
                            <Button variant="primary" size="sm" icon={<HandCoins className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setItem(r)}>
                              Receber
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableShell>
            </div>
            <ul className="divide-y divide-[var(--line-light)] md:hidden">
              {filtered.map((r) => (
                <li key={r.salePaymentId} className="space-y-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-ink">{r.customerName ?? "Sem cliente"}</p>
                      <p className="t-data text-[12px] text-ink-soft">
                        #{r.saleNumber} · vence {formatDate(r.dueDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="t-data text-[14px] font-medium text-ink">{brl(r.remainingCents)}</p>
                      {stateBadge(r)}
                    </div>
                  </div>
                  <Button variant="primary" className="w-full" icon={<HandCoins className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setItem(r)}>
                    Receber
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ReceiveModal item={item} onClose={() => setItem(null)} />
    </div>
  );
}

export default function ReceivablesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReceivablesInner />
    </Suspense>
  );
}
