import { addDays, formatBRL, formatDate, isoDay, paymentLabel, startOfDayISO } from '@evo/core';
import { useSales, useWritable } from '@evo/data';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, Receipt } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useFilaVendas } from '@/lib/fila-vendas';
import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Busca, Chips, ErroTela, Linha, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

type Periodo = 'hoje' | '7' | '30';

/** Vendas: lista por período com busca, vendas esperando internet e o botão de nova venda. */
export default function Vendas() {
  const router = useRouter();
  const params = useLocalSearchParams<{ feita?: string; troco?: string; avisos?: string }>();
  const writable = useWritable();
  const [periodo, setPeriodo] = useState<Periodo>('hoje');
  const [busca, setBusca] = useState('');
  const from = useMemo(() => startOfDayISO(periodo === 'hoje' ? isoDay() : addDays(isoDay(), periodo === '7' ? -6 : -29)), [periodo]);
  const { data = [], isLoading, isError, refetch, isRefetching } = useSales({ from });
  const { pendentes, enviando, sincronizar, descartar } = useFilaVendas();
  const confirmadas = data.filter((s) => s.status === 'confirmed');
  const total = confirmadas.reduce((s, x) => s + x.totalCents, 0);
  const troco = Number(params.troco ?? 0);
  const avisos = params.avisos ? params.avisos.split('|').filter(Boolean) : [];
  const termo = busca.trim().toLowerCase();
  // O aviso "Venda #N registrada" é da volta da venda: some ao sair da aba e se a venda for cancelada (D8).
  useFocusEffect(useCallback(() => () => router.setParams({ feita: undefined, troco: undefined, avisos: undefined }), [router]));
  const feitaCancelada = !!params.feita && data.some((s) => String(s.number) === params.feita && s.status !== 'confirmed');
  const lista = termo ? data.filter((s) => `${s.number} ${s.customerName ?? ''}`.toLowerCase().includes(termo)) : data;

  const cabecalho = (
    <>
      {params.feita && !feitaCancelada ? (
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
        <Aviso tom="aviso" texto={`${pendentes.length} ${pendentes.length === 1 ? 'venda esperando' : 'vendas esperando'} internet`}>
          {pendentes.map((p) => (
            <View key={p.sale.id} className="gap-1">
              <Texto v="legenda" cor="ink" numberOfLines={2}>
                {formatBRL(p.totalCents)} · {p.resumo}
              </Texto>
              {p.erro ? (
                <>
                  <Texto v="legenda" cor="erroInk">
                    Não entrou: {p.erro}
                  </Texto>
                  <Botao titulo="Descartar esta venda" variante="fantasma" onPress={() => void descartar(p.sale.id)} />
                </>
              ) : null}
            </View>
          ))}
          <Botao titulo={enviando ? 'Enviando…' : 'Enviar agora'} variante="secundario" carregando={enviando} onPress={() => void sincronizar()} />
        </Aviso>
      ) : null}
    </>
  );

  return (
    <PageLista
      emAbas
      titulo="Vendas"
      hero={
        <View className="gap-4">
          <Chips
            rotulo="Período"
            valor={periodo}
            onChange={setPeriodo}
            opcoes={[
              { id: 'hoje', rotulo: 'Hoje' },
              { id: '7', rotulo: '7 dias' },
              { id: '30', rotulo: '30 dias' },
            ]}
          />
          <View className="flex-row items-end justify-between gap-3">
            <View>
              <Texto v="legenda" cor="lavSuave">
                Total vendido
              </Texto>
              <Texto v="num" cor="lavClara" style={{ fontSize: 32, lineHeight: 36 }}>
                {formatBRL(total)}
              </Texto>
              <Texto v="legenda" cor="lavSuave">
                {confirmadas.length} {confirmadas.length === 1 ? 'venda' : 'vendas'}
              </Texto>
            </View>
            {writable ? <Botao titulo="Nova venda" icone={Plus} onPress={() => router.push(rota('/vendas/nova'))} /> : null}
          </View>
        </View>
      }
      sticky={<Busca valor={busca} onChange={setBusca} dica="Buscar por cliente ou número" />}
      cabecalho={cabecalho}
      data={lista}
      keyExtractor={(s) => s.id}
      onRefresh={() => (void refetch(), void sincronizar())}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar as vendas." onTentar={() => void refetch()} />
        ) : (
          <Vazio
            icone={Receipt}
            titulo={termo ? 'Nenhuma venda encontrada' : 'Nenhuma venda no período'}
            texto={termo ? 'Confira o nome do cliente ou o número.' : writable ? 'Toque em "Nova venda": produto, pagamento e pronto.' : 'Quando houver vendas, elas aparecem aqui.'}
          />
        )
      }
      renderItem={({ item: s }) => {
        const cancelada = s.status === 'canceled';
        return (
          <Linha
            titulo={`#${s.number} · ${s.customerName ?? 'Sem cliente'}`}
            detalhe={`${formatDate(s.soldAt)} · ${[...new Set(s.payments.map((p) => paymentLabel(p.method)))].join(' + ')}`}
            apagado={cancelada}
            direita={
              <View className="items-end gap-1">
                <Texto v="dado" peso={500} style={cancelada ? { textDecorationLine: 'line-through' } : undefined}>
                  {formatBRL(s.totalCents)}
                </Texto>
                {cancelada ? <Selo texto="Cancelada" tom="erro" /> : null}
              </View>
            }
            onPress={() => router.push(rota(`/vendas/${s.id}`))}
          />
        );
      }}
    />
  );
}
