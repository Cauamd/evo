import { QUOTE_STATUS_LABEL, formatBRL, formatDate, isoDay, quoteEffectiveStatus, quotePublicUrl, quoteWhatsAppMessage, whatsappShareLink } from '@evo/core';
import { useCompany, useModules, useQuotes } from '@evo/data';
import * as Linking from 'expo-linking';
import { FileText, MessageCircle } from 'lucide-react-native';
import { Alert } from 'react-native';

import { webBase } from '@/lib/web-url';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Deslizavel, ErroTela, Linha, ListaSkeleton, Selo, Vazio, type TomSelo } from '@/ui/evo';

/** Orçamentos: lista e envio do link pelo WhatsApp (deslizar ou tocar). A criação fica no navegador por enquanto. */
export default function Orcamentos() {
  const { modules } = useModules();
  const { active } = useCompany();
  const { data = [], isLoading, isError, refetch, isRefetching } = useQuotes();
  const hoje = isoDay();

  if (!modules.includes('quotes'))
    return (
      <Page titulo="Orçamentos" voltar>
        <Vazio icone={FileText} titulo="Orçamentos desligados" texto="O dono liga o módulo Orçamentos em Mais, Módulos." />
      </Page>
    );

  const enviar = (q: (typeof data)[number]) => {
    const base = webBase();
    if (!base) return Alert.alert('Link indisponível', 'O endereço do sistema web ainda não foi configurado neste app.');
    const msg = quoteWhatsAppMessage({ companyName: active?.name ?? '', customerFirstName: q.customerName?.split(' ')[0] ?? null, number: q.number, totalCents: q.totalCents, url: quotePublicUrl(base, q.publicCode), validUntil: q.validUntil });
    void Linking.openURL(whatsappShareLink(msg, q.customerPhone));
  };

  return (
    <PageLista
      titulo="Orçamentos"
      voltar
      data={data}
      keyExtractor={(q) => q.id}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={isLoading ? <ListaSkeleton /> : isError ? <ErroTela texto="Não deu para carregar os orçamentos." onTentar={() => void refetch()} /> : <Vazio icone={FileText} titulo="Nenhum orçamento" texto="Crie orçamentos pelo navegador e acompanhe e envie por aqui." />}
      renderItem={({ item: q }) => {
        const s = quoteEffectiveStatus(q.status, q.validUntil, hoje);
        const tom: TomSelo = s === 'approved' || s === 'paid' ? 'sucesso' : s === 'declined' || s === 'expired' ? 'erro' : 'neutro';
        return (
          <Deslizavel aEsquerda={{ rotulo: 'WhatsApp', icone: MessageCircle, tom: 'sucesso', onAcao: () => enviar(q) }}>
            <Linha titulo={`#${q.number} · ${q.customerName ?? 'Sem cliente'}`} detalhe={`${formatBRL(q.totalCents)} · válido até ${formatDate(q.validUntil)}`} direita={<Selo texto={QUOTE_STATUS_LABEL[s]} tom={tom} />} onPress={() => enviar(q)} />
          </Deslizavel>
        );
      }}
    />
  );
}
