import { formatDateTime, formatQuantity, movementLabel } from '@evo/core';
import { usePermissions, useProducts, useStockMovements, useWritable } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { ArrowDownToLine, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Diferenca, FolhaMovimentar, type AlvoMovimento, type TipoMovimento } from '@/ui/estoque/Movimentar';
import { Botao, Card, ErroTela, LinhaBotoes, Skeleton, Texto } from '@/ui/evo';

/** Um item do estoque: saldo, entrada, ajuste e histórico. */
export default function EstoqueItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: produtos, isLoading } = useProducts();
  const p = produtos?.find((x) => x.id === id);
  const movs = useStockMovements(id ?? null);
  const { can } = usePermissions();
  const escreve = useWritable();
  const [mov, setMov] = useState<AlvoMovimento>({ chave: 0, aberta: false });

  if (isLoading)
    return (
      <Page titulo="Estoque" voltar>
        <Skeleton className="h-32 rounded-card" />
      </Page>
    );
  if (!p)
    return (
      <Page titulo="Estoque" voltar>
        <ErroTela texto="Não achei esse item." onTentar={() => void movs.refetch()} />
      </Page>
    );

  const abrir = (tipo: TipoMovimento) => setMov((m) => ({ chave: m.chave + 1, aberta: true, tipo }));
  return (
    <>
      <PageLista
        titulo={p.name}
        voltar
        cabecalho={
          <>
            <Card className="gap-0.5">
              <Texto v="legenda" cor="inkSoft">
                Saldo
              </Texto>
              <Texto v="num" cor={p.stock <= 0 ? 'erroInk' : 'ink'} style={{ fontSize: 32, lineHeight: 36 }}>
                {formatQuantity(p.stock, p.unit)}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                Avisa ao chegar a {formatQuantity(p.minStock, p.unit)}
              </Texto>
            </Card>
            {can('adjust_stock') && escreve ? (
              <LinhaBotoes>
                <Botao titulo="Entrada" icone={ArrowDownToLine} onPress={() => abrir('entry')} />
                <Botao titulo="Ajustar" icone={SlidersHorizontal} variante="secundario" onPress={() => abrir('count')} />
              </LinhaBotoes>
            ) : null}
            <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
              Histórico
            </Texto>
          </>
        }
        data={movs.data ?? []}
        keyExtractor={(m) => m.id}
        espaco={8}
        vazio={
          movs.isError ? (
            <ErroTela texto="Não deu para carregar o histórico." onTentar={() => void movs.refetch()} />
          ) : (
            <Texto v="legenda" cor="inkSoft">
              {movs.isLoading ? 'Carregando…' : 'Nenhum movimento ainda.'}
            </Texto>
          )
        }
        renderItem={({ item: m }) => (
          <View className="flex-row items-center gap-3 rounded-card border border-line-light bg-white px-4 py-3">
            <View className="min-w-0 flex-1">
              <Texto v="corpo" style={{ fontSize: 15 }}>
                {movementLabel(m.kind, m.reason)}
              </Texto>
              <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                {formatDateTime(m.createdAt)}
                {m.note ? ` · ${m.note}` : ''}
              </Texto>
            </View>
            <Diferenca quantidade={m.quantity} unidade={p.unit} />
          </View>
        )}
      />
      <FolhaMovimentar key={mov.chave} aberta={mov.aberta} aoFechar={() => setMov((m) => ({ ...m, aberta: false }))} produtos={[p]} {...(mov.tipo ? { tipo: mov.tipo } : {})} />
    </>
  );
}
