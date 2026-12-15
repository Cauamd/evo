import { formatDateTime, HISTORY_ENTITIES, historyEntityLabel, historyValueText, type HistoryEntity, type HistoryEntry } from '@evo/core';
import { useFeature, useHistoryEntries, usePermissions } from '@evo/data';
import { History } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Card, Chips, ErroTela, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

type Filtro = HistoryEntity | 'todos';

/** Histórico de alterações no app (F4 T11): só consulta. Voltar um campo e o backup ficam na web. */
export default function Historico() {
  const permitido = useFeature('backup-diario');
  const { isOwner } = usePermissions();
  const [f, setF] = useState<Filtro>('todos');
  const q = useHistoryEntries(f === 'todos' ? null : f, permitido && isOwner);

  if (!permitido || !isOwner)
    return (
      <Page titulo="Histórico de alterações" voltar>
        <Vazio
          icone={History}
          titulo={isOwner ? 'Faz parte do plano Deluxe' : 'Só o dono vê o histórico'}
          texto="Quem mudou o quê em produtos, preços, estoque, clientes e vendas, com o antes e o depois."
        />
      </Page>
    );

  return (
    <PageLista
      titulo="Histórico de alterações"
      voltar
      cabecalho={
        <View className="gap-3 pb-3">
          <Aviso tom="info" texto="Para voltar uma alteração ou baixar o backup, use o computador (Configurações → Segurança)." />
          <Chips<Filtro>
            valor={f}
            onChange={setF}
            rotulo="Filtrar histórico"
            quebrar
            opcoes={[{ id: 'todos', rotulo: 'Tudo' }, ...HISTORY_ENTITIES.map((e) => ({ id: e.id, rotulo: e.label }))]}
          />
        </View>
      }
      data={q.data ?? []}
      keyExtractor={(e: HistoryEntry) => String(e.id)}
      onRefresh={() => void q.refetch()}
      refreshing={q.isRefetching}
      vazio={
        q.isLoading ? (
          <ListaSkeleton />
        ) : q.isError ? (
          <ErroTela texto="Não deu para carregar o histórico." onTentar={() => void q.refetch()} />
        ) : (
          <Vazio icone={History} titulo="Nada alterado ainda" texto="Quando alguém mudar um produto, preço, estoque, cliente ou venda, aparece aqui." />
        )
      }
      renderItem={({ item: e }: { item: HistoryEntry }) => (
        <Card className="mb-2 gap-1.5" style={e.revertedAt ? { opacity: 0.6 } : undefined}>
          <View className="flex-row items-center gap-2">
            <Selo texto={historyEntityLabel(e.entity)} tom="indigo" />
            <Texto v="corpo" peso={600} style={{ flex: 1 }} numberOfLines={1}>
              {e.title}
            </Texto>
          </View>
          <Texto v="legenda" cor="inkSoft">
            {e.userName} · {formatDateTime(e.createdAt)}
          </Texto>
          {e.changes.map((c) => (
            <Texto key={c.field} v="legenda">
              {c.label}:{' '}
              {e.table === 'stock_movements'
                ? historyValueText(c.field, c.after, c.afterText)
                : `${historyValueText(c.field, c.before, c.beforeText)} → ${historyValueText(c.field, c.after, c.afterText)}`}
              {e.revertedFields.includes(c.field) ? ' (voltou)' : ''}
            </Texto>
          ))}
        </Card>
      )}
    />
  );
}
