import { formatBRL, formatBRLCompacto, formatDate, monthBounds, type FlowDay } from '@evo/core';
import { useCashFlow, useSetOpeningBalance } from '@evo/data';
import { Sheet as IconePlanilha } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Path, Text as SvgTexto } from 'react-native-svg';

import { compartilharCsv, reais } from '@/lib/csv';
import { textoErro } from '@/lib/erro';
import { avisar, Botao, CampoMoeda, Card, ErroTela, LinhaDado, MiniBotao, Nota, Selo, Skeleton, Texto, TituloSecao } from '@/ui/evo';
import { colors } from '@/ui/evo/tema';

const ALTURA = 180;
const TOPO = 12;

/** Saldo dia a dia: linha cheia no que aconteceu, tracejada na previsão. */
function GraficoSaldo({ dias }: { dias: FlowDay[] }) {
  const [largura, setLargura] = useState(0);
  const valores = dias.map((d) => d.balanceCents);
  const max = Math.max(0, ...valores);
  const min = Math.min(0, ...valores);
  const faixa = max - min || 1;
  const x = (i: number) => (dias.length < 2 ? 0 : (i / (dias.length - 1)) * largura);
  const y = (v: number) => TOPO + ((max - v) / faixa) * (ALTURA - TOPO * 2);
  const traco = (de: number, ate: number) =>
    dias
      .slice(de, ate + 1)
      .map((d, i) => `${i ? 'L' : 'M'}${x(de + i).toFixed(1)} ${y(d.balanceCents).toFixed(1)}`)
      .join(' ');
  const corte = dias.findIndex((d) => d.projected);
  const ultimoReal = corte === -1 ? dias.length - 1 : corte - 1;
  const fim = dias[dias.length - 1]?.balanceCents ?? 0;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Saldo dia a dia. Termina o mês em ${formatBRL(fim)}.`} onLayout={(e) => setLargura(e.nativeEvent.layout.width)} style={{ height: ALTURA + 18 }}>
      {largura > 0 ? (
        <Svg width={largura} height={ALTURA + 18}>
          <Line x1={0} x2={largura} y1={y(0)} y2={y(0)} stroke={colors.lavDeco} strokeWidth={1} strokeDasharray="2 4" />
          {ultimoReal > 0 ? <Path d={traco(0, ultimoReal)} stroke={colors.indigo} strokeWidth={2.5} fill="none" strokeLinejoin="round" /> : null}
          {corte !== -1 ? <Path d={traco(Math.max(0, ultimoReal), dias.length - 1)} stroke={colors.indigo} strokeWidth={2.5} strokeDasharray="5 5" fill="none" strokeLinejoin="round" /> : null}
          <SvgTexto x={0} y={TOPO - 2} fontSize={10} fill={colors.inkSoft}>
            {formatBRLCompacto(max)}
          </SvgTexto>
          {dias.map((d, i) =>
            i % 7 === 0 ? (
              <SvgTexto key={d.date} x={Math.min(x(i), largura - 12)} y={ALTURA + 14} fontSize={10} fill={colors.inkSoft}>
                {Number(d.date.slice(8))}
              </SvgTexto>
            ) : null,
          )}
        </Svg>
      ) : null}
    </View>
  );
}

/** Aba Fluxo de caixa: aviso de saldo negativo, gráfico, saldo inicial e o dia a dia. */
export function Fluxo({ mes }: { mes: string }) {
  const { from, to } = monthBounds(mes);
  const fluxo = useCashFlow(from, to);
  const salvarSaldo = useSetOpeningBalance();
  const [abertura, setAbertura] = useState<number | null>(null);
  const f = fluxo.data;
  if (fluxo.isLoading) return <Skeleton className="h-72" />;
  if (fluxo.isError || !f) return <ErroTela texto="Não deu para carregar o fluxo de caixa." onTentar={() => void fluxo.refetch()} />;
  const fim = f.days[f.days.length - 1]?.balanceCents ?? f.openingCents;
  const comMovimento = f.days.filter((d) => d.inCents || d.outCents);
  const exportar = () =>
    void compartilharCsv(`fluxo-de-caixa_${mes}.csv`, [
      ['Data', 'Entradas', 'Saídas', 'Saldo', 'Tipo'],
      ...f.days.map((d) => [formatDate(d.date), reais(d.inCents), reais(d.outCents), reais(d.balanceCents), d.projected ? 'Previsto' : 'Realizado']),
    ]);
  return (
    <View>
      {f.firstNegative ? (
        <Nota tom="aviso" texto={`O saldo fica negativo em ${formatDate(f.firstNegative.date)} (${formatBRL(f.firstNegative.balanceCents)}). Antecipe cobranças ou adie uma despesa.`} />
      ) : (
        <Nota texto={`Pelo previsto, o saldo ${fim >= 0 ? 'fica positivo' : 'não piora'} até o fim do mês. Fecha em ${formatBRL(fim)}.`} />
      )}
      <Card className="mt-3 p-3">
        <GraficoSaldo dias={f.days} />
        <Texto v="legenda" cor="inkSoft" className="mt-1">
          Linha cheia: realizado. Tracejada: previsto (a receber, contas, despesas e equipe agendadas).
        </Texto>
      </Card>
      <Card className="mt-3 gap-3">
        <CampoMoeda rotulo="Saldo no início do mês" valor={abertura ?? f.openingCents} onChange={setAbertura} />
        {abertura !== null && abertura !== f.openingCents ? (
          <Botao
            titulo="Salvar saldo"
            variante="secundario"
            cheio
            carregando={salvarSaldo.isPending}
            onPress={() =>
              salvarSaldo.mutate(abertura, {
                onSuccess: () => {
                  setAbertura(null);
                  avisar('Saldo inicial salvo');
                },
                onError: (e) => avisar('Não deu para salvar o saldo', { tom: 'erro', detalhe: textoErro(e) }),
              })
            }
          />
        ) : null}
      </Card>
      <TituloSecao acao={<MiniBotao titulo="Excel" icone={IconePlanilha} onPress={exportar} />}>Dia a dia</TituloSecao>
      {comMovimento.length === 0 ? (
        <Texto v="legenda" cor="inkSoft">
          Nada entra nem sai neste mês.
        </Texto>
      ) : (
        <View className="gap-1.5">
          {comMovimento.map((d) => (
            <View key={d.date} className="rounded-[12px] bg-white px-3 py-2">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-2">
                  <Texto v="corpo" style={{ fontSize: 14 }}>
                    {formatDate(d.date)}
                  </Texto>
                  {d.projected ? <Selo texto="previsto" tom="info" /> : null}
                </View>
                <Texto v="dado" cor={d.balanceCents < 0 ? 'erroInk' : 'ink'} style={{ fontSize: 14 }}>
                  {formatBRL(d.balanceCents)}
                </Texto>
              </View>
              <LinhaDado rotulo="Entra / sai" valor={`+${formatBRL(d.inCents)} / −${formatBRL(d.outCents)}`} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
