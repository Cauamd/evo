import { formatBRL, formatDate, formatQuantity } from '@evo/core';
import { usePermissions, usePurchases, useRestockList, useSetPurchasePaid, useWritable, type Purchase } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCheck, Plus, Receipt, ShoppingBasket } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Botao, Chips, Deslizavel, ErroTela, Linha, ListaSkeleton, Selo, Vazio, type TomSelo } from '@/ui/evo';

type Aba = 'compras' | 'repor';
type Restock = NonNullable<ReturnType<typeof useRestockList>['data']>[number];
type Linha_ = { tipo: 'compra'; compra: Purchase } | { tipo: 'repor'; item: Restock };

function situacao(p: Purchase): { texto: string; tom: TomSelo } {
  if (p.status === 'canceled') return { texto: 'Cancelada', tom: 'neutro' };
  if (!p.receivedAt) return { texto: 'A caminho', tom: 'aviso' };
  if (!p.paidAt) return { texto: 'A pagar', tom: 'aviso' };
  return { texto: 'Paga', tom: 'sucesso' };
}

export default function Compras() {
  const router = useRouter();
  const { aba: abaInicial } = useLocalSearchParams<{ aba?: string }>();
  const { can, loading: permLoading } = usePermissions();
  const escreve = useWritable();
  const [aba, setAba] = useState<Aba>(abaInicial === 'repor' ? 'repor' : 'compras');
  const podeVer = can('see_costs');
  const compras = usePurchases();
  const repor = useRestockList(podeVer);
  const pagar = useSetPurchasePaid();

  if (permLoading)
    return (
      <Page titulo="Compras" voltar>
        <ListaSkeleton />
      </Page>
    );
  if (!podeVer)
    return (
      <Page titulo="Compras" voltar>
        <Vazio icone={Receipt} titulo="Compras mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, vê e registra compras. Fale com o dono da empresa." />
      </Page>
    );

  const sugestoes = repor.data ?? [];
  const dados: Linha_[] = aba === 'compras' ? (compras.data ?? []).map((compra) => ({ tipo: 'compra', compra })) : sugestoes.map((item) => ({ tipo: 'repor', item }));
  const atual = aba === 'compras' ? compras : repor;

  return (
    <PageLista
      titulo="Compras"
      voltar
      hero={
        <View className="gap-4">
          <Chips
            rotulo="Escolher lista"
            valor={aba}
            onChange={setAba}
            opcoes={[
              { id: 'compras', rotulo: 'Compras' },
              { id: 'repor', rotulo: 'O que repor', contagem: sugestoes.length || undefined },
            ]}
          />
          {escreve ? <Botao titulo="Registrar compra" icone={Plus} onPress={() => router.push(rota('/compras/nova'))} /> : null}
        </View>
      }
      data={dados}
      keyExtractor={(l) => (l.tipo === 'compra' ? l.compra.id : l.item.productId)}
      onRefresh={() => void atual.refetch()}
      refreshing={atual.isRefetching}
      vazio={
        atual.isLoading ? (
          <ListaSkeleton />
        ) : atual.isError ? (
          <ErroTela texto="Não deu para carregar a lista." onTentar={() => void atual.refetch()} />
        ) : aba === 'compras' ? (
          <Vazio icone={Receipt} titulo="Nenhuma compra ainda" texto="Registre o que você compra dos fornecedores. Ao receber, o estoque sobe sozinho." />
        ) : (
          <Vazio icone={ShoppingBasket} titulo="Nada para repor" texto="Quando um item chegar no estoque mínimo, ele aparece aqui com a quantidade sugerida." />
        )
      }
      renderItem={({ item: l }) => {
        if (l.tipo === 'repor') {
          const r = l.item;
          return (
            <Linha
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
          );
        }
        const p = l.compra;
        const s = situacao(p);
        const podePagar = escreve && p.status !== 'canceled' && !p.paidAt;
        return (
          <Deslizavel aEsquerda={podePagar ? { rotulo: 'Paga', icone: CheckCheck, tom: 'sucesso', onAcao: () => pagar.mutate({ id: p.id, paid: true }) } : undefined}>
            <Linha
              titulo={`#${p.number} · ${p.supplierName ?? 'Sem fornecedor'}`}
              detalhe={`${formatDate(p.purchasedAt)} · ${formatBRL(p.totalCents)}`}
              direita={<Selo texto={s.texto} tom={s.tom} />}
              apagado={p.status === 'canceled'}
              onPress={() => router.push(rota(`/compras/${p.id}`))}
            />
          </Deslizavel>
        );
      }}
    />
  );
}
