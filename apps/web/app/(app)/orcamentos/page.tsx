"use client";

import { useMemo, useState } from "react";
import { Copy, FilePlus2, MessageCircle, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  QUOTE_STATUS_LABEL, addDays, isoDay, quoteCanBeShared, quoteEffectiveStatus, quotePublicUrl, quoteTotals, quoteWhatsAppMessage, whatsappShareLink, whatsappLink,
  QUOTE_DEFAULT_VALIDITY_DAYS, formatDate, quantityUnitError, type QuoteStatus,
} from "@evo/core";
import { useCompany, useConvertQuote, useCustomers, useDeclineQuote, usePermissions, useProducts, useQuotes, useSaveQuote, type Quote } from "@evo/data";
import { brl } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Combobox } from "@/components/ui/Combobox";
import { CentsInput } from "@/components/ui/CentsInput";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Badge, Card, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

const TONE: Record<QuoteStatus, "neutral" | "indigo" | "sucesso" | "aviso" | "erro"> = {
  draft: "neutral", sent: "indigo", approved: "sucesso", paid: "sucesso", declined: "erro", canceled: "neutral", expired: "aviso",
};

const baseUrl = () => (typeof window === "undefined" ? "" : window.location.origin);
const efetivo = (q: Quote): QuoteStatus => quoteEffectiveStatus(q.status, q.validUntil, isoDay());

interface Linha { key: number; productId: string; quantity: string; unitPriceCents: number }

function Editor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: produtos = [] } = useProducts();
  const { data: clientes = [] } = useCustomers();
  const save = useSaveQuote();
  const livre = usePermissions().can("discount_prices");
  const [customerId, setCustomerId] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([{ key: 1, productId: "", quantity: "1", unitPriceCents: 0 }]);
  const [discount, setDiscount] = useState(0);
  const [valid, setValid] = useState(addDays(isoDay(), QUOTE_DEFAULT_VALIDITY_DAYS));
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const opcoes = useMemo(() => produtos.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name, hint: brl(p.priceCents) })), [produtos]);
  const num = (s: string) => Number(s.replace(",", ".")) || 0;
  const totais = quoteTotals(linhas.filter((l) => l.productId).map((l) => ({ quantity: num(l.quantity), unitPriceCents: l.unitPriceCents })), discount);

  const escolher = (key: number, productId: string) =>
    setLinhas((ls) => ls.map((l) => (l.key === key ? { ...l, productId, unitPriceCents: produtos.find((p) => p.id === productId)?.priceCents ?? 0 } : l)));

  const gravar = async (send: boolean) => {
    const itens = linhas.filter((l) => l.productId && num(l.quantity) > 0);
    if (!itens.length) return setErr("Adicione pelo menos um item.");
    for (const l of itens) {
      const prod = produtos.find((x) => x.id === l.productId);
      const erroUnidade = prod ? quantityUnitError(num(l.quantity), prod.unit) : null;
      if (erroUnidade) return setErr(`${prod?.name}: ${erroUnidade}`);
    }
    setErr(null);
    try {
      const r = await save.mutateAsync({
        customerId: customerId || null, notes: notes || null, validUntil: valid, discountCents: discount, send,
        items: itens.map((l) => ({ productId: l.productId, quantity: num(l.quantity), unitPriceCents: l.unitPriceCents })),
      });
      toast.success(send ? `Orçamento #${r.number} pronto para enviar` : `Rascunho #${r.number} salvo`);
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Novo orçamento" description="O cliente recebe um link para aprovar pelo celular."
      footer={<>
        <Button variant="secondary" loading={save.isPending} onClick={() => void gravar(false)}>Salvar rascunho</Button>
        <Button variant="primary" loading={save.isPending} onClick={() => void gravar(true)}>Salvar e enviar</Button>
      </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cliente" htmlFor="orc-cliente" optional>
          <Combobox id="orc-cliente" value={customerId} onChange={setCustomerId} placeholder="Sem cliente cadastrado" options={clientes.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))} />
        </Field>
        <Field label="Válido até" htmlFor="orc-valid">
          <Input id="orc-valid" type="date" value={valid} onChange={(e) => setValid(e.target.value)} />
        </Field>
      </div>
      <div className="mt-5 space-y-3">
        {linhas.map((l) => (
          <div key={l.key} className="grid grid-cols-[1fr_72px_120px_auto] items-end gap-2">
            <Field label="Item" htmlFor={`orc-i-${l.key}`}>
              <Combobox id={`orc-i-${l.key}`} value={l.productId} onChange={(v) => escolher(l.key, v)} options={opcoes} placeholder="Escolha o produto" />
            </Field>
            <Field label="Qtd." htmlFor={`orc-q-${l.key}`}>
              <Input id={`orc-q-${l.key}`} inputMode="decimal" value={l.quantity} onChange={(e) => setLinhas((ls) => ls.map((x) => (x.key === l.key ? { ...x, quantity: e.target.value } : x)))} />
            </Field>
            <Field label="Preço" htmlFor={`orc-p-${l.key}`}>
              <CentsInput id={`orc-p-${l.key}`} disabled={!livre} value={l.unitPriceCents} onChange={(v) => setLinhas((ls) => ls.map((x) => (x.key === l.key ? { ...x, unitPriceCents: v } : x)))} />
            </Field>
            <Button variant="ghost" aria-label="Remover item" disabled={linhas.length === 1} onClick={() => setLinhas((ls) => ls.filter((x) => x.key !== l.key))} icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />} />
          </div>
        ))}
        <Button variant="secondary" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setLinhas((ls) => [...ls, { key: Math.max(...ls.map((x) => x.key)) + 1, productId: "", quantity: "1", unitPriceCents: 0 }])}>
          Adicionar item
        </Button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Desconto" htmlFor="orc-desc" optional><CentsInput id="orc-desc" disabled={!livre} value={discount} onChange={setDiscount} /></Field>
        <div className="flex items-end justify-end text-[18px]">Total {brl(totais.totalCents)}</div>
        <Field label="Observações" htmlFor="orc-notes" className="sm:col-span-2" optional><Textarea id="orc-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      {err && <p role="alert" className="mt-3 text-[14px] text-erro-ink">{err}</p>}
    </Modal>
  );
}

function ConvertModal({ quote, onClose }: { quote: Quote | null; onClose: () => void }) {
  const convert = useConvertQuote();
  const [method, setMethod] = useState<"pix" | "cash" | "card">("pix");
  if (!quote) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;
  const ok = async () => {
    try {
      await convert.mutateAsync({ quoteId: quote.id, payments: [{ method, amountCents: quote.totalCents }] });
      toast.success("Venda registrada e estoque baixado");
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <Modal open onClose={onClose} size="sm" title={`Virar venda · orçamento #${quote.number}`} description={`Total ${brl(quote.totalCents)}. O estoque baixa agora.`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={convert.isPending} onClick={() => void ok()}>Registrar venda</Button></>}>
      <Field label="Como foi pago?" htmlFor="orc-pay">
        <Select id="orc-pay" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
          <option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="card">Cartão</option>
        </Select>
      </Field>
    </Modal>
  );
}

export default function QuotesPage() {
  const { data, isLoading, isError, error, refetch } = useQuotes();
  const { active } = useCompany();
  const decline = useDeclineQuote();
  const save = useSaveQuote();
  const [novo, setNovo] = useState(false);
  const [converter, setConverter] = useState<Quote | null>(null);
  if (isLoading) return <PageSkeleton />;
  if (isError || !data) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const link = (q: Quote) => quotePublicUrl(baseUrl(), q.publicCode);
  const zap = (q: Quote) => {
    const msg = quoteWhatsAppMessage({ companyName: active?.name ?? "nossa loja", customerFirstName: q.customerName?.split(" ")[0], number: q.number, totalCents: q.totalCents, url: link(q), validUntil: q.validUntil });
    return whatsappLink(q.customerPhone, msg) ?? whatsappShareLink(msg);
  };
  const enviar = async (q: Quote) => {
    try {
      await save.mutateAsync({ id: q.id, customerId: q.customerId, customerName: q.customerName, notes: q.notes, validUntil: q.validUntil, discountCents: q.discountCents, send: true,
        items: q.items.map((i) => ({ productId: i.productId, description: i.description, quantity: i.quantity, unitPriceCents: i.unitPriceCents, discountCents: i.discountCents })) });
      toast.success("Orçamento marcado como enviado");
    } catch (e) { toast.error(errorText(e)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Orçamentos</SectionTag>} first="Orçamentos." second="Mande o link e o cliente aprova pelo celular."
        actions={<Button variant="primary" icon={<FilePlus2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setNovo(true)}>Novo orçamento</Button>} />
      {data.length === 0 ? (
        <EmptyState title="Nenhum orçamento ainda" description="Crie o primeiro e envie o link pelo WhatsApp." />
      ) : (
        <Card className="overflow-hidden">
          <TableShell>
            <thead><tr><Th>Nº</Th><Th>Cliente</Th><Th>Válido até</Th><Th align="right">Total</Th><Th>Situação</Th><Th>{""}</Th></tr></thead>
            <tbody>
              {data.map((q) => {
                const st = efetivo(q);
                return (
                  <tr key={q.id} className={trClass}>
                    <td className={tdClass}>#{q.number}</td>
                    <td className={tdClass}>{q.customerName ?? "—"}</td>
                    <td className={tdClass}>{formatDate(q.validUntil)}</td>
                    <td className={`${tdClass} text-right`}>{brl(q.totalCents)}</td>
                    <td className={tdClass}><Badge tone={TONE[st]}>{QUOTE_STATUS_LABEL[st]}</Badge></td>
                    <td className={`${tdClass} flex flex-wrap justify-end gap-2`}>
                      {q.status === "draft" && st !== "expired" && <Button size="sm" variant="secondary" onClick={() => void enviar(q)}>Marcar como enviado</Button>}
                      {quoteCanBeShared(q.status) && (
                        <>
                          <Button size="sm" variant="secondary" icon={<Copy className="h-3.5 w-3.5" strokeWidth={1.75} />} onClick={() => void navigator.clipboard.writeText(link(q)).then(() => toast.success("Link copiado"))}>Link</Button>
                          <Button size="sm" variant="secondary" href={zap(q)} external icon={<MessageCircle className="h-3.5 w-3.5" strokeWidth={1.75} />}>WhatsApp</Button>
                        </>
                      )}
                      {(q.status === "sent" || q.status === "approved") && st !== "expired" && !q.saleId && <Button size="sm" variant="primary" onClick={() => setConverter(q)}>Virar venda</Button>}
                      {["draft", "sent", "approved"].includes(q.status) && !q.saleId && <Button size="sm" variant="ghost" loading={decline.isPending} onClick={() => decline.mutate(q.id, { onError: (e) => toast.error(e.message) })}>Cancelar</Button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        </Card>
      )}
      <Editor key={String(novo)} open={novo} onClose={() => setNovo(false)} />
      <ConvertModal quote={converter} onClose={() => setConverter(null)} />
    </div>
  );
}
