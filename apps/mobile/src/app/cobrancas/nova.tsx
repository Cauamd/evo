import { CHARGE_METHODS, CHARGE_METHOD_LABEL, MIN_CHARGE_CENTS, addDays, chargeFormSchema, formatBRL, formatDate, isoDay, netAfterFee, type ChargeMethod } from '@evo/core';
import { useCreateCharge, useCustomers, useGatewayAccount, useReceivables } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, CampoMoeda, Card, Chip, ErroTela, Skeleton, Texto } from '@/ui/evo';

/** Cobrar um fiado pelo Asaas (o app cria a partir do fiado; avulsa é na web). */
export default function NovaCobranca() {
  const { fiado } = useLocalSearchParams<{ fiado: string }>();
  const router = useRouter();
  const receber = useReceivables();
  const clientes = useCustomers();
  const conta = useGatewayAccount();
  const criar = useCreateCharge();
  const r = receber.data?.find((x) => x.salePaymentId === fiado);
  const hoje = isoDay();
  const [valor, setValor] = useState<number | null>(null);
  const [forma, setForma] = useState<ChargeMethod>('pix');
  const [prazo, setPrazo] = useState(3);
  const [erro, setErro] = useState<string | null>(null);

  if (receber.isLoading || conta.isLoading)
    return (
      <Page titulo="Cobrar pelo Asaas" voltar semIcones>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  if (!r || !r.customerId)
    return (
      <Page titulo="Cobrar pelo Asaas" voltar semIcones>
        <ErroTela texto={!r ? 'Este fiado já foi quitado ou não existe mais.' : 'Fiado sem cliente: não dá para cobrar.'} onTentar={() => void receber.refetch()} />
      </Page>
    );
  if (!conta.data)
    return (
      <Page titulo="Cobrar pelo Asaas" voltar semIcones>
        <Aviso tom="info" texto="Ligue a conta Asaas na web, em Configurações → Cobrança, para cobrar pelo app." />
      </Page>
    );

  const cliente = clientes.data?.find((c) => c.id === r.customerId);
  const quanto = valor ?? r.remainingCents;
  const vencimento = r.dueDate > hoje && prazo === 0 ? r.dueDate : addDays(hoje, prazo || 3);
  const taxa = conta.data.fees[forma];

  const enviar = () => {
    setErro(null);
    if (quanto > r.remainingCents) return setErro(`Falta receber ${formatBRL(r.remainingCents)} desse fiado.`);
    const f = chargeFormSchema.safeParse({
      customerId: r.customerId, salePaymentId: r.salePaymentId, amountCents: quanto, method: forma, dueOn: vencimento, description: `Fiado da venda nº ${r.saleNumber}`,
    });
    if (!f.success) return setErro(f.error.issues[0]?.message ?? 'Confira os dados.');
    criar.mutate(f.data, {
      onSuccess: (c) => router.replace(rota(`/cobrancas/${c.id}`)),
      onError: (e) => setErro(e instanceof Error ? e.message : 'Não deu para criar a cobrança.'),
    });
  };

  return (
    <Page
      titulo="Cobrar pelo Asaas"
      voltar
      semIcones
      rodape={
        <View className="pb-3">
          <Botao titulo="Gerar cobrança" cheio tamanho="lg" carregando={criar.isPending} onPress={enviar} />
        </View>
      }>
      <View className="gap-4">
        <Card className="gap-1">
          <Texto v="corpo">
            {r.customerName} · venda #{r.saleNumber}
          </Texto>
          <Texto v="legenda" cor="inkSoft">
            Falta {formatBRL(r.remainingCents)} · vence {formatDate(r.dueDate)}
          </Texto>
        </Card>
        {conta.data.environment === 'sandbox' ? <Aviso tom="info" texto="Ambiente de teste: ninguém é cobrado de verdade." /> : null}
        {cliente && !cliente.document ? <Aviso tom="aviso" texto="O Asaas pede o CPF ou CNPJ. Cadastre no cliente antes de cobrar." /> : null}
        <CampoMoeda rotulo={`Valor (a partir de ${formatBRL(MIN_CHARGE_CENTS)})`} valor={quanto} onChange={(v) => (setValor(v), setErro(null))} />
        <View className="gap-2">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Forma
          </Texto>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento">
            {CHARGE_METHODS.map((m) => (
              <Chip key={m} rotulo={CHARGE_METHOD_LABEL[m]} ativo={forma === m} onPress={() => setForma(m)} />
            ))}
          </View>
          {taxa > 0 && quanto > 0 ? (
            <Texto v="legenda" cor="inkSoft">
              Cai na conta {formatBRL(netAfterFee(quanto, taxa))} (taxa de {taxa}%).
            </Texto>
          ) : null}
        </View>
        <View className="gap-2">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Vencimento
          </Texto>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Vencimento">
            {r.dueDate > hoje ? <Chip rotulo={`Do fiado (${formatDate(r.dueDate)})`} ativo={prazo === 0} onPress={() => setPrazo(0)} /> : null}
            {[3, 7, 15].map((d) => (
              <Chip key={d} rotulo={`Em ${d} dias`} ativo={prazo === d} onPress={() => setPrazo(d)} />
            ))}
          </View>
        </View>
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </View>
    </Page>
  );
}
