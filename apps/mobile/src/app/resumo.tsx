import { PAYMENT_METHOD_LABELS, formatBRL, periodRange, type PeriodPreset } from '@evo/core';
import { useSalesSummary } from '@evo/data';
import { ChartColumn, Download } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { compartilharCsv, reais } from '@/lib/csv';
import { Page } from '@/ui/casca/Page';
import { BarrasH, Botao, Card, Chips, ErroTela, Skeleton, Texto, Vazio } from '@/ui/evo';

const PERIODOS: { id: PeriodPreset; rotulo: string }[] = [
  { id: 'today', rotulo: 'Hoje' },
  { id: 'month', rotulo: 'Este mês' },
  { id: '3m', rotulo: '3 meses' },
  { id: 'year', rotulo: 'Este ano' },
];

function Cartao({ titulo, valor, cor }: { titulo: string; valor: string; cor?: 'sucessoInk' | 'erroInk' }) {
  return (
    <Card className="min-w-[45%] flex-1">
      <Texto v="legenda" cor="inkSoft">
        {titulo}
      </Texto>
      <Texto v="h4" cor={cor ?? 'ink'} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Texto>
    </Card>
  );
}

/** Relatório de vendas do período, com planilha pelo Compartilhar. */
export default function Resumo() {
  const [periodo, setPeriodo] = useState<PeriodPreset>('month');
  const { from, to } = periodRange(periodo);
  const { data: s, isLoading, isError, refetch } = useSalesSummary(from, to, periodo === 'year' || periodo === '3m' ? 'month' : 'day');

  const exportar = () => {
    if (!s) return;
    void compartilharCsv(`resumo-vendas_${from}_${to}.csv`, [
      ['Período', 'Vendas', 'Total (R$)'],
      ...s.byPeriod.map((p) => [p.period, String(p.count), reais(p.totalCents)]),
      [],
      ['Forma de pagamento', '', 'Total (R$)'],
      ...s.byMethod.map((m) => [PAYMENT_METHOD_LABELS[m.method] ?? m.method, '', reais(m.amountCents)]),
      [],
      ['Produto', 'Quantidade', 'Total (R$)'],
      ...s.topProducts.map((p) => [p.name, String(p.quantity), reais(p.totalCents)]),
      [],
      ['Faturamento', String(s.count), reais(s.totalCents)],
      ['Entrou (à vista + fiado recebido)', '', reais(s.receivedCents)],
      ['Fiado em aberto', '', reais(s.fiadoOpenCents)],
      ...(s.profitCents != null ? [['Lucro estimado', '', reais(s.profitCents)]] : []),
    ]);
  };

  return (
    <Page
      titulo="Resumo de vendas"
      voltar
      hero={<Chips rotulo="Período" valor={periodo} onChange={setPeriodo} opcoes={PERIODOS} />}>
      {isLoading ? (
        <Skeleton className="h-40 rounded-card" />
      ) : isError || !s ? (
        <ErroTela texto="Não deu para carregar o resumo." onTentar={() => void refetch()} />
      ) : s.count === 0 ? (
        <Vazio icone={ChartColumn} titulo="Nenhuma venda nesse período" texto="Escolha outro período ou registre uma venda." />
      ) : (
        <View className="gap-4">
          <View className="flex-row flex-wrap gap-3">
            <Cartao titulo="Vendido" valor={formatBRL(s.totalCents)} />
            <Cartao titulo="Entrou" valor={formatBRL(s.receivedCents)} />
            <Cartao titulo={`${s.count} ${s.count === 1 ? 'venda' : 'vendas'}`} valor={`Média ${formatBRL(s.averageCents)}`} />
            <Cartao titulo="Fiado em aberto" valor={formatBRL(s.fiadoOpenCents)} />
            {s.profitCents != null ? <Cartao titulo="Lucro estimado" valor={formatBRL(s.profitCents)} cor={s.profitCents >= 0 ? 'sucessoInk' : 'erroInk'} /> : null}
          </View>
          {s.byMethod.length ? (
            <Card className="gap-3">
              <Texto v="h4">Por forma de pagamento</Texto>
              <BarrasH dados={s.byMethod.map((m) => ({ nome: PAYMENT_METHOD_LABELS[m.method] ?? m.method, valor: m.amountCents }))} />
            </Card>
          ) : null}
          {s.topProducts.length ? (
            <Card className="gap-3">
              <Texto v="h4">Mais vendidos</Texto>
              <BarrasH dados={s.topProducts.slice(0, 5).map((p) => ({ nome: p.name, valor: p.totalCents }))} />
            </Card>
          ) : null}
          <Botao titulo="Exportar planilha" icone={Download} variante="secundario" cheio onPress={exportar} />
        </View>
      )}
    </Page>
  );
}
