import { PRODUCT_KINDS, formatBRL, profitOf, variantLabel, type ProductKind } from '@evo/core';
import { usePermissions, useProducts } from '@evo/data';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, Text } from 'react-native';

import { BotaoIcone, Busca, Chip, ErroCarregar, Item, Tela, Vazio } from '@/ui/kit';
import { SeloEstoque } from '@/ui/estoque';
import { Botao } from '@/ui/primitives';

export default function Produtos() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useProducts();
  const { can } = usePermissions();
  const verCusto = can('see_costs');
  const [tipo, setTipo] = useState<ProductKind>('product');
  const [q, setQ] = useState('');
  const lista = useMemo(
    () =>
      data
        .filter((p) => p.kind === tipo && p.active)
        .filter((p) => !q || `${p.name} ${p.categoryName} ${p.sku ?? ''}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data, tipo, q],
  );
  const podeEditar = can('edit_products');

  return (
    <Tela
      titulo="Produtos"
      acao={podeEditar ? <BotaoIcone icone="add" rotulo="Novo cadastro" onPress={() => router.push({ pathname: '/produtos/form', params: { tipo } })} /> : null}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="max-h-16 grow-0" contentContainerClassName="gap-2 px-4 pb-3">
        {PRODUCT_KINDS.map((k) => (
          <Chip key={k.value} texto={k.plural} ativo={tipo === k.value} onPress={() => setTipo(k.value)} />
        ))}
      </ScrollView>
      <Busca valor={q} onChange={setQ} dica="Buscar por nome, código ou categoria" />
      <FlatList
        data={lista}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#a8a3e3" />}
        ListEmptyComponent={
          isLoading ? (
            <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
          ) : isError ? (
            <ErroCarregar texto="Não deu para carregar os produtos." onTentar={() => void refetch()} />
          ) : (
            <Vazio
              titulo={q ? 'Nada encontrado' : 'Nenhum cadastro ainda'}
              texto={q ? 'Tente outro nome.' : 'Cadastre o primeiro em 20 segundos: nome, preço e quanto tem em estoque.'}
              acao={podeEditar && !q ? <Botao titulo="Cadastrar" onPress={() => router.push({ pathname: '/produtos/form', params: { tipo } })} /> : null}
            />
          )
        }
        renderItem={({ item: p }) => (
          <Item
            titulo={p.name}
            detalhe={
              [
                p.kind !== 'supply' ? formatBRL(p.priceCents) : null,
                verCusto && p.kind !== 'supply' && p.costCents != null && p.priceCents > 0 ? `lucro ${formatBRL(profitOf(p.priceCents, p.costCents).profitCents)} (${profitOf(p.priceCents, p.costCents).percent.toFixed(0)}%)` : null,
                p.parentId ? `variação ${variantLabel(p.variant)}`.trim() : p.categoryName || null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Sem categoria'
            }
            direita={<SeloEstoque p={p} />}
            onPress={podeEditar ? () => router.push({ pathname: '/produtos/form', params: { id: p.id } }) : undefined}
          />
        )}
      />
    </Tela>
  );
}
