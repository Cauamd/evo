import { addDays, formatBRL, monthBounds, type Dre as DadosDre } from '@evo/core';
import { useDre, useUnitScope } from '@evo/data';
import { ArrowDownRight, ArrowUpRight, Sheet as IconePlanilha } from 'lucide-react-native';
import { View } from 'react-native';

import { compartilharCsv, reais } from '@/lib/csv';
import { Card, ErroTela, Icone, MiniBotao, Nota, Skeleton, Texto } from '@/ui/evo';

/** Variação em relação ao mês anterior. Em custo e despesa, subir é ruim (`inverter`). */
function Variacao({ agora, antes, inverter }: { agora: number; antes: number; inverter?: boolean }) {
  if (!antes) return null;
  const d = ((agora - antes) / Math.abs(antes)) * 100;
  const bom = inverter ? d <= 0 : d >= 0;
  const pct = Math.abs(Math.round(d));
  return (
    <View accessible accessibilityLabel={`${d >= 0 ? 'Subiu' : 'Caiu'} ${pct}% em relação ao mês anterior`} className="flex-row items-center">
      <Icone icone={d >= 0 ? ArrowUpRight : ArrowDownRight} tamanho={14} cor={bom ? 'sucessoInk' : 'erroInk'} />
      <Texto v="dado" cor={bom ? 'sucessoInk' : 'erroInk'} style={{ fontSize: 12 }}>
        {pct}%
      </Texto>
    </View>
  );
}

function Conta({ rotulo, valor, antes, forte, saida }: { rotulo: string; valor: number; antes: number; forte?: boolean; saida?: boolean }) {
  const negativo = saida ? valor > 0 : valor < 0;
  return (
    <View className={`min-h-10 flex-row items-center justify-between gap-3 ${forte ? 'border-t border-line-light pt-1' : ''}`}>
      <Texto v="corpo" peso={forte ? 500 : 400} cor={forte ? 'ink' : 'inkSoft'} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
        {saida ? `(-) ${rotulo}` : rotulo}
      </Texto>
      <Variacao agora={valor} antes={antes} inverter={!!saida} />
      <Texto v="dado" cor={negativo ? 'erroInk' : 'ink'} style={{ fontSize: 14 }}>
        {formatBRL(saida && valor ? -valor : valor)}
      </Texto>
    </View>
  );
}

const linhasCsv = (d: DadosDre, a: DadosDre | undefined): string[][] => {
  const l = (conta: string, v: number, p: number | undefined) => [conta, reais(v), reais(p ?? 0)];
  return [
    ['Conta', 'Este mês', 'Mês anterior'],
    l('Receita bruta', d.grossCents, a?.grossCents),
    l('Descontos', -d.discountsCents, -(a?.discountsCents ?? 0)),
    l('Receita líquida', d.netCents, a?.netCents),
    l('Custo das mercadorias', -d.cogsCents, -(a?.cogsCents ?? 0)),
    l('Lucro bruto', d.grossProfitCents, a?.grossProfitCents),
    ...d.expenses.map((e) => l(e.category, -e.amountCents, -(a?.expenses.find((x) => x.category === e.category)?.amountCents ?? 0))),
    l('Lucro líquido', d.netProfitCents, a?.netProfitCents),
  ];
};

/** Aba DRE: o mês comparado com o anterior. */
export function Dre({ mes }: { mes: string }) {
  const { unitId } = useUnitScope();
  const { from, to } = monthBounds(mes);
  const ant = monthBounds(addDays(from, -1).slice(0, 7));
  const atual = useDre(from, to, unitId);
  const antes = useDre(ant.from, ant.to, unitId);
  const d = atual.data;
  const a = antes.data;
  if (atual.isLoading) return <Skeleton className="h-72" />;
  if (atual.isError || !d) return <ErroTela texto="Não deu para carregar o DRE." onTentar={() => void atual.refetch()} />;
  return (
    <View className="gap-3">
      <Card>
        <Conta rotulo="Receita bruta" valor={d.grossCents} antes={a?.grossCents ?? 0} />
        <Conta rotulo="Descontos" saida valor={d.discountsCents} antes={a?.discountsCents ?? 0} />
        <Conta rotulo="Receita líquida" forte valor={d.netCents} antes={a?.netCents ?? 0} />
        <Conta rotulo="Custo das mercadorias" saida valor={d.cogsCents} antes={a?.cogsCents ?? 0} />
        <Conta rotulo="Lucro bruto" forte valor={d.grossProfitCents} antes={a?.grossProfitCents ?? 0} />
        {d.expenses.map((e) => (
          <Conta key={e.category} rotulo={e.category} saida valor={e.amountCents} antes={a?.expenses.find((x) => x.category === e.category)?.amountCents ?? 0} />
        ))}
        <Conta rotulo="Lucro líquido" forte valor={d.netProfitCents} antes={a?.netProfitCents ?? 0} />
        <Texto v="legenda" cor="inkSoft" className="mt-2">
          Margem líquida {d.netMargin.toLocaleString('pt-BR')}% · {d.salesCount} {d.salesCount === 1 ? 'venda' : 'vendas'}
        </Texto>
      </Card>
      <View className="flex-row">
        <MiniBotao titulo="Excel" icone={IconePlanilha} onPress={() => void compartilharCsv(`dre_${mes}.csv`, linhasCsv(d, a))} />
      </View>
      <Nota texto="DRE gerencial, para acompanhar o negócio. Não substitui a contabilidade oficial." />
    </View>
  );
}
