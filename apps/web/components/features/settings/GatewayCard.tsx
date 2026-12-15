"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CreditCard, PlugZap, Unplug } from "lucide-react";
import { CHARGE_METHODS, CHARGE_METHOD_LABEL, looksLikeAsaasKey, type GatewayFees } from "@evo/core";
import { useConnectGateway, useDisconnectGateway, useFeature, useGatewayAccount, useSetGatewayFees } from "@evo/data";
import { dateTimeBR } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Badge, Callout, Card, CardHeader, ConfirmDialog } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";

/**
 * Conta Asaas do próprio negócio (ADR 0027). A chave vai direto para a Edge Function, que guarda no cofre do servidor;
 * aqui aparecem só os 4 últimos caracteres. O Evo não recebe nem repassa dinheiro.
 */
export function GatewayCard() {
  const allowed = useFeature("cobranca");
  const conta = useGatewayAccount();
  const conectar = useConnectGateway();
  const desligar = useDisconnectGateway();
  const salvarTaxas = useSetGatewayFees();
  const [key, setKey] = useState("");
  const [env, setEnv] = useState<"sandbox" | "production">("sandbox");
  const [editadas, setTaxas] = useState<GatewayFees | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const g = conta.data ?? null;
  const taxas = editadas ?? g?.fees ?? null;

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<CreditCard className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Cobrança (Pix, boleto e cartão)"
        subtitle="Ligue a conta Asaas do seu negócio para cobrar clientes com baixa automática."
        actions={g ? <Badge tone="sucesso">{g.environment === "production" ? "Conectado" : "Conectado (teste)"}</Badge> : <Badge tone="neutral">Desligado</Badge>}
      />
      {!allowed ? (
        <Callout tone="info" className="mt-4" title="Faz parte do plano Deluxe" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
          Cobre por Pix, boleto ou cartão na sua conta Asaas e o Evo dá baixa sozinho quando o cliente paga.
        </Callout>
      ) : (
        <>
          <Callout tone="info" className="mt-4" title="O dinheiro vai direto para a sua conta Asaas. O Evo não recebe nem repassa valores.">
            O Evo só cria as cobranças e recebe o aviso de pagamento para dar baixa. O cartão é digitado na página do Asaas.
          </Callout>
          {g ? (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-ctl bg-lav-clara px-4 py-3 text-[14px]">
              <span className="text-ink">
                Chave terminada em <span className="t-data">••••{g.keyHint}</span>
              </span>
              <span className="t-caption text-ink-soft">desde {dateTimeBR(g.connectedAt)}</span>
              <Button size="sm" variant="ghost" className="ml-auto" icon={<Unplug className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setConfirmar(true)}>
                Desligar
              </Button>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-[200px_1fr]">
              <Field label="Ambiente" htmlFor="gw-e">
                <Select id="gw-e" value={env} onChange={(e) => setEnv(e.target.value === "production" ? "production" : "sandbox")}>
                  <option value="sandbox">Teste (sandbox)</option>
                  <option value="production">Produção</option>
                </Select>
              </Field>
              <Field label="Chave da API da sua conta Asaas" htmlFor="gw-k" hint="No Asaas: Integrações → Chaves de API. Fica guardada no servidor; aqui mostramos só o final.">
                <div className="flex gap-2">
                  <Input id="gw-k" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="$aact_…" className="t-data" />
                  <Button
                    variant="primary"
                    loading={conectar.isPending}
                    disabled={!looksLikeAsaasKey(key)}
                    icon={<PlugZap className="h-4 w-4" strokeWidth={1.75} />}
                    onClick={() =>
                      conectar.mutate(
                        { apiKey: key, environment: env },
                        { onSuccess: () => (setKey(""), toast.success("Conta Asaas ligada")), onError: (e) => toast.error(errorText(e)) },
                      )
                    }
                  >
                    Conectar
                  </Button>
                </div>
              </Field>
            </div>
          )}
          {g && taxas && (
            <>
              <p className="mt-5 text-[14px] font-medium text-ink">Taxas do seu contrato (%)</p>
              <p className="t-caption text-ink-soft">Você informa; o Evo só usa para mostrar quanto cai líquido.</p>
              <div className="mt-2 grid grid-cols-3 gap-3">
                {CHARGE_METHODS.map((m) => (
                  <Field key={m} label={CHARGE_METHOD_LABEL[m]} htmlFor={`gw-f-${m}`}>
                    <Input id={`gw-f-${m}`} type="number" min={0} max={20} step={0.01} className="t-data" value={taxas[m]}
                      onChange={(e) => setTaxas({ ...taxas, [m]: Math.min(20, Math.max(0, Number(e.target.value) || 0)) })} />
                  </Field>
                ))}
              </div>
              <div className="mt-3 flex justify-end">
                <Button size="sm" variant="secondary" loading={salvarTaxas.isPending}
                  onClick={() => salvarTaxas.mutate(taxas, { onSuccess: () => toast.success("Taxas salvas"), onError: (e) => toast.error(errorText(e)) })}>
                  Salvar taxas
                </Button>
              </div>
            </>
          )}
        </>
      )}
      <ConfirmDialog
        open={confirmar}
        onClose={() => setConfirmar(false)}
        title="Desligar a conta Asaas?"
        description="As cobranças em aberto continuam no Asaas, mas o Evo para de dar baixa sozinho. Dá para ligar de novo depois."
        confirmLabel="Desligar"
        onConfirm={() => desligar.mutate(undefined, { onSuccess: () => toast("Conta Asaas desligada"), onError: (e) => toast.error(errorText(e)) })}
      />
    </Card>
  );
}
