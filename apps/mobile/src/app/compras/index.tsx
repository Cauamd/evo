import { formatBRL, formatDate, formatQuantity } from '@evo/core';
import { usePermissions, usePurchases, useRestockList, type Purchase } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { BotaoIcone, Chip, ErroCarregar, Item, Selo, Tela, Vazio } from '@/ui/kit';
import { Carregando } from '@/ui/primitives';

type Aba = 'compras' | 'repor';

function situacao(p: Purchase): { texto: string; tom: 'aviso' | 'erro' | 'sucesso' | 'neutro' } {
  if (p.status === 'canceled') return { texto: 'Cancelada', tom: 'neutro' };
  if (!p.receivedAt) return { texto: 'A receber', tom: 'aviso' };
  if (!p.paidAt) return { texto: 'A pagar', tom: 'aviso' };
  return { texto: 'Paga', tom: 'sucesso' };
}

export default function Compras() {
  const router = useRouter();
  const { aba: abaInicial } = useLocalSearchParams<{ aba?: string }>();
  const { can, loading: permLoading } = usePermissions();
  const [aba, setAba] = useState<Aba>(abaInicial === 'repor' ? 'repor' : 'compras');
  const podeVer = can('see_costs');
  const compras = usePurchases();
  const repor = useRestockList(podeVer);

  if (permLoading) return <Carregando />;
  if (!podeVer)
    return (
      <Tela titulo="Compras">
        <Vazio titulo="Compras mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, vê e registra compras. Fale com o dono da empresa." />
      </Tela>
    );

  const lista = compras.data ?? [];
  const sugestoes = repor.data ?? [];

  return (
    <Tela titulo="Compras" acao={<BotaoIcone icone="add" rotulo="Registrar compra" onPress={() => router.push('/compras/nova')} />}>
      <View className="flex-row gap-2 px-4 pb-3" accessibilityRole="radiogroup" accessibilityLabel="Escolher lista">
        <Chip texto="Compras" ativo={aba === 'compras'} onPress={() => setAba('compras')} />
        <Chip texto={`O que repor${sugestoes.length ? ` (${sugestoes.length})` : ''}`} ativo={aba === 'repor'} onPress={() => setAba('repor')} />
      </View>

      {aba === 'compras' ? (
        <FlatList
          data={lista}
          keyExtractor={(p) => p.id}
          refreshControl={<RefreshControl refreshing={compras.isRefetching} onRefresh={() => void compras.refetch()} tintColor="#a8a3e3" />}
          ListEmptyComponent={
            compras.isLoading ? (
              <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
            ) : compras.isError ? (
              <ErroCarregar texto="Não deu para carregar as compras." onTentar={() => void compras.refetch()} />
            ) : (
              <Vazio titulo="Nenhuma compra ainda" texto="Registre o que você compra dos fornecedores. Ao receber, o estoque sobe sozinho." />
            )
          }
          renderItem={({ item: p }) => {
            const s = situacao(p);
            return (
              <Item
                titulo={`#${p.number} · ${p.supplierName ?? 'Sem fornecedor'}`}
                detalhe={`${formatDate(p.purchasedAt)} · ${formatBRL(p.totalCents)}`}
                direita={<Selo texto={s.texto} tom={s.tom} />}
                apagado={p.status === 'canceled'}
                onPress={() => router.push(`/compras/${p.id}`)}
              />
            );
          }}
        />
      ) : (
        <FlatList
          data={sugestoes}
          keyExtractor={(r) => r.productId}
          refreshControl={<RefreshControl refreshing={repor.isRefetching} onRefresh={() => void repor.refetch()} tintColor="#a8a3e3" />}
          ListEmptyComponent={
            repor.isLoading ? (
              <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
            ) : repor.isError ? (
              <ErroCarregar texto="Não deu para carregar a lista." onTentar={() => void repor.refetch()} />
            ) : (
              <Vazio titulo="Nada para repor" texto="Quando um item chegar no estoque mínimo, ele aparece aqui com a quantidade sugerida." />
            )
          }
          renderItem={({ item: r }) => (
            <Item
              titulo={r.name}
              detalhe={`Tem ${formatQuantity(r.quantity, r.unit)} · mínimo ${formatQuantity(r.minStock, r.unit)}${r.lastSupplierName ? ` · ${r.lastSupplierName}` : ''}`}
              direita={<Selo texto={`Comprar ${formatQuantity(r.suggested, r.unit)}`} tom="aviso" />}
              onPress={() =>
                router.push({
                  pathname: '/compras/nova',
                  params: { produto: r.productId, qtd: String(r.suggested), ...(r.lastSupplierId ? { fornecedor: r.lastSupplierId } : {}) },
                })
              }
            />
          )}
        />
      )}
    </Tela>
  );
}
