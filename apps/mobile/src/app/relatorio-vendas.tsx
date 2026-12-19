import { PAYMENT_METHOD_LABELS, addDays, formatBRL, formatDate, formatQuantity, groupFor, startOfDayISO } from '@evo/core';
import { useCustomers, usePermissions, useProducts, useSaleCosts, useSales, useSalesSummary } from '@evo/data';
import { ChartColumn, Share2, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { compartilharCsv, reais } from '@/lib/csv';
import { SemAcesso } from '@/ui/casca/Liberar';
import { PageLista } from '@/ui/casca/PageLista';
import { BarrasH, Botao, Card, ErroTela, LinhaDado, ListaSkeleton, Lucro, PeriodoChips, Seletor, Sheet, Texto, TituloSecao, Vazio, periodoDe } from '@/ui/evo';
import { CartaoVenda, fiadoAberto, resumoItens } from '@/ui/vendas/CartaoVenda';

function Cartao({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <Card style={{ flexBasis: '47%', flexGrow: 1 }}>
      <Texto v="legenda" cor="inkSoft">
        {rotulo}
      </Texto>
      <Texto v="dado" peso={500} style={{ fontSize: 18 }} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Texto>
    </Card>
  );
}

/** Relatório de vendas: totais, mais vendidos, formas de pagamento e cada venda, com filtros e planilha. */
export default function RelatorioVendas() {
  const { can } = usePermissions();
  const [periodo, setPeriodo] = useState(() => periodoDe('mes'));
  const [cliente, setCliente] = useState('');
  const [produto, setProduto] = useState('');
  const [filtros, setFiltros] = useState(false);
  const veRelatorio = can('see_reports');
  const veCusto = can('see_costs');
  const vendas = useSales({ from: startOfDayISO(periodo.de), to: startOfDayISO(addDays(periodo.ate, 1)) });
  const resumo = useSalesSummary(periodo.de, periodo.ate, groupFor(periodo.de, periodo.ate));
  const { data: clientes = [] } = useCustomers();
  const { data: produtos = [] } = useProducts();
  const lista = (vendas.data ?? []).filter((s) => s.status === 'confirmed' && (!cliente || s.customerId === cliente) && (!produto || s.items.some((i) => i.productId === produto)));
  const custos = useSaleCosts(veCusto ? lista.map((s) => s.id) : []);
  if (!veRelatorio) return <SemAcesso titulo="Relatório de vendas" />;

  const filtrado = (cliente ? 1 : 0) + (produto ? 1 : 0);
  const r = resumo.data;
  // Sem filtro valem os totais do banco (a lista traz no máximo 1.000 vendas); com filtro, os da lista.
  const total = filtrado || !r ? lista.reduce((t, s) => t + s.totalCents, 0) : r.totalCents;
  const quantas = filtrado || !r ? lista.length : r.count;
  const custo = filtrado || r?.profitCents == null ? lista.reduce((t, s) => t + (custos.data?.get(s.id) ?? 0), 0) : total - r.profitCents;
  const porProduto = new Map<string, number>();
  for (const s of lista) for (const i of s.items) porProduto.set(i.description, (porProduto.get(i.description) ?? 0) + i.totalCents);
  const maisVendidos =
    (filtrado || !r ? [...porProduto].map(([nome, valor]) => ({ nome, valor })) : r.topProducts.map((p) => ({ nome: p.name, valor: p.totalCents }))).sort((a, b) => b.valor - a.valor).slice(0, 5);

  const exportar = () => {
    const comCusto = veCusto && !!custos.data;
    void compartilharCsv(`vendas_${periodo.de}_${periodo.ate}.csv`, [
      ['Nº', 'Data', 'Cliente', 'Itens', 'Total (R$)', ...(comCusto ? ['Custo (R$)', 'Lucro (R$)'] : []), 'Situação'],
      ...lista.map((s) => {
        const c = custos.data?.get(s.id) ?? 0;
        return [
          String(s.number),
          formatDate(s.soldAt),
          s.customerName ?? '',
          s.items.map((i) => `${formatQuantity(i.quantity, i.unit)} ${i.description}`).join(', '),
          reais(s.totalCents),
          ...(comCusto ? [reais(c), reais(s.totalCents - c)] : []),
          fiadoAberto(s) ? 'A receber' : 'Recebida',
        ];
      }),
      ...(!filtrado && r
        ? [
            [],
            ['Forma de pagamento', '', '', '', 'Total (R$)'],
            ...r.byMethod.map((m) => [PAYMENT_METHOD_LABELS[m.method] ?? m.method, '', '', '', reais(m.amountCents)]),
            [],
            ['Faturamento', '', '', '', reais(r.totalCents)],
            ['Entrou (à vista + fiado recebido)', '', '', '', reais(r.receivedCents)],
            ['Fiado em aberto', '', '', '', reais(r.fiadoOpenCents)],
          ]
        : []),
    ]);
  };

  return (
    <>
      <PageLista
        titulo="Relatório"
        sub="de vendas"
        voltar
        sticky={<PeriodoChips valor={periodo} onChange={setPeriodo} />}
        cabecalho={
          <View>
            <View className="flex-row flex-wrap gap-3">
              <Cartao rotulo="Faturado" valor={formatBRL(total)} />
              {veCusto ? (
                <Card style={{ flexBasis: '47%', flexGrow: 1 }}>
                  <Texto v="legenda" cor="inkSoft">
                    Lucro
                  </Texto>
                  <Lucro vendidoCents={total} custoCents={custo} empilhado />
                </Card>
              ) : null}
              <Cartao rotulo="Vendas" valor={String(quantas)} />
              <Cartao rotulo="Ticket médio" valor={formatBRL(quantas ? Math.round(total / quantas) : 0)} />
            </View>
            {maisVendidos.length ? (
              <>
                <TituloSecao>Mais vendidos (R$)</TituloSecao>
                <Card>
                  <BarrasH dados={maisVendidos} />
                </Card>
              </>
            ) : null}
            {!filtrado && r?.byMethod.length ? (
              <>
                <TituloSecao>Formas de pagamento</TituloSecao>
                <Card className="gap-3">
                  <BarrasH dados={r.byMethod.map((m) => ({ nome: PAYMENT_METHOD_LABELS[m.method] ?? m.method, valor: m.amountCents }))} />
                  <View className="border-t border-line-light pt-2">
                    <LinhaDado rotulo="Entrou" valor={formatBRL(r.receivedCents)} />
                    <LinhaDado rotulo="Fiado em aberto" valor={formatBRL(r.fiadoOpenCents)} />
                  </View>
                </Card>
              </>
            ) : null}
            {lista.length ? <TituloSecao>Vendas</TituloSecao> : null}
          </View>
        }
        rodapeFixo={
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Botao titulo={filtrado ? `Filtros (${filtrado})` : 'Filtros'} tamanho="lg" cheio variante="secundario" icone={SlidersHorizontal} onPress={() => setFiltros(true)} />
            </View>
            <View className="flex-1">
              <Botao titulo="Exportar" tamanho="lg" cheio icone={Share2} desabilitado={!lista.length} onPress={exportar} />
            </View>
          </View>
        }
        data={lista}
        keyExtractor={(s) => s.id}
        onRefresh={() => (void vendas.refetch(), void resumo.refetch())}
        refreshing={vendas.isRefetching}
        vazio={
          vendas.isLoading ? (
            <ListaSkeleton />
          ) : vendas.isError || resumo.isError ? (
            <ErroTela texto="Não deu para carregar o relatório." onTentar={() => (void vendas.refetch(), void resumo.refetch())} />
          ) : (
            <Vazio icone={ChartColumn} titulo="Sem vendas no período" texto="Mude o período ou os filtros." />
          )
        }
        renderItem={({ item: s }) => <CartaoVenda venda={s} {...(custos.data ? { custoCents: custos.data.get(s.id) ?? 0 } : {})} />}
      />
      <Sheet
        aberta={filtros}
        aoFechar={() => setFiltros(false)}
        titulo="Filtros"
        rodape={
          <View className="flex-row gap-2">
            <Botao titulo="Limpar" variante="fantasma" tamanho="lg" onPress={() => (setCliente(''), setProduto(''))} />
            <View className="flex-1">
              <Botao titulo={`Ver ${lista.length} ${lista.length === 1 ? 'venda' : 'vendas'}`} variante="secundario" tamanho="lg" cheio onPress={() => setFiltros(false)} />
            </View>
          </View>
        }>
        <View className="gap-4">
          <Seletor rotulo="Cliente" valor={cliente} onChange={setCliente} opcoes={[{ id: '', rotulo: 'Todos os clientes' }, ...clientes.map((c) => ({ id: c.id, rotulo: c.name }))]} />
          <Seletor rotulo="Produto" valor={produto} onChange={setProduto} opcoes={[{ id: '', rotulo: 'Todos os produtos' }, ...produtos.filter((p) => p.kind === 'product').map((p) => ({ id: p.id, rotulo: p.name }))]} />
        </View>
      </Sheet>
    </>
  );
}
