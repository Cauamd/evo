import { stockStatus } from '@evo/core';
import { useModuleLevel, useModules, usePermissions, useProducts } from '@evo/data';
import { useRouter } from 'expo-router';
import { ClipboardList, PackageOpen, ShoppingBasket } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { BarraEstoque, Botao, Busca, Chips, ErroTela, Linha, ListaSkeleton, SeloEstoque, Texto, Vazio } from '@/ui/evo';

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
  const repor = has('purchases') && can('see_costs');

  return (
    <PageLista
      titulo="Estoque"
      voltar
      hero={
        <View className="gap-4">
          <Chips
            rotulo="Filtrar"
            valor={filtro}
            onChange={setFiltro}
            opcoes={[
              { id: 'todos', rotulo: 'Todos' },
              { id: 'acabando', rotulo: 'Acabando', contagem: acabando },
              { id: 'sem', rotulo: 'Sem estoque', contagem: sem },
            ]}
          />
          {repor || contagem ? (
            <View className="flex-row flex-wrap gap-3">
              {repor ? <Botao titulo="O que repor" icone={ShoppingBasket} variante="escuro" onPress={() => router.push({ pathname: '/compras', params: { aba: 'repor' } })} /> : null}
              {contagem ? <Botao titulo="Contagem" icone={ClipboardList} variante="escuro" onPress={() => router.push(rota('/estoque/contagem'))} /> : null}
            </View>
          ) : null}
        </View>
      }
      sticky={<Busca valor={q} onChange={setQ} dica="Buscar item" />}
      data={lista}
      keyExtractor={(p) => p.id}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar o estoque." onTentar={() => void refetch()} />
        ) : (
          <Vazio icone={PackageOpen} titulo={controlados.length ? 'Nada aqui' : 'Nenhum item com estoque'} texto={controlados.length ? 'Tente outro filtro.' : 'Cadastre produtos com "Controlar estoque" ligado.'} />
        )
      }
      renderItem={({ item: p }) => (
        <Linha
          titulo={p.name}
          detalhe={
            <View className="gap-1.5">
              <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                {p.kind === 'supply' ? 'Insumo' : p.categoryName || 'Produto'}
              </Texto>
              <BarraEstoque p={p} />
            </View>
          }
          direita={<SeloEstoque p={p} />}
          onPress={() => router.push(rota(`/estoque/${p.id}`))}
        />
      )}
    />
  );
}
