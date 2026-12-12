import { auditText, formatDateTime } from '@evo/core';
import { useAuditEntries, useCompany } from '@evo/data';
import { History } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Botao, ErroTela, Linha, ListaSkeleton, Vazio } from '@/ui/evo';

const POR_PAGINA = 50;

/** Registro de alterações: só consulta, só o dono. Quem cancelou venda, ajustou estoque, mudou preço e permissões. */
export default function Auditoria() {
  const { active } = useCompany();
  const [antes, setAntes] = useState<number[]>([]);
  const cursor = antes[antes.length - 1];
  const { data = [], isLoading, isError, refetch, isRefetching } = useAuditEntries(cursor, POR_PAGINA);

  if (active?.role !== 'owner')
    return (
      <Page titulo="Registro" voltar>
        <Vazio icone={History} titulo="Só o dono vê o registro" texto="Peça ao dono da empresa para abrir esta tela." />
      </Page>
    );

  return (
    <PageLista
      titulo="Registro de alterações"
      voltar
      data={data}
      keyExtractor={(e) => String(e.id)}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar o registro." onTentar={() => void refetch()} />
        ) : (
          <Vazio icone={History} titulo="Nada registrado ainda" texto="Cancelamentos, ajustes de estoque, mudanças de preço e de permissões aparecem aqui." />
        )
      }
      renderItem={({ item: e }) => <Linha titulo={auditText(e)} detalhe={`${formatDateTime(e.createdAt)} · ${e.userName}`} />}
      rodape={
        antes.length > 0 || data.length === POR_PAGINA ? (
          <View className="flex-row gap-2 pb-3">
            <View className="flex-1">
              <Botao titulo="Mais recentes" variante="secundario" cheio desabilitado={antes.length === 0} onPress={() => setAntes((b) => b.slice(0, -1))} />
            </View>
            <View className="flex-1">
              <Botao titulo="Mais antigas" variante="secundario" cheio desabilitado={data.length < POR_PAGINA} onPress={() => setAntes((b) => [...b, data[data.length - 1]!.id])} />
            </View>
          </View>
        ) : undefined
      }
    />
  );
}
