import { addDays, formatBRL, formatDate, isoDay, monthBounds, periodLabel } from '@evo/core';
import { useCashFlow, useDre, useFeature, usePermissions, useUnitScope } from '@evo/data';
import { useRouter } from 'expo-router';
import { LineChart } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Card, Chip, ErroTela, Skeleton, Texto, Vazio } from '@/ui/evo';
import { colors } from '@/ui/evo/tema';

function Linha({ rotulo, valor, forte, menos }: { rotulo: string; valor: number; forte?: boolean; menos?: boolean }) {
  return (
    <View className={`flex-row items-baseline justify-between gap-3 py-2 ${forte ? 'border-t border-line-light pt-3' : ''}`}>
      <Texto v="corpo" peso={forte ? 600 : 400} cor={forte ? 'ink' : 'inkSoft'} style={{ flex: 1 }}>
        {rotulo}
      </Texto>
      <Texto v="num" cor={menos ? 'erroInk' : 'ink'}>
        {menos && valor > 0 ? '− ' : ''}
        {formatBRL(Math.abs(valor))}
      </Texto>
    </View>
  );
}

/** Saldo dia a dia em barras: cheias até hoje, claras na previsão, vermelhas quando negativo. */
function BarrasSaldo({ saldos }: { saldos: { dia: string; centavos: number; previsto: boolean }[] }) {
  const max = Math.max(1, ...saldos.map((s) => Math.abs(s.centavos)));
  return (
    <View accessibilityLabel="Gráfico do saldo dia a dia" className="h-28 flex-row items-end gap-[2px]">
      {saldos.map((s) => (
        <View
          key={s.dia}
          style={{
            flex: 1,
            height: `${Math.max(4, (Math.abs(s.centavos) / max) * 100)}%`,
            borderRadius: 2,
            backgroundColor: s.centavos < 0 ? colors.erro : colors.indigo,
            opacity: s.previsto ? 0.4 : 1,
          }}
        />
      ))}
    </View>
  );
}

/** DRE do mês e previsão do caixa (consulta; despesas são cadastradas na web). Deluxe, só o dono. */
export default function Financeiro() {
  const router = useRouter();
  const permitido = useFeature('dre-fluxo');
  const { isOwner } = usePermissions();
  const escopo = useUnitScope();
  const hoje = isoDay();
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const anterior = addDays(`${hoje.slice(0, 7)}-01`, -1).slice(0, 7);
  const { from, to } = monthBounds(mes);
  const liberado = isOwner && permitido;
  const dre = useDre(from, to, escopo.unitId, liberado);
  const fluxo = useCashFlow(from, to, liberado);

  if (!isOwner)
    return (
      <Page titulo="Financeiro" voltar>
        <Vazio icone={LineChart} titulo="Só o dono vê o financeiro" texto="O DRE e o fluxo de caixa mostram lucro e saldo da empresa." />
      </Page>
    );
  if (!permitido)
    return (
      <Page titulo="Financeiro" voltar>
        <Vazio icone={LineChart} titulo="Faz parte do plano Deluxe" texto="Lucro do mês, despesas por categoria e a previsão do caixa dia a dia." acao={<Botao titulo="Ver planos" onPress={() => router.push(rota('/planos'))} />} />
      </Page>
    );

  const d = dre.data;
  const f = fluxo.data;
  return (
    <Page titulo="Financeiro" sub={escopo.unit ? escopo.unit.name : undefined} voltar>
      <View className="gap-5">
        <View className="flex-row gap-2">
          <Chip rotulo="Este mês" ativo={mes === hoje.slice(0, 7)} onPress={() => setMes(hoje.slice(0, 7))} />
          <Chip rotulo={periodLabel(anterior)} ativo={mes === anterior} onPress={() => setMes(anterior)} />
        </View>

        {dre.isLoading ? (
          <Skeleton className="h-72 rounded-dd" />
        ) : dre.isError || !d ? (
          <ErroTela texto="Não deu para carregar o DRE." onTentar={() => void dre.refetch()} />
        ) : (
          <Card className="gap-1">
            <Texto v="h4">DRE · {periodLabel(mes)}</Texto>
            <Texto v="legenda" cor="inkSoft">
              {d.salesCount} {d.salesCount === 1 ? 'venda' : 'vendas'}
            </Texto>
            <Linha rotulo="Receita bruta" valor={d.grossCents} />
            <Linha rotulo="Descontos" valor={d.discountsCents} menos />
            <Linha rotulo="Receita líquida" valor={d.netCents} forte />
            <Linha rotulo="Custo do que foi vendido" valor={d.cogsCents} menos />
            <Linha rotulo={`Lucro bruto (${d.grossMargin.toLocaleString('pt-BR')}%)`} valor={d.grossProfitCents} forte />
            {d.expenses.map((e) => (
              <Linha key={e.category} rotulo={e.category} valor={e.amountCents} menos />
            ))}
            <View className={`mt-2 flex-row items-baseline justify-between rounded-ctl px-3 py-3 ${d.netProfitCents >= 0 ? 'bg-sucesso/10' : 'bg-erro/10'}`}>
              <Texto v="corpo" peso={600}>
                Lucro líquido ({d.netMargin.toLocaleString('pt-BR')}%)
              </Texto>
              <Texto v="num" cor={d.netProfitCents >= 0 ? 'sucessoInk' : 'erroInk'}>
                {formatBRL(d.netProfitCents)}
              </Texto>
            </View>
          </Card>
        )}

        {fluxo.isLoading ? (
          <Skeleton className="h-48 rounded-dd" />
        ) : fluxo.isError || !f ? (
          <ErroTela texto="Não deu para carregar o fluxo de caixa." onTentar={() => void fluxo.refetch()} />
        ) : (
          <Card className="gap-3">
            <Texto v="h4">Saldo dia a dia</Texto>
            {f.firstNegative ? (
              <Aviso
                tom="erro"
                texto={
                  f.firstNegative.kind === 'started'
                    ? `O caixa ficou negativo no dia ${formatDate(f.firstNegative.date)} (${formatBRL(f.firstNegative.balanceCents)}).`
                    : `No dia ${formatDate(f.firstNegative.date)} o caixa fica negativo (${formatBRL(f.firstNegative.balanceCents)}).`
                }
              />
            ) : null}
            <BarrasSaldo saldos={f.days.map((x) => ({ dia: x.date, centavos: x.balanceCents, previsto: x.projected }))} />
            <View className="flex-row justify-between">
              <Texto v="legenda" cor="inkSoft">
                Começo {formatBRL(f.openingCents)}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                Fim do mês {formatBRL(f.days[f.days.length - 1]?.balanceCents ?? f.openingCents)}
              </Texto>
            </View>
            <Texto v="legenda" cor="inkSoft">
              Barras claras são previsão. Despesas e saldo inicial são ajustados no computador, em Financeiro.
            </Texto>
          </Card>
        )}
      </View>
    </Page>
  );
}
