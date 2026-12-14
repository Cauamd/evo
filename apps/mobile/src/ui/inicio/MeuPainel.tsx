import { formatBRL, formatDate, goalPercent, panelLine } from '@evo/core';
import { useAddTask, useDeleteTask, useMyPanel, useStaffTasks, useToggleTask } from '@evo/data';
import { CheckCircle2, Circle, Target, Trash2, TrendingUp, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Aviso, Botao, Campo, Card, Icone, Indicador, Skeleton, Texto } from '@/ui/evo';

/** Meu painel do funcionário no Início do app (F4 T3): vendas de hoje, meta, comissão, pagamento e tarefas. */
export function MeuPainel({ largura }: { largura: number }) {
  const painel = useMyPanel();
  const empId = painel.data?.employee?.id ?? null;
  const tarefas = useStaffTasks(empId);
  const anotar = useAddTask();
  const marcar = useToggleTask();
  const apagar = useDeleteTask();
  const [nova, setNova] = useState('');

  if (painel.isLoading) return <Skeleton className="h-[148px] rounded-kpi" />;
  if (painel.isError) return <Aviso tom="erro" texto="Não deu para carregar o seu painel agora. Puxe para atualizar." />;
  const d = painel.data;
  const me = d?.employee;
  if (!d || !me) {
    return <Aviso tom="info" texto="Peça ao dono para ligar a sua ficha da equipe ao seu login. Aí suas vendas, a meta e os pagamentos aparecem aqui." />;
  }
  const pct = goalPercent(d.monthCents, me.goalCents);
  const nome = me.name.split(' ')[0] ?? me.name;
  const lista = tarefas.data ?? [];

  return (
    <View className="gap-4">
      <Texto v="corpo" cor="inkSoft">
        {panelLine(pct, nome)}
      </Texto>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }} snapToInterval={largura + 12} decelerationRate="fast">
        <Indicador escuro largura={largura} rotulo="Vendas de hoje" valor={formatBRL(d.todayCents)} icone={TrendingUp}>
          <Texto v="legenda" cor="lavSuave">
            {d.todayCount === 1 ? '1 venda' : `${d.todayCount} vendas`}
          </Texto>
        </Indicador>
        <Indicador largura={largura} rotulo="Meta do mês" valor={pct === null ? '—' : `${Math.min(pct, 999)}%`} icone={Target}>
          <Texto v="legenda" cor="inkSoft">
            {pct === null ? 'Sem meta definida este mês.' : `${formatBRL(d.monthCents)} de ${formatBRL(me.goalCents)}`}
          </Texto>
        </Indicador>
        <Indicador largura={largura} rotulo="Comissão do mês" valor={formatBRL(d.commissionCents)} icone={Wallet}>
          <Texto v="legenda" cor="inkSoft">
            {d.upcoming[0] ? `Próximo pagamento: ${formatBRL(d.upcoming[0].totalCents)} em ${formatDate(d.upcoming[0].dueDate)}` : `Pagamento perto do dia ${me.payDay}`}
          </Texto>
        </Indicador>
      </ScrollView>

      <Card className="gap-3">
        <Texto v="h4">Minhas tarefas</Texto>
        <View className="flex-row items-end gap-2">
          <View className="flex-1">
            <Campo rotulo="Nova tarefa" value={nova} onChangeText={setNova} maxLength={120} placeholder="Ex.: conferir o estoque" />
          </View>
          <Botao
            titulo="Anotar"
            variante="secundario"
            carregando={anotar.isPending}
            desabilitado={nova.trim().length < 2}
            onPress={() => anotar.mutate({ employeeId: me.id, title: nova }, { onSuccess: () => setNova('') })}
          />
        </View>
        {lista.length === 0 ? (
          <Texto v="legenda" cor="inkSoft">
            Tudo limpo por aqui.
          </Texto>
        ) : (
          lista.map((t) => (
            <View key={t.id} className="flex-row items-center gap-2">
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: t.done }}
                accessibilityLabel={t.title}
                onPress={() => marcar.mutate({ id: t.id, done: !t.done })}
                className="min-h-11 flex-1 flex-row items-center gap-3">
                <Icone icone={t.done ? CheckCircle2 : Circle} cor={t.done ? 'sucessoInk' : 'inkSoft'} />
                <Texto v="corpo" cor={t.done ? 'inkSoft' : 'ink'} style={t.done ? { textDecorationLine: 'line-through', flex: 1 } : { flex: 1 }}>
                  {t.title}
                </Texto>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Apagar tarefa ${t.title}`} onPress={() => apagar.mutate(t.id)} className="h-11 w-11 items-center justify-center">
                <Icone icone={Trash2} cor="inkSoft" />
              </Pressable>
            </View>
          ))
        )}
      </Card>
    </View>
  );
}
