import { addDays, formatBRL, startOfDayISO } from '@evo/core';
import { usePermissions, useSaleCosts, useSales, useWritable } from '@evo/data';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Receipt } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { useFilaVendas } from '@/lib/fila-vendas';
import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Busca, Card, ErroTela, ListaSkeleton, Lucro, PeriodoChips, Texto, Vazio, periodoDe } from '@/ui/evo';
import { CartaoVenda } from '@/ui/vendas/CartaoVenda';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Vendas: lista por período com busca, vendas esperando internet e o botão de nova venda. */
export default function Vendas() {
  const router = useRouter();
  const params = useLocalSearchParams<{ feita?: string; troco?: string; avisos?: string }>();
  const writable = useWritable();
  const [periodo, setPeriodo] = useState(() => periodoDe('mes'));
  const [busca, setBusca] = useState('');
  const { data = [], isLoading, isError, refetch, isRefetching } = useSales({ from: startOfDayISO(periodo.de), to: startOfDayISO(addDays(periodo.ate, 1)) });
  const { pendentes, enviando, sincronizar, descartar } = useFilaVendas();
  const troco = Number(params.troco ?? 0);
  const avisos = params.avisos ? params.avisos.split('|').filter(Boolean) : [];
  const termo = norm(busca.trim());
  // O aviso "Venda #N registrada" é da volta da venda: some ao sair da aba e se a venda for cancelada (D8).
  useFocusEffect(useCallback(() => () => router.setParams({ feita: undefined, troco: undefined, avisos: undefined }), [router]));
  const feitaCancelada = !!params.feita && data.some((s) => String(s.number) === params.feita && s.status !== 'confirmed');
  const lista = termo ? data.filter((s) => norm(`${s.number} ${s.customerName ?? ''} ${s.items.map((i) => i.description).join(' ')}`).includes(termo)) : data;
  const { can } = usePermissions();
  const confirmadas = lista.filter((s) => s.status === 'confirmed');
  const total = confirmadas.reduce((s, x) => s + x.totalCents, 0);
  const custos = useSaleCosts(can('see_costs') ? confirmadas.map((s) => s.id) : []);
  const custo = confirmadas.reduce((s, x) => s + (custos.data?.get(x.id) ?? 0), 0);

  const cabecalho = (
    <>
      <View className="flex-row gap-3">
        <Card className="flex-1 p-3.5">
          <Texto v="legenda" cor="inkSoft">
            {confirmadas.length} {confirmadas.length === 1 ? 'venda' : 'vendas'}
          </Texto>
          <Texto v="dado" peso={500} style={{ fontSize: 18 }} numberOfLines={1} adjustsFontSizeToFit>
            {formatBRL(total)}
          </Texto>
        </Card>
        {custos.data ? (
          <Card className="flex-1 p-3.5">
            <Texto v="legenda" cor="inkSoft">
              Lucro
            </Texto>
            <Lucro vendidoCents={total} custoCents={custo} empilhado />
          </Card>
        ) : null}
      </View>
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
      sticky={
        <View className="gap-3">
          <Busca valor={busca} onChange={setBusca} dica="Buscar cliente, produto ou nº" />
          <PeriodoChips valor={periodo} onChange={setPeriodo} opcoes={['hoje', '7', 'mes']} />
        </View>
      }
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
            titulo={termo ? 'Nada com essa busca' : 'Nenhuma venda no período'}
            texto={termo ? 'Tente outro nome ou mude o período.' : 'Registre uma venda pelo botão + e o estoque baixa sozinho.'}
            acao={!termo && writable ? <Botao titulo="Registrar venda" variante="secundario" onPress={() => router.push(rota('/vendas/nova'))} /> : undefined}
          />
        )
      }
      renderItem={({ item: s }) => <CartaoVenda venda={s} {...(custos.data && s.status === 'confirmed' ? { custoCents: custos.data.get(s.id) ?? 0 } : {})} />}
    />
  );
}
