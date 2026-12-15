import {
  formatDateTime,
  supportDueText,
  supportResponseHours,
  TICKET_STATUS_LABEL,
  type SupportTicket,
} from '@evo/core';
import { usePlan, useSupportTickets } from '@evo/data';
import { useRouter } from 'expo-router';
import { LifeBuoy, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import {
  Aviso,
  Botao,
  Card,
  ErroTela,
  ListaSkeleton,
  Selo,
  Texto,
  Vazio,
  type TomSelo,
} from '@/ui/evo';

const TOM: Record<SupportTicket['status'], TomSelo> = {
  open: 'aviso',
  answered: 'indigo',
  resolved: 'sucesso',
};

/** Suporte no app (F4 T12): abrir e acompanhar chamados. */
export default function Suporte() {
  const router = useRouter();
  const plan = usePlan();
  const horas = supportResponseHours(plan);
  const q = useSupportTickets();
  const agora = new Date();
  return (
    <PageLista
      titulo="Suporte"
      voltar
      cabecalho={
        <View className="gap-3 pb-3">
          <Aviso
            tom="info"
            texto={
              horas
                ? `Seu plano tem resposta em até ${horas}h úteis (seg a sex, 9h às 18h). A resposta aparece aqui e no sino.`
                : 'Respondemos por ordem de chegada, em horário comercial. A resposta aparece aqui e no sino.'
            }
          />
          <Botao
            titulo="Abrir chamado"
            icone={Plus}
            onPress={() => router.push(rota('/suporte/novo'))}
          />
        </View>
      }
      data={q.data ?? []}
      keyExtractor={(t: SupportTicket) => t.id}
      onRefresh={() => void q.refetch()}
      refreshing={q.isRefetching}
      vazio={
        q.isLoading ? (
          <ListaSkeleton />
        ) : q.isError ? (
          <ErroTela texto="Não deu para carregar os chamados." onTentar={() => void q.refetch()} />
        ) : (
          <Vazio
            icone={LifeBuoy}
            titulo="Nenhum chamado"
            texto="Quando precisar, abra um chamado. A gente responde por aqui."
          />
        )
      }
      renderItem={({ item: t }: { item: SupportTicket }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Chamado nº ${t.number}: ${t.subject}`}
          onPress={() => router.push(rota(`/suporte/${t.id}`))}
        >
          <Card className="mb-2 gap-1">
            <View className="flex-row items-center gap-2">
              <Texto v="legenda" cor="inkSoft">
                nº {t.number}
              </Texto>
              <Texto v="corpo" peso={600} style={{ flex: 1 }} numberOfLines={1}>
                {t.subject}
              </Texto>
              <Selo texto={TICKET_STATUS_LABEL[t.status]} tom={TOM[t.status]} />
            </View>
            <Texto v="legenda" cor="inkSoft">
              {formatDateTime(t.createdAt)}
              {t.status === 'open' && t.dueAt
                ? ` · ${supportDueText(agora, new Date(t.dueAt))}`
                : ''}
            </Texto>
          </Card>
        </Pressable>
      )}
    />
  );
}
