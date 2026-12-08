import { RECEIVE_METHODS, checkReceive, dueText, formatBRL, formatDate, isoDay, whatsappLink, type ReceiveMethod } from '@evo/core';
import { useReceivables, useReceivePayment } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from 'react-native';

import { Aviso, Botao, Carregando } from '@/ui/primitives';
import { CampoValor, Chip, ErroCarregar, Tela } from '@/ui/kit';

export default function ReceberFiado() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useReceivables();
  const receber = useReceivePayment();
  const r = data?.find((x) => x.salePaymentId === id);
  const [valor, setValor] = useState<number | null>(null);
  const [forma, setForma] = useState<ReceiveMethod>('pix');
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ falta: number } | null>(null);

  if (isLoading) return <Carregando />;
  if (feito)
    return (
      <Tela titulo="Receber fiado">
        <View className="gap-4 px-4">
          <Aviso tom="sucesso" texto={feito.falta === 0 ? 'Fiado quitado.' : `Recebimento registrado. Ainda faltam ${formatBRL(feito.falta)}.`} />
          <Botao titulo="Voltar para A receber" onPress={() => router.replace('/receber')} />
        </View>
      </Tela>
    );
  if (isError || !r)
    return (
      <Tela titulo="Receber fiado">
        <ErroCarregar texto={isError ? 'Não deu para abrir o fiado.' : 'Este fiado já foi quitado ou não existe mais.'} onTentar={() => void refetch()} />
      </Tela>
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
    <Tela titulo="Receber fiado">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-4 px-4 pb-10" keyboardShouldPersistTaps="handled">
          <View className="gap-1 rounded-dd bg-surface-1 p-4">
            <Text className="text-[16px] text-lav-clara">{r.customerName ?? 'Sem cliente'} · venda #{r.saleNumber}</Text>
            <Text className="text-[30px] font-bold text-lav-clara">{formatBRL(r.remainingCents)}</Text>
            <Text className="text-[13px] text-lav-suave">
              de {formatBRL(r.amountCents)} · {dueText(r.dueDate, isoDay())} ({formatDate(r.dueDate)})
            </Text>
          </View>
          <CampoValor rotulo="Quanto o cliente pagou" valor={quanto} onChange={(v) => (setValor(v), setErro(null))} erro={erro ?? undefined} />
          {quanto !== r.remainingCents ? <Botao titulo={`Receber tudo (${formatBRL(r.remainingCents)})`} variante="secundario" onPress={() => (setValor(null), setErro(null))} /> : null}
          <View className="gap-2">
            <Text className="text-[14px] font-medium text-lav-suave">Como pagou</Text>
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Como pagou">
              {RECEIVE_METHODS.map((m) => (
                <Chip key={m.value} texto={m.label} ativo={forma === m.value} onPress={() => setForma(m.value)} />
              ))}
            </View>
          </View>
          <Botao titulo="Registrar recebimento" onPress={() => void enviar()} carregando={receber.isPending} />
          {cobranca ? <Botao titulo="Cobrar pelo WhatsApp" variante="secundario" onPress={() => void Linking.openURL(cobranca)} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Tela>
  );
}
