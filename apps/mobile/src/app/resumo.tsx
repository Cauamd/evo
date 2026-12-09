import { PAYMENT_METHOD_LABELS, formatBRL, periodRange, type PeriodPreset } from '@evo/core';
import { useSalesSummary } from '@evo/data';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Chip, ErroCarregar, Tela } from '@/ui/kit';

const PERIODOS: { valor: PeriodPreset; texto: string }[] = [
  { valor: 'today', texto: 'Hoje' },
  { valor: 'month', texto: 'Este mês' },
  { valor: 'year', texto: 'Este ano' },
];

function Cartao({ titulo, valor, destaque }: { titulo: string; valor: string; destaque?: boolean }) {
  return (
    <View className="flex-1 rounded-dd bg-surface-1 p-3">
      <Text className="text-[13px] text-lav-suave">{titulo}</Text>
      <Text className={`text-[20px] font-bold ${destaque ? 'text-sucesso' : 'text-lav-clara'}`}>{valor}</Text>
    </View>
  );
}

export default function Resumo() {
  const [periodo, setPeriodo] = useState<PeriodPreset>('month');
  const { from, to } = periodRange(periodo);
  const { data: s, isLoading, isError, refetch } = useSalesSummary(from, to, periodo === 'year' ? 'month' : 'day');

  return (
    <Tela titulo="Resumo de vendas">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="max-h-16 grow-0" contentContainerClassName="gap-2 px-4 pb-3">
        {PERIODOS.map((p) => (
          <Chip key={p.valor} texto={p.texto} ativo={periodo === p.valor} onPress={() => setPeriodo(p.valor)} />
        ))}
      </ScrollView>
      {isLoading ? (
        <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
      ) : isError || !s ? (
        <ErroCarregar texto="Não deu para carregar o resumo." onTentar={() => void refetch()} />
      ) : (
        <ScrollView contentContainerClassName="gap-3 px-4 pb-8">
          <View className="flex-row gap-3">
            <Cartao titulo="Vendido" valor={formatBRL(s.totalCents)} />
            <Cartao titulo="Entrou" valor={formatBRL(s.receivedCents)} />
          </View>
          <View className="flex-row gap-3">
            <Cartao titulo={`${s.count} ${s.count === 1 ? 'venda' : 'vendas'}`} valor={`Média ${formatBRL(s.averageCents)}`} />
            <Cartao titulo="Fiado em aberto" valor={formatBRL(s.fiadoOpenCents)} />
          </View>
          {s.profitCents != null ? <Cartao titulo="Lucro estimado" valor={formatBRL(s.profitCents)} destaque={s.profitCents >= 0} /> : null}
          {s.byMethod.length ? (
            <View className="gap-2 rounded-dd bg-surface-1 p-3">
              <Text className="text-[14px] font-semibold text-lav-clara">Por forma de pagamento</Text>
              {s.byMethod.map((m) => (
                <View key={m.method} className="flex-row justify-between">
                  <Text className="text-[15px] text-lav-suave">{PAYMENT_METHOD_LABELS[m.method] ?? m.method}</Text>
                  <Text className="text-[15px] text-lav-clara">{formatBRL(m.amountCents)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text className="py-6 text-center text-lav-suave">Nenhuma venda nesse período.</Text>
          )}
          {s.topProducts.length ? (
            <View className="gap-2 rounded-dd bg-surface-1 p-3">
              <Text className="text-[14px] font-semibold text-lav-clara">Mais vendidos</Text>
              {s.topProducts.slice(0, 5).map((p) => (
                <View key={p.productId} className="flex-row justify-between gap-3">
                  <Text className="flex-1 text-[15px] text-lav-suave" numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text className="text-[15px] text-lav-clara">{p.quantity} un.</Text>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </Tela>
  );
}
