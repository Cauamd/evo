"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, MessageCircle, XCircle } from "lucide-react";
import {
  CHARGE_METHODS, CHARGE_METHOD_LABEL, CHARGE_STATUS_LABEL, MIN_CHARGE_CENTS, chargeFormSchema, chargeShareText, chargeStatus, formatDate, isoDay,
  netAfterFee, whatsappLink, type ChargeMethod, type ChargeStatus,
} from "@evo/core";
import { useCancelCharge, useCharges, useCreateCharge, useCustomers, useGatewayAccount, useReceivables, type Charge } from "@evo/data";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { CentsInput } from "@/components/ui/CentsInput";
import { Combobox } from "@/components/ui/Combobox";
import { Badge, Callout, ConfirmDialog } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";

export const STATUS_TONE: Record<ChargeStatus, "aviso" | "sucesso" | "erro" | "neutral"> = {
  pending: "aviso",
  overdue: "erro",
  paid: "sucesso",
  canceled: "neutral",
  refunded: "neutral",
};

export function ChargeBadge({ charge }: { charge: Pick<Charge, "status" | "dueOn"> }) {
  const s = chargeStatus(charge, isoDay());
  return <Badge tone={STATUS_TONE[s]}>{CHARGE_STATUS_LABEL[s]}</Badge>;
}

export function CopyField({ label, value, id }: { label: string; value: string; id: string }) {
  const [done, setDone] = useState(false);
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex gap-2">
        <Input id={id} readOnly value={value} className="t-data text-[12px]" onFocus={(e) => e.currentTarget.select()} />
        <Button
          type="button"
          variant="secondary"
          aria-label={`Copiar ${label.toLowerCase()}`}
          icon={done ? <Check className="h-4 w-4" strokeWidth={2} /> : <Copy className="h-4 w-4" strokeWidth={1.75} />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setDone(true);
              toast.success(`${label} copiado`);
              setTimeout(() => setDone(false), 1600);
            } catch {
              toast("Selecione o texto e copie");
            }
          }}
        />
      </div>
    </Field>
  );
}

const em3dias = () => {
  const d = new Date(`${isoDay()}T12:00:00`);
  d.setDate(d.getDate() + 3);
  return d.toISOString().slice(0, 10);
};

/** Nova cobrança. Com `preset.salePaymentId`, cobra um fiado (o valor não passa do que falta). */
export function ChargeModal({ onClose, preset }: { onClose: () => void; preset?: { customerId?: string; salePaymentId?: string; amountCents?: number; description?: string } }) {
  const customers = useCustomers();
  const fiados = useReceivables();
  const conta = useGatewayAccount();
  const criar = useCreateCharge();
  const [created, setCreated] = useState<{ id: string; number: number } | null>(null);
  const [customerId, setCustomerId] = useState(preset?.customerId ?? "");
  const [salePaymentId, setSalePaymentId] = useState<string>(preset?.salePaymentId ?? "");
  const [amountCents, setAmount] = useState(preset?.amountCents ?? 0);
  const [method, setMethod] = useState<ChargeMethod>("pix");
  const [dueOn, setDueOn] = useState(em3dias());
  const [description, setDescription] = useState(preset?.description ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const cliente = (customers.data ?? []).find((c) => c.id === customerId);
  const abertos = (fiados.data ?? []).filter((r) => r.customerId === customerId && r.remainingCents > 0);
  const fiado = abertos.find((r) => r.salePaymentId === salePaymentId);
  const taxa = conta.data?.fees[method] ?? 0;

  if (created) return <ChargeDetailById id={created.id} onClose={onClose} />;

  const enviar = () => {
    const r = chargeFormSchema.safeParse({ customerId, salePaymentId: salePaymentId || null, amountCents, method, dueOn, description });
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    if (fiado && amountCents > fiado.remainingCents) return setErrors({ amountCents: `Falta receber ${brl(fiado.remainingCents)} desse fiado.` });
    setErrors({});
    criar.mutate(r.data, {
      onSuccess: (c) => {
        toast.success(`Cobrança nº ${c.number} criada`, { description: "Agora é só mandar para o cliente." });
        setCreated(c);
      },
      onError: (e) => toast.error(errorText(e)),
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Nova cobrança"
      description="Gera Pix, boleto ou link de cartão na sua conta Asaas."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={criar.isPending} disabled={!conta.data} onClick={enviar}>Gerar cobrança</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {!conta.isLoading && !conta.data && (
          <Callout tone="info" className="sm:col-span-2" title="Ligue a sua conta Asaas" action={<Button size="sm" variant="primary" href="/configuracoes?aba=cobranca">Ligar o Asaas</Button>}>
            A cobrança é criada na conta do seu negócio. Ligue em Configurações → Cobrança.
          </Callout>
        )}
        {conta.data?.environment === "sandbox" && (
          <Callout tone="info" className="sm:col-span-2" title="Ambiente de teste">Ninguém é cobrado de verdade enquanto a conta estiver em teste.</Callout>
        )}
        <Field label="Cliente" htmlFor="ch-c" error={errors.customerId} className="sm:col-span-2">
          <Combobox
            id="ch-c"
            value={customerId}
            invalid={!!errors.customerId}
            onChange={(v) => {
              setCustomerId(v);
              setSalePaymentId("");
            }}
            options={(customers.data ?? []).filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))}
            placeholder="Escolha o cliente"
            searchPlaceholder="Buscar cliente"
          />
        </Field>
        {cliente && !cliente.document && (
          <p role="alert" className="sm:col-span-2 text-[14px] text-erro-ink">O Asaas pede o CPF ou CNPJ. Cadastre no cliente antes de cobrar.</p>
        )}
        {abertos.length > 0 && (
          <Field label="Cobrar um fiado?" htmlFor="ch-f" className="sm:col-span-2" hint="Quando o cliente pagar, o fiado é baixado sozinho.">
            <Select
              id="ch-f"
              value={salePaymentId}
              onChange={(e) => {
                setSalePaymentId(e.target.value);
                const f = abertos.find((r) => r.salePaymentId === e.target.value);
                if (f) {
                  setAmount(f.remainingCents);
                  setDescription(`Fiado da venda nº ${f.saleNumber}`);
                }
              }}
            >
              <option value="">Não, cobrança avulsa</option>
              {abertos.map((r) => (
                <option key={r.salePaymentId} value={r.salePaymentId}>
                  Venda nº {r.saleNumber} · falta {brl(r.remainingCents)} · vence {formatDate(r.dueDate)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Valor" htmlFor="ch-v" error={errors.amountCents} hint={`A partir de ${brl(MIN_CHARGE_CENTS)}.`}>
          <CentsInput id="ch-v" value={amountCents} onChange={setAmount} invalid={!!errors.amountCents} />
        </Field>
        <Field label="Vencimento" htmlFor="ch-d" error={errors.dueOn}>
          <Input id="ch-d" type="date" min={isoDay()} className="t-data" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
        </Field>
        <Field label="Forma" htmlFor="ch-m" className="sm:col-span-2" hint={amountCents > 0 && taxa > 0 ? `Cai na conta ${brl(netAfterFee(amountCents, taxa))} (taxa de ${taxa}%).` : undefined}>
          <div id="ch-m" role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-3 gap-2">
            {CHARGE_METHODS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                onClick={() => setMethod(m)}
                className={cn("h-11 rounded-ctl border text-[14px]", method === m ? "border-brand-solid bg-brand-solid text-brand-solid-contrast" : "border-[var(--line-light)] bg-white text-ink")}
              >
                {CHARGE_METHOD_LABEL[m]}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Descrição" htmlFor="ch-desc" error={errors.description} className="sm:col-span-2">
          <Input id="ch-desc" maxLength={200} placeholder="Ex.: Fiado da venda nº 128" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function ChargeDetailById({ id, onClose }: { id: string; onClose: () => void }) {
  // A lista já foi recarregada pela mutação; o detalhe aparece assim que ela chegar.
  const lista = useCharges();
  const c = (lista.data ?? []).find((x) => x.id === id);
  if (!c) return null;
  return <ChargeDetail charge={c} onClose={onClose} />;
}

export function ChargeDetail({ charge, onClose }: { charge: Charge; onClose: () => void }) {
  const cancelar = useCancelCharge();
  const [confirmar, setConfirmar] = useState(false);
  const aberta = charge.status === "pending";
  const texto = chargeShareText({ customerName: charge.customerName, amountLabel: brl(charge.amountCents), dueLabel: formatDate(charge.dueOn), link: charge.link, pixCode: charge.pixCode });
  const wa = whatsappLink(charge.customerPhone, texto);
  return (
    <Modal
      open
      onClose={onClose}
      title={`Cobrança nº ${charge.number}`}
      description={`${charge.customerName} · ${CHARGE_METHOD_LABEL[charge.method]} · vence ${formatDate(charge.dueOn)}`}
      footer={
        <>
          {aberta && (
            <Button variant="ghost" icon={<XCircle className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setConfirmar(true)}>
              Cancelar cobrança
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>Fechar</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="t-data text-[24px] text-ink">{brl(charge.amountCents)}</span>
          <ChargeBadge charge={charge} />
        </div>
        <p className="text-[14px] text-ink-soft">{charge.description}</p>
        {charge.environment === "sandbox" && <Badge tone="neutral">Ambiente de teste</Badge>}
        {charge.status === "paid" && charge.paidAt && (
          <Callout tone="sucesso" title={`Paga em ${formatDate(charge.paidAt.slice(0, 10))}`}>
            {charge.salePaymentId ? "O fiado foi baixado sozinho." : "A baixa veio do aviso do Asaas."}
          </Callout>
        )}
        {charge.status === "refunded" && (
          <Callout tone="aviso" title="Estornada no Asaas">O valor voltou para o cliente. Confira o fiado e o caixa.</Callout>
        )}
        {aberta && charge.pixCode && <CopyField id="ch-pix" label="Pix copia e cola" value={charge.pixCode} />}
        {aberta && charge.boletoLine && <CopyField id="ch-bol" label="Linha digitável" value={charge.boletoLine} />}
        {aberta && charge.link && <CopyField id="ch-link" label="Link de pagamento" value={charge.link} />}
        {aberta && (
          <div className="flex flex-wrap gap-2">
            {charge.link && (
              <Button variant="secondary" href={charge.link} external icon={<ExternalLink className="h-4 w-4" strokeWidth={1.75} />}>
                Abrir página de pagamento
              </Button>
            )}
            {wa && (
              <Button variant="primary" href={wa} external icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}>
                Mandar no WhatsApp
              </Button>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmar}
        onClose={() => setConfirmar(false)}
        title={`Cancelar a cobrança nº ${charge.number}?`}
        description="A cobrança é cancelada também no Asaas e o link para de funcionar. Não dá para desfazer."
        confirmLabel="Cancelar cobrança"
        onConfirm={() => cancelar.mutate(charge.id, { onSuccess: () => toast("Cobrança cancelada"), onError: (e) => toast.error(errorText(e)) })}
      />
    </Modal>
  );
}
