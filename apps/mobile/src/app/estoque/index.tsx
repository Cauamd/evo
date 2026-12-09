import { stockStatus } from '@evo/core';
import { useModuleLevel, useModules, usePermissions, useProducts } from '@evo/data';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Busca, Chip, ErroCarregar, Item, Tela, Vazio } from '@/ui/kit';
import { SeloEstoque } from '@/ui/estoque';
import { LinkTexto } from '@/ui/primitives';

type Filtro = 'todos' | 'acabando' | 'sem';

export default function Estoque() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useProducts();
  const { has } = useModules();
  const { can } = usePermissions();
  const contagem = useModuleLevel('stock', 'avancado');
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const controlados = useMemo(() => data.filter((p) => p.trackStock && p.active), [data]);
  const lista = controlados
    .filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()))
    .filter((p) => filtro === 'todos' || stockStatus(p.stock, p.minStock) === (filtro === 'acabando' ? 'low' : 'out'))
    .sort((a, b) => a.name.localeCompare(b.name));
  const acabando = controlados.filter((p) => stockStatus(p.stock, p.minStock) === 'low').length;
  const sem = controlados.filter((p) => stockStatus(p.stock, p.minStock) === 'out').length;

  return (
    <Tela titulo="Estoque">
      <View className="flex-row gap-2 px-4 pb-3" accessibilityRole="radiogroup" accessibilityLabel="Filtrar">
        <Chip texto="Todos" ativo={filtro === 'todos'} onPress={() => setFiltro('todos')} />
        <Chip texto={`Acabando (${acabando})`} ativo={filtro === 'acabando'} onPress={() => setFiltro('acabando')} />
        <Chip texto={`Sem (${sem})`} ativo={filtro === 'sem'} onPress={() => setFiltro('sem')} />
      </View>
      {has('purchases') && can('see_costs') ? (
        <View className="px-4 pb-1">
          <LinkTexto texto="O que repor" onPress={() => router.push({ pathname: '/compras', params: { aba: 'repor' } })} />
        </View>
      ) : null}
      {contagem ? (
        <View className="px-4 pb-1">
          <LinkTexto texto="Contagem de inventário" onPress={() => router.push(rota('/estoque/contagem'))} />
        </View>
      ) : null}
      <Busca valor={q} onChange={setQ} dica="Buscar item" />
      <FlatList
        data={lista}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#a8a3e3" />}
        ListEmptyComponent={
          isLoading ? (
            <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
          ) : isError ? (
            <ErroCarregar texto="Não deu para carregar o estoque." onTentar={() => void refetch()} />
          ) : (
            <Vazio titulo={controlados.length ? 'Nada aqui' : 'Nenhum item com estoque'} texto={controlados.length ? 'Tente outro filtro.' : 'Cadastre produtos com “Controlar estoque” ligado.'} />
          )
        }
        renderItem={({ item: p }) => (
          <Item titulo={p.name} detalhe={p.kind === 'supply' ? 'Insumo' : p.categoryName || 'Produto'} direita={<SeloEstoque p={p} />} onPress={() => router.push(`/estoque/${p.id}`)} />
        )}
      />
    </Tela>
  );
}
