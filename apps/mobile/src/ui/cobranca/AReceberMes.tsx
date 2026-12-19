import { formatBRL, formatDate, isoDay } from '@evo/core';
import { useReceivables, type Charge } from '@evo/data';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Botao, BotaoIcone, Card, ErroTela, MiniBotao, Nota, Selo, Skeleton, Texto, TituloSecao } from '@/ui/evo';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const dois = (n: number) => String(n).padStart(2, '0');

interface Conta {
  id: string;
  cliente: string;
  rotulo: string;
  vence: string;
  centavos: number;
  vencida: boolean;
  destino: string;
}

/** Calendário do que entra: fiados em aberto e cobranças avulsas (a cobrança de um fiado não conta duas vezes). */
export function AReceberMes({ cobrancas }: { cobrancas: Charge[] }) {
  const router = useRouter();
  const fiados = useReceivables();
  const hoje = isoDay();
  const [ym, setYm] = useState({ a: Number(hoje.slice(0, 4)), m: Number(hoje.slice(5, 7)) - 1 });
  const [dia, setDia] = useState<number | null>(null);
  const contas = useMemo<Conta[]>(() => {
    const abertas = cobrancas.filter((c) => c.status === 'pending');
    const credito = fiados.data ?? [];
    return [
      ...contasDeFiado(credito, abertas, hoje),
      ...abertas
        .filter((c) => !c.salePaymentId || !credito.some((r) => r.salePaymentId === c.salePaymentId))
        .map((c) => ({ id: c.id, cliente: c.customerName, rotulo: `Cobrança #${c.number}`, vence: c.dueOn, centavos: c.amountCents, vencida: c.dueOn < hoje, destino: `/cobrancas/${c.id}` })),
    ].sort((a, b) => a.vence.localeCompare(b.vence));
  }, [cobrancas, fiados.data, hoje]);

  if (fiados.isLoading) return <Skeleton className="h-80 rounded-card" />;
  if (fiados.isError) return <ErroTela texto="Não deu para carregar o que falta receber." onTentar={() => void fiados.refetch()} />;

  const mes = `${ym.a}-${dois(ym.m + 1)}`;
  const doMes = contas.filter((c) => c.vence.startsWith(mes));
  const doDia = (d: number) => doMes.filter((c) => Number(c.vence.slice(8)) === d);
  const vencidas = contas.filter((c) => c.vencida);
  const mostradas = dia ? doDia(dia) : doMes;
  const soma = (l: Conta[]) => l.reduce((t, c) => t + c.centavos, 0);
  const antes = new Date(ym.a, ym.m, 1).getDay();
  const dias = new Date(ym.a, ym.m + 1, 0).getDate();
  const casas: (number | null)[] = [...Array.from({ length: antes }, () => null), ...Array.from({ length: dias }, (_, i) => i + 1)];
  while (casas.length % 7) casas.push(null);
  const semanas = Array.from({ length: casas.length / 7 }, (_, i) => casas.slice(i * 7, i * 7 + 7));
  const mudar = (d: number) => {
    setDia(null);
    setYm(({ a, m }) => ({ a: m + d < 0 ? a - 1 : m + d > 11 ? a + 1 : a, m: (m + d + 12) % 12 }));
  };

  return (
    <View>
      {vencidas.length ? (
        <View className="mb-3">
          <Nota tom="aviso" texto={`${vencidas.length} ${vencidas.length === 1 ? 'conta vencida' : 'contas vencidas'}: ${formatBRL(soma(vencidas))}. Em Lembretes, a mensagem já está pronta.`} />
        </View>
      ) : null}
      <Card className="p-3">
        <View className="flex-row items-center justify-between">
          <BotaoIcone rotulo="Mês anterior" icone={ChevronLeft} onPress={() => mudar(-1)} />
          <Texto v="corpo" peso={600} accessibilityLiveRegion="polite">
            {MESES[ym.m]} {ym.a}
          </Texto>
          <BotaoIcone rotulo="Próximo mês" icone={ChevronRight} onPress={() => mudar(1)} />
        </View>
        <View className="mt-1 flex-row" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
            <Texto key={i} v="legenda" cor="inkSoft" className="flex-1 text-center" style={{ fontSize: 12 }}>
              {d}
            </Texto>
          ))}
        </View>
        {semanas.map((s, i) => (
          <View key={i} className="mt-1 flex-row gap-1">
            {s.map((d, j) => {
              if (!d) return <View key={`v${j}`} className="flex-1" />;
              const itens = doDia(d);
              const ativo = dia === d;
              const eHoje = hoje === `${mes}-${dois(d)}`;
              return (
                <Pressable
                  key={d}
                  accessibilityRole="button"
                  accessibilityState={{ selected: ativo }}
                  accessibilityLabel={`${d} de ${MESES[ym.m]}${itens.length ? `: ${itens.length} a receber, ${formatBRL(soma(itens))}` : ''}`}
                  onPress={() => setDia(ativo ? null : d)}
                  className={`h-11 flex-1 items-center justify-center rounded-[10px] border-2 ${ativo ? 'border-indigo bg-indigo' : eHoje ? 'border-lav-deco bg-white' : 'border-transparent bg-white'}`}>
                  <Texto v="dado" cor={ativo ? 'lavClara' : 'ink'} style={{ fontSize: 13, lineHeight: 16 }}>
                    {d}
                  </Texto>
                  <View className={`mt-0.5 h-1.5 w-1.5 rounded-full ${itens.length ? (itens.some((c) => c.vencida) ? 'bg-erro-ink' : 'bg-sucesso') : ''}`} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </Card>
      <TituloSecao>
        {dia ? `Dia ${dia}` : `A receber em ${MESES[ym.m]!.toLowerCase()}`} · {formatBRL(soma(mostradas))}
      </TituloSecao>
      {mostradas.length === 0 ? (
        <Texto v="legenda" cor="inkSoft">
          Nada para receber {dia ? 'nesse dia' : 'nesse mês'}.
        </Texto>
      ) : (
        <View className="gap-2">
          {mostradas.map((c) => (
            <Card key={c.id} className="flex-row items-center gap-2 p-3">
              <View className="min-w-0 flex-1">
                <Texto v="corpo" numberOfLines={1} style={{ fontSize: 15 }}>
                  {c.cliente}
                </Texto>
                <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                  {c.rotulo} · {formatDate(c.vence)}
                </Texto>
              </View>
              <View className="items-end gap-1">
                <Texto v="dado" style={{ fontSize: 14 }}>
                  {formatBRL(c.centavos)}
                </Texto>
                {c.vencida ? <Selo texto="Vencida" tom="erro" /> : null}
              </View>
              <MiniBotao titulo="Abrir" rotulo={`Abrir ${c.rotulo} de ${c.cliente}`} onPress={() => router.push(rota(c.destino))} />
            </Card>
          ))}
        </View>
      )}
      <View className="mt-4 items-start">
        <Botao titulo="Ver todos os fiados" variante="fantasma" onPress={() => router.push(rota('/receber'))} />
      </View>
    </View>
  );
}

/** Cada fiado em aberto; com cobrança criada, "Abrir" leva à cobrança. */
function contasDeFiado(fiados: NonNullable<ReturnType<typeof useReceivables>['data']>, abertas: Charge[], hoje: string): Conta[] {
  return fiados
    .filter((r) => r.remainingCents > 0)
    .map((r) => {
      const cobranca = abertas.find((c) => c.salePaymentId === r.salePaymentId);
      return {
        id: r.salePaymentId,
        cliente: r.customerName ?? 'Cliente',
        rotulo: `Venda #${r.saleNumber}`,
        vence: r.dueDate,
        centavos: r.remainingCents,
        vencida: r.dueDate < hoje,
        destino: cobranca ? `/cobrancas/${cobranca.id}` : `/receber/${r.salePaymentId}`,
      };
    });
}
