import { notificationHref } from '@evo/core';
import { useMarkNotificationsRead, useNotifications } from '@evo/data';
import { useRouter } from 'expo-router';
import { FlatList, RefreshControl, Text } from 'react-native';

import { ErroCarregar, Item, Selo, Tela, Vazio } from '@/ui/kit';
import { Botao } from '@/ui/primitives';

export default function Avisos() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useNotifications();
  const marcar = useMarkNotificationsRead();
  const novos = data.filter((n) => !n.read);

  return (
    <Tela titulo="Avisos">
      {novos.length ? (
        <Text className="px-4 pb-2">
          <Text className="text-[14px] text-lav-suave" onPress={() => marcar.mutate(undefined)} accessibilityRole="button">
            Marcar {novos.length === 1 ? 'o aviso' : `os ${novos.length} avisos`} como {novos.length === 1 ? 'lido' : 'lidos'}
          </Text>
        </Text>
      ) : null}
      <FlatList
        data={data}
        keyExtractor={(n) => n.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#a8a3e3" />}
        ListEmptyComponent={
          isLoading ? (
            <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
          ) : isError ? (
            <ErroCarregar texto="Não deu para carregar os avisos." onTentar={() => void refetch()} />
          ) : (
            <Vazio titulo="Tudo em dia" texto="Estoque baixo e fiado vencendo aparecem aqui." acao={<Botao titulo="Voltar" onPress={() => router.back()} />} />
          )
        }
        renderItem={({ item: n }) => (
          <Item
            titulo={n.title}
            apagado={n.read}
            direita={n.read ? null : <Selo texto="Novo" tom="aviso" />}
            onPress={() => {
              if (!n.read) marcar.mutate([n.id]);
              router.push(notificationHref(n));
            }}
          />
        )}
      />
    </Tela>
  );
}
