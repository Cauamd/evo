"use client";

import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Lock, Wallet } from "lucide-react";
import { toast } from "sonner";
import { CASH_KIND_LABEL, cashDifferenceText, cashSign, cashSummary, formatDateTime, hasModuleLevel, withdrawalLimitMessage } from "@evo/core";
import { useCashMove, useCashSessions, useCloseCash, useOpenCash, usePlan, type CashSession } from "@evo/data";
import { brl } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input } from "@/components/ui/Field";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

const METHOD = { cash: "Dinheiro", pix: "Pix", card: "Cartão" } as const;

function MoveModal({ kind, gavetaCents, onClose }: { kind: "withdrawal" | "deposit" | null; gavetaCents: number; onClose: () => void }) {
  const move = useCashMove();
  const [valor, setValor] = useState(0);
  const [nota, setNota] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const salvar = async () => {
    if (!kind) return;
    const passou = kind === "withdrawal" ? withdrawalLimitMessage(gavetaCents, valor) : null;
    if (passou) return setErr(passou);
    try {
      await move.mutateAsync({ kind, amountCents: valor, note: nota });
      toast.success(kind === "withdrawal" ? "Sangria registrada" : "Suprimento registrado");
      setValor(0);
      setNota("");
      setErr(null);
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal open={kind !== null} onClose={onClose} size="sm" title={kind === "withdrawal" ? "Sangria: tirar dinheiro" : "Suprimento: pôr dinheiro"}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={move.isPending} onClick={() => void salvar()}>Registrar</Button></>}>
      <div className="space-y-4">
        <Field label="Valor" htmlFor="cx-valor" hint={kind === "withdrawal" ? `Na gaveta agora: ${brl(Math.max(0, gavetaCents))}` : undefined}><CentsInput id="cx-valor" value={valor} onChange={(v) => { setValor(v); setErr(null); }} /></Field>
        <Field label="Motivo" htmlFor="cx-nota"><Input id="cx-nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: levei para o banco" /></Field>
        {err && <p role="alert" className="text-[14px] text-erro-ink">{err}</p>}
      </div>
    </Modal>
  );
}

function Aberto({ s }: { s: CashSession }) {
  const plan = usePlan();
  const avancado = hasModuleLevel(plan, "cash", "avancado");
  const sum = cashSummary(s.openingCents, s.entries);
  const close = useCloseCash();
  const [mover, setMover] = useState<"withdrawal" | "deposit" | null>(null);
  const [fechar, setFechar] = useState(false);
  const [contado, setContado] = useState(0);
  const [resultado, setResultado] = useState<string | null>(null);

  const fecharCaixa = async () => {
    try {
      const r = await close.mutateAsync(avancado ? contado : null);
      setResultado(r.differenceCents == null ? "Caixa fechado." : `Caixa fechado. ${cashDifferenceText(r.differenceCents)}.`);
      setFechar(false);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <>
      <Card className="p-5 sm:p-6">
        <CardHeader icon={<Wallet className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Caixa aberto" subtitle={`Desde ${formatDateTime(s.openedAt)} · troco inicial ${brl(s.openingCents)}`}
          actions={<Badge tone="sucesso">Aberto</Badge>} />
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div><dt className="text-[13px] text-ink-soft">Dinheiro na gaveta</dt><dd className="text-[22px]">{brl(sum.expectedCashCents)}</dd></div>
          <div><dt className="text-[13px] text-ink-soft">Vendas</dt><dd className="text-[22px]">{brl(sum.salesCents - sum.refundsCents)}</dd></div>
          <div><dt className="text-[13px] text-ink-soft">Fiado recebido</dt><dd className="text-[22px]">{brl(sum.receivablesCents)}</dd></div>
          <div><dt className="text-[13px] text-ink-soft">Pix</dt><dd className="text-[22px]">{brl(sum.byMethod.pix)}</dd></div>
          <div><dt className="text-[13px] text-ink-soft">Cartão</dt><dd className="text-[22px]">{brl(sum.byMethod.card)}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="secondary" icon={<ArrowUpFromLine className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setMover("withdrawal")}>Sangria</Button>
          <Button variant="secondary" icon={<ArrowDownToLine className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setMover("deposit")}>Suprimento</Button>
          <Button variant="primary" icon={<Lock className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setFechar(true)}>Fechar caixa</Button>
        </div>
        {resultado && <p role="status" className="mt-4 text-[15px]">{resultado}</p>}
      </Card>
      <Card className="overflow-hidden">
        <TableShell minWidth={520}>
          <thead><tr><Th>Hora</Th><Th>Tipo</Th><Th>Forma</Th><Th>Motivo</Th><Th align="right">Valor</Th></tr></thead>
          <tbody>
            {s.entries.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-soft">Nenhum lançamento ainda. As vendas entram aqui sozinhas.</td></tr>}
            {[...s.entries].reverse().map((e) => (
              <tr key={e.id} className={trClass}>
                <td className={tdClass}>{formatDateTime(e.createdAt)}</td>
                <td className={tdClass}>{CASH_KIND_LABEL[e.kind]}</td>
                <td className={tdClass}>{METHOD[e.method]}</td>
                <td className={tdClass}>{e.note ?? ""}</td>
                <td className={`${tdClass} text-right`}>{cashSign(e.kind) < 0 ? "−" : ""}{brl(e.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </Card>
      <MoveModal kind={mover} gavetaCents={sum.expectedCashCents} onClose={() => setMover(null)} />
      <Modal open={fechar} onClose={() => setFechar(false)} size="sm" title="Fechar caixa" description={`Pelas contas, devem estar ${brl(sum.expectedCashCents)} em dinheiro na gaveta.`}
        footer={<><Button variant="secondary" onClick={() => setFechar(false)}>Voltar</Button><Button variant="primary" loading={close.isPending} onClick={() => void fecharCaixa()}>Fechar caixa</Button></>}>
        {avancado ? (
          <>
            <Field label="Dinheiro contado na gaveta" htmlFor="cx-contado"><CentsInput id="cx-contado" value={contado} onChange={setContado} /></Field>
            {contado > 0 && <p className="mt-2 text-[14px] text-ink-soft" aria-live="polite">{cashDifferenceText(contado - sum.expectedCashCents)}.</p>}
          </>
        ) : (
          <p className="text-[14px] text-ink-soft">A conferência do dinheiro contado faz parte do nível Avançado (plano Deluxe).</p>
        )}
      </Modal>
    </>
  );
}

export default function CashPage() {
  const { data, isLoading, isError, error, refetch } = useCashSessions();
  const abrir = useOpenCash();
  const [troco, setTroco] = useState(0);
  if (isLoading) return <PageSkeleton />;
  if (isError || !data) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;
  const aberta = data.find((s) => !s.closedAt);
  const fechadas = data.filter((s) => s.closedAt);

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Caixa</SectionTag>} first="Caixa." second="Abra no começo do dia e feche no fim." />
      {aberta ? (
        <Aberto s={aberta} />
      ) : (
        <Card className="p-5 sm:p-6">
          <CardHeader icon={<Wallet className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Caixa fechado" subtitle="Abra o caixa para as vendas de hoje entrarem sozinhas." />
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <Field label="Troco inicial" htmlFor="cx-troco"><CentsInput id="cx-troco" value={troco} onChange={setTroco} /></Field>
            <Button variant="primary" loading={abrir.isPending} onClick={() => abrir.mutate(troco, { onSuccess: () => toast.success("Caixa aberto"), onError: (e) => toast.error(e.message) })}>Abrir caixa</Button>
          </div>
        </Card>
      )}
      <Card className="overflow-hidden">
        <CardHeader title="Caixas anteriores" />
        {fechadas.length === 0 ? (
          <EmptyState title="Nada por aqui ainda" description="Os caixas fechados aparecem nesta lista." />
        ) : (
          <TableShell minWidth={560}>
            <thead><tr><Th>Aberto</Th><Th>Fechado</Th><Th align="right">Esperado</Th><Th align="right">Contado</Th><Th align="right">Diferença</Th></tr></thead>
            <tbody>
              {fechadas.map((s) => (
                <tr key={s.id} className={trClass}>
                  <td className={tdClass}>{formatDateTime(s.openedAt)}</td>
                  <td className={tdClass}>{s.closedAt ? formatDateTime(s.closedAt) : ""}</td>
                  <td className={`${tdClass} text-right`}>{s.expectedCents != null ? brl(s.expectedCents) : "—"}</td>
                  <td className={`${tdClass} text-right`}>{s.countedCents != null ? brl(s.countedCents) : "—"}</td>
                  <td className={`${tdClass} text-right`}>{s.countedCents != null && s.expectedCents != null ? brl(s.countedCents - s.expectedCents) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>
    </div>
  );
}
