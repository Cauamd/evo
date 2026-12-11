import { addDays, formatBRL, formatDate, isoDay, paymentLabel, startOfDayISO } from '@evo/core';
import { useSales } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { useFilaVendas } from '@/lib/fila-vendas';
import { Aviso, Botao } from '@/ui/primitives';
import { BotaoIcone, Chip, ErroCarregar, Item, Selo, Tela, Vazio } from '@/ui/kit';

type Periodo = 'hoje' | '7' | '30';

export default function Vendas() {
  const router = useRouter();
  const params = useLocalSearchParams<{ feita?: string; troco?: string; avisos?: string }>();
  const [periodo, setPeriodo] = useState<Periodo>('hoje');
  const from = useMemo(() => startOfDayISO(periodo === 'hoje' ? isoDay() : addDays(isoDay(), periodo === '7' ? -6 : -29)), [periodo]);
  const { data = [], isLoading, isError, refetch, isRefetching } = useSales({ from });
  const { pendentes, enviando, sincronizar, descartar } = useFilaVendas();
  const confirmadas = data.filter((s) => s.status === 'confirmed');
  const total = confirmadas.reduce((s, x) => s + x.totalCents, 0);
  const troco = Number(params.troco ?? 0);
  const avisos = params.avisos ? params.avisos.split('|').filter(Boolean) : [];

  return (
    <Tela titulo="Vendas" voltar={false} acao={<BotaoIcone icone="add" rotulo="Nova venda" onPress={() => router.push('/vendas/nova')} />}>
      <FlatList
        data={data}
        keyExtractor={(s) => s.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => (void refetch(), void sincronizar())} tintColor="#a8a3e3" />}
        ListHeaderComponent={
          <View className="gap-3 px-4 pb-3">
            {params.feita ? (
              <Aviso
                tom="sucesso"
                texto={
                  params.feita === 'fila'
                    ? `Venda guardada no aparelho. Sobe sozinha quando a internet voltar.${troco ? ` Troco: ${formatBRL(troco)}.` : ''}`
                    : `Venda #${params.feita} registrada.${troco ? ` Troco: ${formatBRL(troco)}.` : ''} Estoque atualizado.`
                }
              />
            ) : null}
            {avisos.length ? <Aviso tom="erro" texto={`Ficou sem estoque: ${avisos.join(', ')}. Registre a entrada quando chegar mercadoria.`} /> : null}
            {pendentes.length ? (
              <View className="gap-2 rounded-dd border border-aviso/40 bg-aviso/10 p-3">
                <Text className="text-[15px] font-semibold text-lav-clara">
                  {pendentes.length} {pendentes.length === 1 ? 'venda esperando' : 'vendas esperando'} internet
                </Text>
                {pendentes.map((p) => (
                  <View key={p.sale.id} className="gap-1">
                    <Text className="text-[14px] text-lav-suave" numberOfLines={2}>
                      {formatBRL(p.totalCents)} · {p.resumo}
                    </Text>
                    {p.erro ? (
                      <>
                        <Text className="text-[13px] text-erro">Não entrou: {p.erro}</Text>
                        <Text accessibilityRole="button" onPress={() => void descartar(p.sale.id)} className="min-h-touch text-[14px] text-lav-deco underline">
                          Descartar esta venda
                        </Text>
                      </>
                    ) : null}
                  </View>
                ))}
                <Botao titulo={enviando ? 'Enviando…' : 'Enviar agora'} variante="secundario" carregando={enviando} onPress={() => void sincronizar()} />
              </View>
            ) : null}
            <View className="flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel="Período">
              <Chip texto="Hoje" ativo={periodo === 'hoje'} onPress={() => setPeriodo('hoje')} />
              <Chip texto="7 dias" ativo={periodo === '7'} onPress={() => setPeriodo('7')} />
              <Chip texto="30 dias" ativo={periodo === '30'} onPress={() => setPeriodo('30')} />
            </View>
            <View className="flex-row gap-3">
              <View className="flex-1 rounded-dd bg-surface-1 p-3">
                <Text className="text-[13px] text-lav-suave">Vendas</Text>
                <Text className="text-[22px] font-bold text-lav-clara">{confirmadas.length}</Text>
              </View>
              <View className="flex-[2] rounded-dd bg-surface-1 p-3">
                <Text className="text-[13px] text-lav-suave">Total vendido</Text>
                <Text className="text-[22px] font-bold text-lav-clara">{formatBRL(total)}</Text>
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
          ) : isError ? (
            <ErroCarregar texto="Não deu para carregar as vendas." onTentar={() => void refetch()} />
          ) : (
            <Vazio titulo="Nenhuma venda no período" texto="Toque em + para registrar: produto, pagamento e pronto." />
          )
        }
        renderItem={({ item: s }) => (
          <Item
            titulo={`#${s.number} · ${s.customerName ?? 'Sem cliente'}`}
            detalhe={`${formatDate(s.soldAt)} · ${[...new Set(s.payments.map((p) => paymentLabel(p.method)))].join(' + ')}`}
            apagado={s.status === 'canceled'}
            direita={
              <View className="items-end gap-1">
                <Text className={`text-[15px] font-semibold text-lav-clara ${s.status === 'canceled' ? 'line-through' : ''}`}>{formatBRL(s.totalCents)}</Text>
                {s.status === 'canceled' ? <Selo texto="Cancelada" tom="erro" /> : null}
              </View>
            }
            onPress={() => router.push(`/vendas/${s.id}`)}
          />
        )}
      />
    </Tela>
  );
}
