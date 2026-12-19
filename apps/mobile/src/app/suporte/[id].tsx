import { formatDateTime, SUPPORT_LIMITS, supportDueText, TICKET_STATUS_LABEL } from '@evo/core';
import {
  useReplyTicket,
  useResolveTicket,
  useSupportAttachmentLink,
  useSupportReplies,
  useSupportTickets,
} from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { Paperclip } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { Botao, Campo, Card, Carregando, ErroTela, Selo, Texto, avisar } from '@/ui/evo';

/** Conversa de um chamado (F4 T12). */
export default function Chamado() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lista = useSupportTickets();
  const t = lista.data?.find((x) => x.id === id) ?? null;
  const respostas = useSupportReplies(id ?? null);
  const responder = useReplyTicket();
  const resolver = useResolveTicket();
  const anexo = useSupportAttachmentLink();
  const [texto, setTexto] = useState('');

  if (lista.isLoading)
    return (
      <Page titulo="Chamado" voltar>
        <Carregando />
      </Page>
    );
  if (!t)
    return (
      <Page titulo="Chamado" voltar>
        <ErroTela texto="Chamado não encontrado." onTentar={() => void lista.refetch()} />
      </Page>
    );

  return (
    <Page titulo={`Chamado nº ${t.number}`} voltar>
      <View className="gap-3">
        <View className="flex-row items-center gap-2">
          <Texto v="h4" style={{ flex: 1 }}>
            {t.subject}
          </Texto>
          <Selo
            texto={TICKET_STATUS_LABEL[t.status]}
            tom={t.status === 'resolved' ? 'sucesso' : t.status === 'answered' ? 'indigo' : 'aviso'}
          />
        </View>
        <Texto v="legenda" cor="inkSoft">
          {formatDateTime(t.createdAt)}
          {t.status === 'open' && t.dueAt
            ? ` · ${supportDueText(new Date(), new Date(t.dueAt))}`
            : ''}
        </Texto>
        <Card>
          <Texto v="corpo">{t.description}</Texto>
        </Card>
        {t.attachmentPath ? (
          <Botao
            titulo="Ver anexo"
            icone={Paperclip}
            variante="fantasma"
            onPress={async () => {
              try {
                await Linking.openURL(await anexo.mutateAsync(t.attachmentPath!));
              } catch (e) {
                avisar('Não deu certo', { detalhe: e instanceof Error ? e.message : 'Tente de novo.', tom: 'erro' });
              }
            }}
          />
        ) : null}
        {respostas.isError ? (
          <ErroTela
            texto="Não deu para carregar as respostas."
            onTentar={() => void respostas.refetch()}
          />
        ) : (
          (respostas.data ?? []).map((r) => (
            <Card key={r.id} className={r.author === 'evo' ? 'bg-lav-clara' : ''}>
              <Texto v="legenda" peso={600}>
                {r.author === 'evo' ? 'Evo' : 'Você'} · {formatDateTime(r.createdAt)}
              </Texto>
              <Texto v="corpo">{r.body}</Texto>
            </Card>
          ))
        )}
        <Campo
          rotulo="Responder"
          value={texto}
          onChangeText={setTexto}
          maxLength={SUPPORT_LIMITS.reply[1]}
          multiline
        />
        <Botao
          titulo="Enviar"
          variante="secundario"
          carregando={responder.isPending}
          desabilitado={!texto.trim()}
          onPress={() =>
            responder.mutate(
              { ticketId: t.id, body: texto },
              {
                onSuccess: () => setTexto(''),
                onError: (e) => avisar('Não deu certo', { detalhe: e.message, tom: 'erro' }),
              },
            )
          }
        />
        {t.status !== 'resolved' ? (
          <Botao
            titulo="Já resolveu"
            variante="fantasma"
            carregando={resolver.isPending}
            onPress={() => resolver.mutate(t.id)}
          />
        ) : null}
      </View>
    </Page>
  );
}
