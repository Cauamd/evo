import { DEPLOY_STEPS, TRAINING_STATUS_LABEL, TRAINING_TIMES, formatDate, formatDateTime, isoDay, trainingDayProblem, type DeployStep } from '@evo/core';
import { useFeature, useImplantationStatus, usePermissions, useRequestTraining, useTrainingRequests } from '@evo/data';
import { useRouter } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { rota } from '@/lib/ir';
import { SemAcesso, TelaBloqueada } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Card, Chip, ErroTela, Icone, MiniBotao, Nota, Skeleton, Texto, TituloSecao, avisar } from '@/ui/evo';

/** Para onde cada passo leva no app. */
const DESTINO: Record<DeployStep, string> = {
  dados: '/configuracoes',
  planilha: '/importar',
  equipe: '/equipe',
  marca: '/marca?aba=personalizacao',
  cobranca: '/cobrancas/conta',
  site: '/site',
  treinamento: '',
};

/** Próximos 10 dias úteis, a partir de amanhã. */
function diasUteis(hoje: string, n = 10): string[] {
  const fora: string[] = [];
  const d = new Date(`${hoje}T12:00:00Z`);
  while (fora.length < n) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dia = d.toISOString().slice(0, 10);
    if (!trainingDayProblem(dia, hoje)) fora.push(dia);
  }
  return fora;
}
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const rotuloDia = (dia: string) => `${SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()]}, ${dia.slice(8)}/${dia.slice(5, 7)}`;

/** Implantação (Deluxe, F4 T12): os passos se marcam sozinhos e o treinamento de 1h é pedido aqui. */
export default function Implantacao() {
  const router = useRouter();
  const permitido = useFeature('implantacao');
  const { isOwner } = usePermissions();
  const status = useImplantationStatus();
  if (!permitido) return <TelaBloqueada titulo="Implantação" recurso="implantacao" />;
  if (!isOwner) return <SemAcesso titulo="Implantação" />;
  const feito = status.data;
  const n = feito ? DEPLOY_STEPS.filter((s) => feito[s.id]).length : 0;
  const total = DEPLOY_STEPS.length;
  return (
    <Page titulo="Implantação" voltar>
      {status.isLoading ? (
        <Skeleton className="h-80 rounded-card" />
      ) : !feito ? (
        <ErroTela texto="Não deu para carregar os passos." onTentar={() => void status.refetch()} />
      ) : (
        <>
          <Card>
            <View className="flex-row items-center justify-between gap-3">
              <Texto v="h4" style={{ flex: 1 }}>
                {n === total ? 'Tudo pronto. Agora é só vender!' : `${n} de ${total} passos feitos`}
              </Texto>
              <Texto v="dado" cor="inkSoft" style={{ fontSize: 14 }}>
                {Math.round((n / total) * 100)}%
              </Texto>
            </View>
            <View accessibilityRole="progressbar" accessibilityLabel="Progresso da implantação" accessibilityValue={{ min: 0, max: total, now: n }} className="mb-2 mt-3 h-2 overflow-hidden rounded-full bg-lav-clara">
              <View className="h-full rounded-full bg-brand" style={{ width: `${(n / total) * 100}%` }} />
            </View>
            {DEPLOY_STEPS.map((s, i) => {
              const ok = feito[s.id];
              return (
                <View key={s.id} className={`flex-row items-center gap-3 py-3 ${i ? 'border-t border-line-light' : ''}`}>
                  <View className={`h-8 w-8 items-center justify-center rounded-full border-2 ${ok ? 'border-sucesso bg-sucesso' : 'border-line-light-hover'}`}>
                    {ok ? (
                      <Icone icone={Check} tamanho={16} cor="ink" />
                    ) : (
                      <Texto v="dado" cor="inkSoft" style={{ fontSize: 13 }}>
                        {i + 1}
                      </Texto>
                    )}
                  </View>
                  <View accessible accessibilityLabel={`${s.title}: ${ok ? 'feito' : 'a fazer'}. ${s.text}`} className="min-w-0 flex-1">
                    <Texto v="corpo" cor={ok ? 'inkSoft' : 'ink'} style={{ fontSize: 15, textDecorationLine: ok ? 'line-through' : 'none' }}>
                      {s.title}
                    </Texto>
                    <Texto v="legenda" cor="inkSoft">
                      {s.text}
                    </Texto>
                  </View>
                  {ok || !DESTINO[s.id] ? null : <MiniBotao titulo={s.cta} rotulo={`${s.cta}: ${s.title}`} icone={ChevronRight} onPress={() => router.push(rota(DESTINO[s.id]))} />}
                </View>
              );
            })}
          </Card>
          <Treinamento />
        </>
      )}
    </Page>
  );
}

function Treinamento() {
  const pedidos = useTrainingRequests();
  const pedir = useRequestTraining();
  const [dias] = useState(() => diasUteis(isoDay()));
  const [dia, setDia] = useState(dias[0]!);
  const [hora, setHora] = useState<string | null>(null);
  const [notas, setNotas] = useState('');
  const atual = pedidos.data?.find((r) => r.status === 'requested' || r.status === 'confirmed');
  if (pedidos.isLoading) return <Skeleton className="mt-4 h-40 rounded-card" />;
  if (pedidos.isError) return <ErroTela texto="Não deu para carregar o treinamento." onTentar={() => void pedidos.refetch()} />;
  return (
    <View>
      <TituloSecao>Treinamento de 1h</TituloSecao>
      {atual ? (
        <Aviso
          tom={atual.status === 'confirmed' ? 'sucesso' : 'info'}
          texto={
            atual.status === 'confirmed' && atual.scheduledAt
              ? `${TRAINING_STATUS_LABEL.confirmed}: marcado para ${formatDateTime(atual.scheduledAt)}.${atual.adminNote ? ` ${atual.adminNote}` : ''}`
              : `Você pediu ${formatDate(atual.preferredDate)} às ${atual.preferredTime}. O Evo confirma o horário e avisa no sino.${atual.adminNote ? ` ${atual.adminNote}` : ''}`
          }
        />
      ) : (
        <View className="gap-4">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-2 px-4" accessibilityRole="radiogroup" accessibilityLabel="Dia do treinamento">
            {dias.map((d) => (
              <Chip key={d} rotulo={rotuloDia(d)} ativo={dia === d} onPress={() => setDia(d)} />
            ))}
          </ScrollView>
          <View accessibilityRole="radiogroup" accessibilityLabel="Horário do treinamento" className="flex-row flex-wrap gap-2">
            {TRAINING_TIMES.map((h) => (
              <Chip key={h} rotulo={h} ativo={hora === h} onPress={() => setHora(h)} />
            ))}
          </View>
          <Campo rotulo="O que você quer ver no treinamento? (opcional)" value={notas} onChangeText={setNotas} multiline maxLength={500} />
          <Nota texto="A equipe do Evo confirma o horário por aqui e avisa no sino." />
          <Botao
            titulo="Pedir este horário"
            tamanho="lg"
            cheio
            desabilitado={!hora}
            carregando={pedir.isPending}
            onPress={() => {
              if (!hora) return;
              pedir.mutate(
                { date: dia, time: hora, notes: notas },
                { onSuccess: () => avisar('Pedido enviado', { detalhe: 'A equipe do Evo confirma o horário e avisa no sino.' }), onError: (e) => avisar('Não deu para pedir', { detalhe: textoErro(e), tom: 'erro' }) },
              );
            }}
          />
        </View>
      )}
    </View>
  );
}
