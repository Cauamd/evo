import { formatDateTime, mascararTelefone, whatsappLink } from '@evo/core';
import { useFeature, useMarkSiteLeadsRead, usePermissions, useSite, useSiteLeads, type SiteLead } from '@evo/data';
import { Globe, MessageCircle, Share2 } from 'lucide-react-native';
import { Linking, Share, View } from 'react-native';

import { webBase } from '@/lib/web-url';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Card, ErroTela, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

/** Página criada antes pelo editor (F4 T10): link, compartilhar e contatos. O editor completo segue na web; páginas novas são pedidas em Meu site (ADR 0035). */
export default function MeuSite() {
  const permitido = useFeature('landing-basica');
  const { isOwner } = usePermissions();
  const site = useSite();
  const leads = useSiteLeads(permitido);
  const marcar = useMarkSiteLeadsRead();

  if (!permitido)
    return (
      <Page titulo="Página e mensagens" voltar>
        <Vazio icone={Globe} titulo="Faz parte dos planos Completo e Deluxe" texto="A página do seu negócio com botão de WhatsApp, seus produtos e o seu endereço." />
      </Page>
    );

  const base = webBase();
  const s = site.data;
  const link = s && base ? `${base.replace(/\/$/, '')}/site/${s.slug}` : null;
  const lista = leads.data ?? [];
  const novas = lista.filter((l) => !l.readAt).length;

  const topo = (
    <View className="gap-3 pb-3">
      {site.isLoading ? null : !s ? (
        <Aviso tom="info" texto={isOwner ? 'Você ainda não tem página criada aqui. Peça a sua em Meu site.' : 'O site da empresa ainda não foi montado.'} />
      ) : (
        <Card className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <Texto v="corpo" peso={600}>
              Seu site
            </Texto>
            <Selo texto={s.published ? 'No ar' : 'Fora do ar'} tom={s.published ? 'sucesso' : 'neutro'} />
          </View>
          {link ? (
            <Texto v="legenda" cor="inkSoft" selectable>
              {link}
            </Texto>
          ) : null}
          {s.published && link ? (
            <View className="flex-row gap-2">
              <Botao titulo="Compartilhar" icone={Share2} variante="secundario" onPress={() => void Share.share({ message: `Conheça ${s.content.name || 'o nosso negócio'}: ${link}` })} />
              <Botao titulo="Abrir" variante="fantasma" onPress={() => void Linking.openURL(link)} />
            </View>
          ) : (
            <Texto v="legenda" cor="inkSoft">
              Para editar ou publicar, use o computador (Minha empresa → Meu site).
            </Texto>
          )}
        </Card>
      )}
      <View className="flex-row items-center justify-between">
        <Texto v="h4">Contatos{novas ? ` (${novas} novos)` : ''}</Texto>
        {novas ? <Botao titulo="Marcar como lidos" variante="fantasma" carregando={marcar.isPending} onPress={() => marcar.mutate()} /> : null}
      </View>
    </View>
  );

  return (
    <PageLista
      titulo="Página e mensagens"
      voltar
      cabecalho={topo}
      data={lista}
      keyExtractor={(l: SiteLead) => l.id}
      onRefresh={() => void Promise.all([site.refetch(), leads.refetch()])}
      refreshing={leads.isRefetching}
      vazio={
        leads.isLoading ? (
          <ListaSkeleton />
        ) : leads.isError ? (
          <ErroTela texto="Não deu para carregar as mensagens." onTentar={() => void leads.refetch()} />
        ) : (
          <Vazio icone={MessageCircle} titulo="Ninguém escreveu ainda" texto="Quem mandar mensagem pelo formulário do site aparece aqui e nos avisos." />
        )
      }
      renderItem={({ item: l }: { item: SiteLead }) => (
        <Card className="mb-2 gap-1.5">
          <View className="flex-row items-center justify-between gap-2">
            <Texto v="corpo" peso={600} style={{ flex: 1 }}>
              {l.name}
            </Texto>
            {!l.readAt ? <Selo texto="Nova" tom="indigo" /> : null}
          </View>
          <Texto v="legenda" cor="inkSoft">
            {mascararTelefone(l.phone)} · {formatDateTime(l.createdAt)}
          </Texto>
          <Texto v="corpo">{l.message}</Texto>
          <Botao titulo="Responder no WhatsApp" icone={MessageCircle} variante="secundario" onPress={() => void Linking.openURL(whatsappLink(l.phone, `Oi, ${l.name.split(' ')[0]}! Vi sua mensagem no nosso site.`) ?? '')} />
        </Card>
      )}
    />
  );
}
