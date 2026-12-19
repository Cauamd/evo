import { CHARGE_METHODS, CHARGE_METHOD_LABEL, MIN_CHARGE_CENTS, addDays, chargeFormSchema, formatBRL, formatDate, isoDay, mascararTelefone, netAfterFee, type ChargeMethod } from '@evo/core';
import { useCreateCharge, useCustomers, useFeature, useGatewayAccount, useReceivables, type Receivable } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { TelaBloqueada } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, CampoMoeda, Card, Chip, ErroTela, Seletor, Skeleton, Texto } from '@/ui/evo';

/** Nova cobrança pelo Asaas: de um fiado (`?fiado=`) ou avulsa, para qualquer cliente. */
export default function NovaCobranca() {
  const { fiado, cliente } = useLocalSearchParams<{ fiado?: string; cliente?: string }>();
  const router = useRouter();
  const permitido = useFeature('cobranca');
  const receber = useReceivables();
  const conta = useGatewayAccount();
  const r = fiado ? receber.data?.find((x) => x.salePaymentId === fiado) : undefined;

  if (!permitido) return <TelaBloqueada titulo="Nova cobrança" recurso="cobranca" />;
  const moldura = (filho: React.ReactNode) => (
    <Page titulo="Nova cobrança" voltar semIcones>
      {filho}
    </Page>
  );
  if (receber.isLoading || conta.isLoading) return moldura(<Skeleton className="h-40 rounded-card" />);
  if (conta.isError || receber.isError) return moldura(<ErroTela texto="Não deu para carregar os dados da cobrança." onTentar={() => void Promise.all([conta.refetch(), receber.refetch()])} />);
  if (fiado && !r?.customerId) return moldura(<ErroTela texto={!r ? 'Este fiado já foi quitado ou não existe mais.' : 'Fiado sem cliente: não dá para cobrar.'} onTentar={() => void receber.refetch()} />);
  if (!conta.data)
    return moldura(
      <Aviso tom="info" texto="Ligue a conta Asaas do seu negócio para gerar cobranças. O dinheiro cai direto nela.">
        <Botao titulo="Ligar o Asaas" variante="secundario" onPress={() => router.push(rota('/cobrancas/conta'))} />
      </Aviso>,
    );
  return <Formulario key={r?.salePaymentId ?? 'avulsa'} fiado={r} clienteInicial={r?.customerId ?? cliente ?? null} taxas={conta.data.fees} teste={conta.data.environment === 'sandbox'} />;
}

function Formulario({ fiado: r, clienteInicial, taxas, teste }: { fiado: Receivable | undefined; clienteInicial: string | null; taxas: Record<ChargeMethod, number>; teste: boolean }) {
  const router = useRouter();
  const clientes = useCustomers();
  const criar = useCreateCharge();
  const hoje = isoDay();
  const [clienteId, setClienteId] = useState(clienteInicial ?? '');
  const [valor, setValor] = useState(r?.remainingCents ?? 0);
  const [descricao, setDescricao] = useState(r ? `Fiado da venda nº ${r.saleNumber}` : '');
  const [forma, setForma] = useState<ChargeMethod>('pix');
  const [prazo, setPrazo] = useState(3);
  const [erros, setErros] = useState<Record<string, string>>({});

  const ativos = (clientes.data ?? []).filter((c) => c.active || c.id === clienteId);
  const cliente = ativos.find((c) => c.id === clienteId);
  const vencimento = r && r.dueDate > hoje && prazo === 0 ? r.dueDate : addDays(hoje, prazo || 3);
  const taxa = taxas[forma];

  const enviar = () => {
    if (r && valor > r.remainingCents) return setErros({ amountCents: `Falta receber ${formatBRL(r.remainingCents)} desse fiado.` });
    const f = chargeFormSchema.safeParse({ customerId: clienteId, salePaymentId: r?.salePaymentId ?? null, amountCents: valor, method: forma, dueOn: vencimento, description: descricao });
    if (!f.success) {
      const e: Record<string, string> = {};
      for (const i of f.error.issues) e[String(i.path[0])] ??= i.message;
      return setErros(e);
    }
    setErros({});
    criar.mutate(f.data, {
      onSuccess: (c) => router.replace(rota(`/cobrancas/${c.id}`)),
      onError: (e) => setErros({ geral: e instanceof Error ? e.message : 'Não deu para criar a cobrança.' }),
    });
  };
  const geral = erros.geral ?? erros.dueOn ?? (r ? erros.customerId ?? erros.description : undefined);

  return (
    <Page titulo="Nova cobrança" voltar semIcones rodapeFixo={<Botao titulo="Gerar cobrança" cheio tamanho="lg" carregando={criar.isPending} onPress={enviar} />}>
      <View className="gap-4">
        {r ? (
          <Card className="gap-1">
            <Texto v="corpo">
              {r.customerName} · venda #{r.saleNumber}
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              Falta {formatBRL(r.remainingCents)} · vence {formatDate(r.dueDate)}
            </Texto>
          </Card>
        ) : (
          <Seletor
            rotulo="Cliente"
            valor={clienteId}
            opcoes={ativos.map((c) => ({ id: c.id, rotulo: c.name, detalhe: c.phone ? mascararTelefone(c.phone) : 'Sem telefone' }))}
            onChange={setClienteId}
            erro={erros.customerId}
            vazio="Escolha o cliente"
          />
        )}
        {teste ? <Aviso tom="info" texto="Ambiente de teste: ninguém é cobrado de verdade." /> : null}
        {cliente && !cliente.document ? <Aviso tom="aviso" texto="O Asaas pede o CPF ou CNPJ. Cadastre no cliente antes de cobrar." /> : null}
        <CampoMoeda rotulo={`Valor (a partir de ${formatBRL(MIN_CHARGE_CENTS)})`} valor={valor} onChange={setValor} erro={erros.amountCents} />
        {r ? null : <Campo rotulo="O que está sendo cobrado" value={descricao} onChangeText={setDescricao} maxLength={200} placeholder="Ex.: serviço de agosto" erro={erros.description} />}
        <View className="gap-2">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Forma
          </Texto>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento">
            {CHARGE_METHODS.map((m) => (
              <Chip key={m} rotulo={CHARGE_METHOD_LABEL[m]} ativo={forma === m} onPress={() => setForma(m)} />
            ))}
          </View>
          {taxa > 0 && valor > 0 ? (
            <Texto v="legenda" cor="inkSoft">
              Cai na conta {formatBRL(netAfterFee(valor, taxa))} (taxa de {String(taxa).replace('.', ',')}%).
            </Texto>
          ) : null}
        </View>
        <View className="gap-2">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Vencimento
          </Texto>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Vencimento">
            {r && r.dueDate > hoje ? <Chip rotulo={`Do fiado (${formatDate(r.dueDate)})`} ativo={prazo === 0} onPress={() => setPrazo(0)} /> : null}
            {[3, 7, 15, 30].map((d) => (
              <Chip key={d} rotulo={`Em ${d} dias`} ativo={prazo === d} onPress={() => setPrazo(d)} />
            ))}
          </View>
          <Texto v="legenda" cor="inkSoft">
            Vence em {formatDate(vencimento)}.
          </Texto>
        </View>
        {geral ? <Aviso tom="erro" texto={geral} /> : null}
      </View>
    </Page>
  );
}
