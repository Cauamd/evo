import { formatBRL, formatDate, goalPercent, panelLine, periodLabel, receiptPayrollUrl } from '@evo/core';
import { useAddTask, useDeleteTask, useMyPanel, useStaffTasks, useToggleTask } from '@evo/data';
import { CalendarClock, CheckCircle2, Circle, Plus, Target, Trash2, TrendingUp, Wallet, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { webBase } from '@/lib/web-url';
import { Aviso, Botao, BotaoIcone, Campo, Card, Icone, MiniBotao, Selo, Skeleton, Texto, TituloSecao, avisar } from '@/ui/evo';

const primeiro = (n: string) => n.split(' ')[0] ?? n;

function Quadro({ icone, titulo, children }: { icone: LucideIcon; titulo: string; children: ReactNode }) {
  return (
    <Card className="flex-1 gap-1">
      <View className="flex-row items-center gap-1.5">
        <Icone icone={icone} tamanho={16} cor="inkSoft" />
        <Texto v="legenda" cor="inkSoft">
          {titulo}
        </Texto>
      </View>
      {children}
    </Card>
  );
}

/** Painel do funcionário (F4 T3): vendas de hoje, comissão, meta, próximo pagamento, tarefas e recibos. Sem custo nem lucro. */
export function MeuPainel({ pessoa }: { pessoa?: string | null }) {
  const deOutro = pessoa !== undefined;
  const painel = useMyPanel(pessoa ?? null, !deOutro || !!pessoa);
  const empId = painel.data?.employee?.id ?? null;
  const tarefas = useStaffTasks(empId);
  const anotar = useAddTask();
  const marcar = useToggleTask();
  const apagar = useDeleteTask();
  const [nova, setNova] = useState('');
  const base = webBase();

  if (painel.isLoading) return <Skeleton className="h-[220px] rounded-card" />;
  if (painel.isError) return <Aviso tom="erro" texto="Não deu para carregar o painel agora. Puxe para atualizar." />;
  const d = painel.data;
  const me = d?.employee;
  if (!d || !me) return <Aviso tom="info" texto="Peça ao dono para ligar a sua ficha da equipe ao seu login. Aí suas vendas, a meta e os pagamentos aparecem aqui." />;

  const pct = goalPercent(d.monthCents, me.goalCents);
  const nome = primeiro(me.name);
  const lista = tarefas.data ?? [];
  const pagamentos = [...d.upcoming, ...d.receipts];
  const falhou = (e: unknown) => avisar('Não deu para salvar a tarefa', { detalhe: textoErro(e), tom: 'erro' });
  const incluir = () => {
    if (nova.trim().length < 2) return;
    anotar.mutate({ employeeId: me.id, title: nova }, { onSuccess: () => setNova(''), onError: falhou });
  };

  return (
    <View>
      <Texto v="corpo" cor="inkSoft" className="mb-4" style={{ fontSize: 15 }}>
        {/* sem meta, mas já vendeu no mês: nada de "primeira venda" */}
        {panelLine(pct || (d.monthCents > 0 ? 1 : 0), nome)}
      </Texto>
      <View className="gap-3">
        <View className="flex-row gap-3">
          <Quadro icone={TrendingUp} titulo="Hoje">
            <Texto v="dado" adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: 20, lineHeight: 26 }}>
              {formatBRL(d.todayCents)}
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              {d.todayCount === 1 ? '1 venda' : `${d.todayCount} vendas`}
            </Texto>
          </Quadro>
          <Quadro icone={Wallet} titulo="Comissão">
            <Texto v="dado" adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: 20, lineHeight: 26 }}>
              {formatBRL(d.commissionCents)}
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              {me.commissionPct ? `${String(me.commissionPct).replace('.', ',')}% em ${periodLabel(d.period)}` : 'Sem comissão'}
            </Texto>
          </Quadro>
        </View>
        <Quadro icone={Target} titulo="Meta do mês">
          {pct === null ? (
            <Texto v="legenda" cor="inkSoft">
              Sem meta definida este mês.
            </Texto>
          ) : (
            <>
              <View className="flex-row items-baseline justify-between gap-2">
                <Texto v="dado" style={{ fontSize: 20, lineHeight: 26 }}>
                  {Math.min(pct, 999)}%
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  {formatBRL(d.monthCents)} de {formatBRL(me.goalCents)}
                </Texto>
              </View>
              <View accessibilityRole="progressbar" accessibilityLabel="Meta do mês" accessibilityValue={{ min: 0, max: 100, now: Math.min(100, pct) }} className="mt-1 h-2 overflow-hidden rounded-full bg-lav-clara">
                <View className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, pct)}%` }} />
              </View>
            </>
          )}
        </Quadro>
        <Quadro icone={CalendarClock} titulo="Próximo pagamento">
          {d.upcoming[0] ? (
            <View className="flex-row flex-wrap items-baseline gap-x-2">
              <Texto v="dado" style={{ fontSize: 20, lineHeight: 26 }}>
                {formatBRL(d.upcoming[0].totalCents)}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                previsto para {formatDate(d.upcoming[0].dueDate)}
              </Texto>
            </View>
          ) : (
            <Texto v="legenda" cor="inkSoft">
              Nada agendado ainda. O dono prepara perto do dia {me.payDay}.
            </Texto>
          )}
        </Quadro>
      </View>

      <TituloSecao>{deOutro ? `Tarefas de ${nome}` : 'Minhas tarefas'}</TituloSecao>
      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <Campo rotulo="Nova tarefa" value={nova} onChangeText={setNova} maxLength={120} placeholder="Ex.: conferir o estoque" returnKeyType="done" onSubmitEditing={incluir} />
        </View>
        <View>
          <Botao titulo="Anotar" icone={Plus} variante="secundario" carregando={anotar.isPending} desabilitado={nova.trim().length < 2} onPress={incluir} />
        </View>
      </View>
      {tarefas.isError ? (
        <View className="mt-3">
          <Aviso tom="erro" texto="Não deu para carregar as tarefas agora." />
        </View>
      ) : lista.length === 0 ? (
        <Texto v="legenda" cor="inkSoft" className="mt-3">
          Tudo limpo por aqui.
        </Texto>
      ) : (
        <View className="mt-2">
          {lista.map((t) => (
            <View key={t.id} className="flex-row items-center">
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: t.done }}
                accessibilityLabel={t.title}
                onPress={() => marcar.mutate({ id: t.id, done: !t.done }, { onError: falhou })}
                className="min-h-12 flex-1 flex-row items-center gap-3">
                <Icone icone={t.done ? CheckCircle2 : Circle} cor={t.done ? 'sucessoInk' : 'inkSoft'} />
                <Texto v="corpo" cor={t.done ? 'inkSoft' : 'ink'} style={{ flex: 1, textDecorationLine: t.done ? 'line-through' : 'none' }}>
                  {t.title}
                </Texto>
              </Pressable>
              <BotaoIcone rotulo={`Apagar tarefa ${t.title}`} icone={Trash2} cor="inkSoft" onPress={() => apagar.mutate(t.id, { onError: falhou })} />
            </View>
          ))}
        </View>
      )}

      <TituloSecao>{deOutro ? 'Pagamentos e recibos' : 'Meus pagamentos e recibos'}</TituloSecao>
      {pagamentos.length === 0 ? (
        <Texto v="legenda" cor="inkSoft">
          Os recibos aparecem aqui assim que o dono marcar o pagamento.
        </Texto>
      ) : (
        <Card className="px-4 py-1">
          {pagamentos.map((p, i) => (
            <View key={p.id} className={`flex-row items-center gap-3 py-2.5 ${i ? 'border-t border-line-light' : ''}`}>
              <View className="min-w-0 flex-1">
                <Texto v="corpo" style={{ fontSize: 15 }}>
                  {periodLabel(p.period)}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  {p.paidAt ? `Pago em ${formatDate(p.paidAt)}` : `Previsto para ${formatDate(p.dueDate)}`}
                </Texto>
              </View>
              <Texto v="dado" style={{ fontSize: 14 }}>
                {formatBRL(p.totalCents)}
              </Texto>
              {p.publicCode && base ? (
                <MiniBotao titulo="Recibo" rotulo={`Abrir recibo de ${periodLabel(p.period)}`} onPress={() => void Linking.openURL(receiptPayrollUrl(base, p.publicCode!))} />
              ) : p.paidAt ? null : (
                <Selo texto="Agendado" tom="info" />
              )}
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}
