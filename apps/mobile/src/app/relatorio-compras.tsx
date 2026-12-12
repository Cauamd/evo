import { formatBRL, periodRange, type PeriodPreset } from '@evo/core';
import { usePermissions, usePurchasesSummary } from '@evo/data';
import { Download, Receipt } from 'lucide-react-native';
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

function Cartao({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <Card className="min-w-[45%] flex-1">
      <Texto v="legenda" cor="inkSoft">
        {titulo}
      </Texto>
      <Texto v="h4" numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Texto>
    </Card>
  );
}

/** Relatório de compras do período (quem vê custo), com planilha pelo Compartilhar. */
export default function RelatorioCompras() {
  const { can, loading } = usePermissions();
  const [periodo, setPeriodo] = useState<PeriodPreset>('month');
  const { from, to } = periodRange(periodo);
  const podeVer = can('see_costs');
  const { data: s, isLoading, isError, refetch } = usePurchasesSummary(from, to, periodo === 'year' || periodo === '3m' ? 'month' : 'day', podeVer);

  if (!loading && !podeVer)
    return (
      <Page titulo="Relatório de compras" voltar>
        <Vazio icone={Receipt} titulo="Compras mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, abre este relatório." />
      </Page>
    );

  const exportar = () => {
    if (!s) return;
    void compartilharCsv(`relatorio-compras_${from}_${to}.csv`, [
      ['Período', 'Compras', 'Total (R$)'],
      ...s.byPeriod.map((p) => [p.period, String(p.count), reais(p.totalCents)]),
      [],
      ['Fornecedor', 'Compras', 'Total (R$)'],
      ...s.bySupplier.map((f) => [f.name, String(f.count), reais(f.totalCents)]),
      [],
      ['Total comprado', String(s.count), reais(s.totalCents)],
      ['Já pago', '', reais(s.paidCents)],
      ['Em aberto', '', reais(s.openCents)],
    ]);
  };

  return (
    <Page titulo="Relatório de compras" voltar hero={<Chips rotulo="Período" valor={periodo} onChange={setPeriodo} opcoes={PERIODOS} />}>
      {isLoading ? (
        <Skeleton className="h-40 rounded-card" />
      ) : isError || !s ? (
        <ErroTela texto="Não deu para carregar o relatório." onTentar={() => void refetch()} />
      ) : s.count === 0 ? (
        <Vazio icone={Receipt} titulo="Nenhuma compra nesse período" texto="Escolha outro período ou registre uma compra." />
      ) : (
        <View className="gap-4">
          <View className="flex-row flex-wrap gap-3">
            <Cartao titulo="Comprado" valor={formatBRL(s.totalCents)} />
            <Cartao titulo={`${s.count} ${s.count === 1 ? 'compra' : 'compras'}`} valor={s.canceledCount ? `${s.canceledCount} cancelada${s.canceledCount === 1 ? '' : 's'}` : 'Nenhuma cancelada'} />
            <Cartao titulo="Já pago" valor={formatBRL(s.paidCents)} />
            <Cartao titulo="Em aberto" valor={formatBRL(s.openCents)} />
          </View>
          {s.bySupplier.length ? (
            <Card className="gap-3">
              <Texto v="h4">Por fornecedor</Texto>
              <BarrasH dados={s.bySupplier.slice(0, 6).map((f) => ({ nome: f.name, valor: f.totalCents }))} />
            </Card>
          ) : null}
          <Botao titulo="Exportar planilha" icone={Download} variante="secundario" cheio onPress={exportar} />
        </View>
      )}
    </Page>
  );
}
