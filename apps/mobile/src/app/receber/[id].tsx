import { RECEIVE_METHODS, checkReceive, dueText, formatBRL, formatDate, isoDay, whatsappLink, type ReceiveMethod } from '@evo/core';
import { useFeature, useGatewayAccount, useReceivables, useReceivePayment } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MessageCircle, QrCode } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, CampoMoeda, Card, Chip, ErroTela, Skeleton, Texto } from '@/ui/evo';

export default function ReceberFiado() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useReceivables();
  const receber = useReceivePayment();
  const conta = useGatewayAccount();
  const temCobranca = useFeature('cobranca') && !!conta.data;
  const r = data?.find((x) => x.salePaymentId === id);
  const [valor, setValor] = useState<number | null>(null);
  const [forma, setForma] = useState<ReceiveMethod>('pix');
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ falta: number } | null>(null);

  if (isLoading)
    return (
      <Page titulo="Receber fiado" voltar semIcones>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  if (feito)
    return (
      <Page titulo="Receber fiado" voltar semIcones>
        <View className="gap-4">
          <Aviso tom="sucesso" texto={feito.falta === 0 ? 'Fiado quitado.' : `Recebimento registrado. Ainda faltam ${formatBRL(feito.falta)}.`} />
          <Botao titulo="Voltar para A receber" cheio onPress={() => router.replace(rota('/receber'))} />
        </View>
      </Page>
    );
  if (isError || !r)
    return (
      <Page titulo="Receber fiado" voltar semIcones>
        <ErroTela texto={isError ? 'Não deu para abrir o fiado.' : 'Este fiado já foi quitado ou não existe mais.'} onTentar={() => void refetch()} />
      </Page>
    );

  const quanto = valor ?? r.remainingCents;
  const nome = (r.customerName ?? '').split(' ')[0];
  const cobranca = whatsappLink(
    r.customerPhone,
    `Olá${nome ? `, ${nome}` : ''}! Passando para lembrar do valor de ${formatBRL(r.remainingCents)} da compra #${r.saleNumber}, com vencimento em ${formatDate(r.dueDate)}.`,
  );

  const enviar = async () => {
    const e = checkReceive(quanto, r.remainingCents);
    if (e) return setErro(e);
    try {
      const falta = await receber.mutateAsync({ salePaymentId: r.salePaymentId, amountCents: quanto, method: forma });
      setFeito({ falta });
    } catch (er) {
      setErro(er instanceof Error ? er.message : 'Não deu para registrar o recebimento.');
    }
  };

  return (
    <Page
      titulo="Receber fiado"
      voltar
      semIcones
      rodape={
        <View className="pb-3">
          <Botao titulo="Registrar recebimento" cheio tamanho="lg" onPress={() => void enviar()} carregando={receber.isPending} />
        </View>
      }>
      <View className="gap-4">
        <Card className="gap-1">
          <Texto v="corpo">
            {r.customerName ?? 'Sem cliente'} · venda #{r.saleNumber}
          </Texto>
          <Texto v="num" style={{ fontSize: 32, lineHeight: 36 }}>
            {formatBRL(r.remainingCents)}
          </Texto>
          <Texto v="legenda" cor="inkSoft">
            de {formatBRL(r.amountCents)} · {dueText(r.dueDate, isoDay())} ({formatDate(r.dueDate)})
          </Texto>
        </Card>
        <CampoMoeda rotulo="Quanto o cliente pagou" valor={quanto} onChange={(v) => (setValor(v), setErro(null))} erro={erro ?? undefined} />
        {quanto !== r.remainingCents ? <Botao titulo={`Receber tudo (${formatBRL(r.remainingCents)})`} variante="fantasma" onPress={() => (setValor(null), setErro(null))} /> : null}
        <View className="gap-2">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Como pagou
          </Texto>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Como pagou">
            {RECEIVE_METHODS.map((m) => (
              <Chip key={m.value} rotulo={m.label} ativo={forma === m.value} onPress={() => setForma(m.value)} />
            ))}
          </View>
        </View>
        {temCobranca && r.customerId ? <Botao titulo="Cobrar pelo Asaas (Pix, boleto ou cartão)" icone={QrCode} variante="secundario" cheio onPress={() => router.push(rota(`/cobrancas/nova?fiado=${r.salePaymentId}`))} /> : null}
        {cobranca ? <Botao titulo="Cobrar pelo WhatsApp" icone={MessageCircle} variante="secundario" cheio onPress={() => void Linking.openURL(cobranca)} /> : null}
      </View>
    </Page>
  );
}
