import { customerIndicators, formatAddress, formatBRL, formatDate, formatDocument, mascararTelefone, whatsappLink } from '@evo/core';
import { useCustomer, useModules, useSales } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';

import { Botao, Carregando } from '@/ui/primitives';
import { ErroCarregar, Item, Selo, Tela } from '@/ui/kit';

function Indicador({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View className="min-w-[45%] flex-1 rounded-dd bg-surface-1 p-3">
      <Text className="text-[13px] text-lav-suave">{rotulo}</Text>
      <Text className="text-[18px] font-bold text-lav-clara">{valor}</Text>
    </View>
  );
}

export default function FichaCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { has } = useModules();
  const historico = has('customer_history') && has('sales');
  const { data: c, isLoading, isError, refetch } = useCustomer(id ?? null);
  const vendas = useSales({ customerId: historico ? (id ?? null) : null, limit: 200 });
  const lista = useMemo(() => (historico ? (vendas.data ?? []) : []), [historico, vendas.data]);
  const ind = useMemo(() => customerIndicators(lista), [lista]);

  if (isLoading) return <Carregando />;
  if (isError || !c)
    return (
      <Tela titulo="Cliente">
        <ErroCarregar texto="Não deu para abrir o cliente." onTentar={() => void refetch()} />
      </Tela>
    );
  const wa = whatsappLink(c.phone, `Olá, ${c.name.split(' ')[0]}!`);

  return (
    <Tela titulo={c.name}>
      <ScrollView contentContainerClassName="gap-4 px-4 pb-12">
        <View className="flex-row gap-3">
          {wa ? (
            <View className="flex-1">
              <Botao titulo="WhatsApp" onPress={() => void Linking.openURL(wa)} />
            </View>
          ) : null}
          <View className="flex-1">
            <Botao titulo="Editar" variante="secundario" onPress={() => router.push({ pathname: '/clientes/form', params: { id: c.id } })} />
          </View>
        </View>
        {historico ? (
          <View className="flex-row flex-wrap gap-3">
            <Indicador rotulo="Compras" valor={String(ind.purchases)} />
            <Indicador rotulo="Total gasto" valor={formatBRL(ind.totalCents)} />
            <Indicador rotulo="Ticket médio" valor={formatBRL(ind.avgTicketCents)} />
            <Indicador rotulo="Última compra" valor={ind.lastPurchaseAt ? formatDate(ind.lastPurchaseAt) : '—'} />
          </View>
        ) : null}
        <View className="gap-1 rounded-dd bg-surface-1 p-4">
          <Text className="text-[15px] text-lav-clara">{c.phone ? mascararTelefone(c.phone) : 'Sem telefone'}</Text>
          {c.email ? <Text className="text-[15px] text-lav-clara">{c.email}</Text> : null}
          {c.document ? <Text className="text-[15px] text-lav-clara">{formatDocument(c.document)}</Text> : null}
          {formatAddress(c.address) ? <Text className="text-[14px] text-lav-suave">{formatAddress(c.address)}</Text> : null}
          {c.notes ? <Text className="pt-2 text-[14px] text-lav-suave">{c.notes}</Text> : null}
        </View>
        {has('sales') && c.active ? <Botao titulo="Registrar venda" onPress={() => router.push('/vendas/nova')} /> : null}
        {historico ? (
          <View>
            <Text accessibilityRole="header" className="pb-2 text-[13px] font-semibold uppercase tracking-wide text-lav-suave/70">
              Histórico de compras
            </Text>
            {vendas.isError ? (
              <ErroCarregar texto="Não deu para carregar as compras." onTentar={() => void vendas.refetch()} />
            ) : lista.length === 0 ? (
              <Text className="text-[15px] text-lav-suave">{vendas.isLoading ? 'Carregando…' : 'Nenhuma compra ainda.'}</Text>
            ) : (
              lista.map((s) => (
                <Item
                  key={s.id}
                  titulo={`#${s.number} · ${formatDate(s.soldAt)}`}
                  detalhe={s.items.map((i) => i.description).join(', ')}
                  apagado={s.status === 'canceled'}
                  direita={s.status === 'canceled' ? <Selo texto="Cancelada" tom="erro" /> : <Text className="text-[15px] text-lav-clara">{formatBRL(s.totalCents)}</Text>}
                  onPress={() => router.push(`/vendas/${s.id}`)}
                />
              ))
            )}
          </View>
        ) : null}
      </ScrollView>
    </Tela>
  );
}
