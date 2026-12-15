import { REMINDER_KIND_LABEL, fillTemplate, formatBRL, formatDate, whatsappLink } from '@evo/core';
import { useFeature, useRemindersToday, useReminderSettings, useSetReminderStatus, type ReminderItem } from '@evo/data';
import { BellRing, MessageCircle } from 'lucide-react-native';
import { Linking, View } from 'react-native';

import { PageLista } from '@/ui/casca/PageLista';
import { Page } from '@/ui/casca/Page';
import { Botao, Card, ErroTela, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

/** Fila de lembretes de hoje (ADR 0028). As regras e as mensagens são ajustadas na web (ADR 0029). */
export default function Lembretes() {
  const permitido = useFeature('lembretes-whatsapp');
  const regras = useReminderSettings();
  const { data = [], isLoading, isError, refetch, isRefetching } = useRemindersToday(permitido);
  const status = useSetReminderStatus();
  const pendentes = data.filter((r) => r.status === 'pending').length;

  if (!permitido)
    return (
      <Page titulo="Lembretes" voltar>
        <Vazio icone={BellRing} titulo="Faz parte do plano Deluxe" texto="O Evo monta a fila de lembretes dos fiados e cobranças; você toca e o WhatsApp abre com a mensagem pronta." />
      </Page>
    );

  const mandar = (r: ReminderItem, wa: string) => {
    void Linking.openURL(wa);
    status.mutate({ id: r.id, status: 'sent' });
  };

  return (
    <PageLista
      titulo="Lembretes de hoje"
      voltar
      hero={
        <View>
          <Texto v="legenda" cor="lavSuave">
            Para mandar
          </Texto>
          <Texto v="num" cor="lavClara" style={{ fontSize: 28, lineHeight: 32 }}>
            {pendentes}
          </Texto>
        </View>
      }
      data={data}
      keyExtractor={(r: ReminderItem) => r.id}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading || regras.isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar os lembretes." onTentar={() => void refetch()} />
        ) : (
          <Vazio icone={BellRing} titulo="Nenhum lembrete para hoje" texto="Quando um fiado ou uma cobrança estiver perto de vencer, o lembrete aparece aqui na hora marcada." />
        )
      }
      renderItem={({ item: r }: { item: ReminderItem }) => {
        const s = regras.data;
        const texto = s
          ? fillTemplate(s.templates[r.kind], { cliente: r.customerName.split(' ')[0] ?? r.customerName, valor: formatBRL(r.amountCents), vencimento: formatDate(r.dueOn), link: r.link })
          : '';
        const wa = whatsappLink(r.customerPhone, texto);
        const enviado = r.status === 'sent';
        return (
          <Card className={`mb-2 gap-2 ${enviado ? 'opacity-60' : ''}`}>
            <View className="flex-row items-center justify-between gap-2">
              <Texto v="corpo" peso={600} style={{ flex: 1 }}>
                {r.customerName} · {formatBRL(r.amountCents)}
              </Texto>
              <Selo texto={enviado ? 'Enviado' : REMINDER_KIND_LABEL[r.kind]} tom={enviado ? 'sucesso' : r.kind === 'after' ? 'erro' : 'aviso'} />
            </View>
            <Texto v="legenda" cor="inkSoft">
              {r.origin} · vence {formatDate(r.dueOn)}
            </Texto>
            <Texto v="legenda">{texto}</Texto>
            {enviado ? (
              <Botao titulo="Desfazer" variante="fantasma" onPress={() => status.mutate({ id: r.id, status: 'pending' })} />
            ) : (
              <View className="flex-row gap-2">
                {wa ? <Botao titulo="Mandar" icone={MessageCircle} onPress={() => mandar(r, wa)} /> : <Texto v="legenda" cor="erroInk">Cliente sem celular cadastrado.</Texto>}
                <Botao titulo="Pular" variante="fantasma" onPress={() => status.mutate({ id: r.id, status: 'skipped' })} />
              </View>
            )}
          </Card>
        );
      }}
    />
  );
}
