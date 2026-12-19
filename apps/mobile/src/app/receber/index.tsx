import { dueText, formatBRL, formatDate, isoDay, receivableState, totalRemaining } from '@evo/core';
import { useReceivables, type Receivable } from '@evo/data';
import { useRouter } from 'expo-router';
import { HandCoins } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { Avatar, Busca, ErroTela, Linha, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

function Situacao({ r }: { r: Receivable }) {
  const hoje = isoDay();
  const s = receivableState(r.dueDate, hoje);
  return <Selo texto={dueText(r.dueDate, hoje)} tom={s === 'overdue' ? 'erro' : s === 'due_today' ? 'aviso' : 'neutro'} />;
}

export default function AReceber() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useReceivables();
  const [q, setQ] = useState('');
  const lista = useMemo(() => data.filter((r) => !q || (r.customerName ?? '').toLowerCase().includes(q.toLowerCase()) || String(r.saleNumber) === q.trim()), [data, q]);
  const atrasado = data.filter((r) => receivableState(r.dueDate, isoDay()) === 'overdue');

  return (
    <PageLista
      titulo="A receber"
      voltar
      hero={
        <View className="flex-row gap-6">
          <View>
            <Texto v="legenda" cor="lavSuave">
              Total a receber
            </Texto>
            <Texto v="num" cor="lavClara" style={{ fontSize: 28, lineHeight: 32 }}>
              {formatBRL(totalRemaining(data))}
            </Texto>
          </View>
          <View>
            <Texto v="legenda" cor="lavSuave">
              Atrasado
            </Texto>
            <Texto v="num" cor={atrasado.length ? 'erro' : 'lavClara'} style={{ fontSize: 28, lineHeight: 32 }}>
              {formatBRL(totalRemaining(atrasado))}
            </Texto>
          </View>
        </View>
      }
      sticky={<Busca valor={q} onChange={setQ} dica="Buscar cliente" />}
      data={lista}
      keyExtractor={(r) => r.salePaymentId}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar o que falta receber." onTentar={() => void refetch()} />
        ) : (
          <Vazio icone={HandCoins} titulo={data.length ? 'Nada aqui' : 'Nada a receber'} texto={data.length ? 'Tente outro nome.' : 'Quando você vender no fiado, o que falta receber aparece aqui, com o vencimento.'} />
        )
      }
      renderItem={({ item: r }) => (
        <Linha
          titulo={r.customerName ?? 'Sem cliente'}
          detalhe={`#${r.saleNumber} · ${formatDate(r.dueDate)}${r.receivedCents > 0 ? ` · já pagou ${formatBRL(r.receivedCents)}` : ''}`}
          esquerda={<Avatar nome={r.customerName ?? '?'} />}
          direita={
            <View className="items-end gap-1">
              <Texto v="dado" style={{ fontSize: 14 }}>
                {formatBRL(r.remainingCents)}
              </Texto>
              <Situacao r={r} />
            </View>
          }
          rotulo={`${r.customerName ?? 'Sem cliente'}, venda ${r.saleNumber}, falta ${formatBRL(r.remainingCents)}, vence ${formatDate(r.dueDate)}`}
          onPress={() => router.push(rota(`/receber/${r.salePaymentId}`))}
        />
      )}
    />
  );
}
