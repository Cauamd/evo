import { dueText, formatBRL, formatDate, isoDay, receivableState, totalRemaining } from '@evo/core';
import { useReceivables, type Receivable } from '@evo/data';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { Busca, ErroCarregar, Item, Selo, Tela, Vazio } from '@/ui/kit';

function Situacao({ r }: { r: Receivable }) {
  const hoje = isoDay();
  const s = receivableState(r.dueDate, hoje);
  return <Selo texto={dueText(r.dueDate, hoje)} tom={s === 'overdue' ? 'erro' : s === 'due_today' ? 'aviso' : 'neutro'} />;
}

export default function AReceber() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useReceivables();
  const [q, setQ] = useState('');
  const lista = useMemo(
    () => data.filter((r) => !q || (r.customerName ?? '').toLowerCase().includes(q.toLowerCase()) || String(r.saleNumber) === q.trim()),
    [data, q],
  );
  const atrasado = data.filter((r) => receivableState(r.dueDate, isoDay()) === 'overdue');

  return (
    <Tela titulo="A receber">
      <View className="flex-row gap-3 px-4 pb-3">
        <View className="flex-1 rounded-dd bg-surface-1 p-3">
          <Text className="text-[13px] text-lav-suave">Total a receber</Text>
          <Text className="text-[22px] font-bold text-lav-clara">{formatBRL(totalRemaining(data))}</Text>
        </View>
        <View className="flex-1 rounded-dd bg-surface-1 p-3">
          <Text className="text-[13px] text-lav-suave">Atrasado</Text>
          <Text className={`text-[22px] font-bold ${atrasado.length ? 'text-erro' : 'text-lav-clara'}`}>{formatBRL(totalRemaining(atrasado))}</Text>
        </View>
      </View>
      <Busca valor={q} onChange={setQ} dica="Buscar cliente" />
      <FlatList
        data={lista}
        keyExtractor={(r) => r.salePaymentId}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#a8a3e3" />}
        ListEmptyComponent={
          isLoading ? (
            <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
          ) : isError ? (
            <ErroCarregar texto="Não deu para carregar o que falta receber." onTentar={() => void refetch()} />
          ) : (
            <Vazio titulo={data.length ? 'Nada aqui' : 'Nada a receber'} texto={data.length ? 'Tente outro nome.' : 'Quando você vender no fiado, o que falta receber aparece aqui, com o vencimento.'} />
          )
        }
        renderItem={({ item: r }) => (
          <Item
            titulo={r.customerName ?? 'Sem cliente'}
            detalhe={`#${r.saleNumber} · vence ${formatDate(r.dueDate)} · ${formatBRL(r.remainingCents)}${r.receivedCents > 0 ? ` (já pagou ${formatBRL(r.receivedCents)})` : ''}`}
            direita={<Situacao r={r} />}
            onPress={() => router.push({ pathname: '/receber/[id]', params: { id: r.salePaymentId } })}
          />
        )}
      />
    </Tela>
  );
}
