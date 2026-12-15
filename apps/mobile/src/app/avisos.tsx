import { notificationHref, type AppNotification } from '@evo/core';
import { useDismissNotifications, useMarkNotificationsRead, useNotifications, useRestoreNotifications } from '@evo/data';
import { useRouter } from 'expo-router';
import { Bell, CheckCheck, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Deslizavel, ErroTela, Linha, ListaSkeleton, Selo, Vazio } from '@/ui/evo';

export default function Avisos() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useNotifications();
  const marcar = useMarkNotificationsRead();
  const apagar = useDismissNotifications();
  const voltar = useRestoreNotifications();
  const [apagados, setApagados] = useState<string[]>([]);
  const novos = data.filter((n) => !n.read);

  const excluir = (ids?: string[]) => {
    const alvo = ids ?? data.map((n) => n.id);
    if (!alvo.length) return;
    apagar.mutate(ids, { onSuccess: () => setApagados(alvo) });
  };
  const desfazer = () => {
    const ids = apagados;
    setApagados([]);
    voltar.mutate(ids);
  };

  return (
    <PageLista
      titulo="Avisos"
      voltar
      semIcones
      hero={
        data.length ? (
          <View className="flex-row flex-wrap gap-3">
            {novos.length ? <Botao titulo={`Marcar como ${novos.length === 1 ? 'lido' : 'lidos'}`} icone={CheckCheck} variante="escuro" onPress={() => marcar.mutate(undefined)} /> : null}
            <Botao titulo="Limpar tudo" icone={Trash2} variante="escuro" onPress={() => excluir()} />
          </View>
        ) : undefined
      }
      cabecalho={
        apagados.length ? (
          <Aviso tom="info" texto={`${apagados.length} ${apagados.length === 1 ? 'aviso removido' : 'avisos removidos'}.`}>
            <Botao titulo="Desfazer" variante="secundario" carregando={voltar.isPending} onPress={desfazer} />
          </Aviso>
        ) : undefined
      }
      data={data}
      keyExtractor={(n) => n.id}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar os avisos." onTentar={() => void refetch()} />
        ) : (
          <Vazio icone={Bell} titulo="Tudo em dia" texto="Estoque baixo, fiado vencendo, aniversários e clientes parados aparecem aqui." />
        )
      }
      renderItem={({ item: n }: { item: AppNotification }) => (
        <Deslizavel aDireita={{ rotulo: 'Remover', icone: Trash2, tom: 'erro', onAcao: () => excluir([n.id]) }}>
          <Linha
            titulo={n.title}
            apagado={n.read}
            direita={n.read ? null : <Selo texto="Novo" tom="aviso" />}
            onPress={() => {
              if (!n.read) marcar.mutate([n.id]);
              router.push(rota(notificationHref(n)));
            }}
          />
        </Deslizavel>
      )}
    />
  );
}
