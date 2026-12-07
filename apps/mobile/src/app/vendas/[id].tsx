import { formatBRL, formatDateTime, formatQuantity, paymentLabel } from '@evo/core';
import { useCancelSale, usePermissions, useSale } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Aviso, Botao, Campo, Carregando } from '@/ui/primitives';
import { ErroCarregar, Selo, Tela } from '@/ui/kit';

export default function DetalheVenda() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: s, isLoading, isError, refetch } = useSale(id ?? null);
  const { can } = usePermissions();
  const cancelar = useCancelSale();
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  if (isLoading) return <Carregando />;
  if (isError || !s)
    return (
      <Tela titulo="Venda">
        <ErroCarregar texto="Não deu para abrir a venda." onTentar={() => void refetch()} />
      </Tela>
    );

  const confirmar = async () => {
    if (motivo.trim().length < 3) return setErro('Escreva o motivo do cancelamento.');
    try {
      await cancelar.mutateAsync({ id: s.id, reason: motivo.trim() });
      setCancelando(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para cancelar.');
    }
  };

  return (
    <Tela titulo={`Venda #${s.number}`}>
      <ScrollView contentContainerClassName="gap-4 px-4 pb-10">
        <View className="flex-row items-center justify-between">
          <Text className="text-[14px] text-lav-suave">{formatDateTime(s.soldAt)}</Text>
          {s.status === 'canceled' ? <Selo texto="Cancelada" tom="erro" /> : <Selo texto="Confirmada" tom="sucesso" />}
        </View>
        <Text className="text-[16px] text-lav-clara">{s.customerName ?? 'Sem cliente'}</Text>
        <View className="rounded-dd bg-surface-1 p-3">
          {s.items.map((it) => (
            <View key={it.id} className="flex-row justify-between gap-3 border-b border-border-strong/60 py-2 last:border-b-0">
              <Text className="flex-1 text-[15px] text-lav-clara">
                {formatQuantity(it.quantity)} × {it.description}
              </Text>
              <Text className="text-[15px] text-lav-clara">{formatBRL(it.totalCents)}</Text>
            </View>
          ))}
          {s.discountCents > 0 ? <Text className="pt-2 text-right text-[13px] text-lav-suave">Desconto −{formatBRL(s.discountCents)}</Text> : null}
          {s.surchargeCents > 0 ? <Text className="pt-1 text-right text-[13px] text-lav-suave">Acréscimo +{formatBRL(s.surchargeCents)}</Text> : null}
          <Text className="pt-2 text-right text-[18px] font-bold text-lav-clara">Total {formatBRL(s.totalCents)}</Text>
        </View>
        <Text className="text-[14px] text-lav-suave">Pagamento: {s.payments.map((p) => `${paymentLabel(p.method)} ${formatBRL(p.amountCents)}`).join(' + ')}</Text>
        {s.status === 'canceled' ? <Text className="text-[14px] text-erro">Motivo: {s.cancelReason}</Text> : null}

        {s.status === 'confirmed' && can('cancel_sales') ? (
          cancelando ? (
            <View className="gap-3">
              <Text className="text-[15px] text-lav-clara">A venda fica no histórico como cancelada e os itens voltam para o estoque. Não dá para desfazer.</Text>
              <Campo rotulo="Motivo" value={motivo} onChangeText={(t) => (setMotivo(t), setErro(null))} placeholder="Ex.: cliente desistiu" />
              {erro ? <Aviso tom="erro" texto={erro} /> : null}
              <Botao titulo="Cancelar venda" onPress={() => void confirmar()} carregando={cancelar.isPending} />
              <Botao titulo="Voltar" variante="secundario" onPress={() => setCancelando(false)} />
            </View>
          ) : (
            <Botao titulo="Cancelar venda" variante="secundario" onPress={() => setCancelando(true)} />
          )
        ) : null}
      </ScrollView>
    </Tela>
  );
}
