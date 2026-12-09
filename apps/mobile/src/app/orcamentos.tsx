import { QUOTE_STATUS_LABEL, formatBRL, formatDate, isoDay, quoteEffectiveStatus, quotePublicUrl, quoteWhatsAppMessage, whatsappShareLink } from '@evo/core';
import { useCompany, useModules, useQuotes } from '@evo/data';
import * as Linking from 'expo-linking';
import { Alert, FlatList, Text } from 'react-native';

import { webBase } from '@/lib/web-url';
import { ErroCarregar, Item, Selo, Tela, Vazio } from '@/ui/kit';

/** Orçamentos: lista e envio do link pelo WhatsApp. A criação fica no navegador por enquanto. */
export default function Orcamentos() {
  const { modules } = useModules();
  const { active } = useCompany();
  const { data = [], isLoading, isError, refetch } = useQuotes();
  const hoje = isoDay();
  if (!modules.includes('quotes')) return <Tela titulo="Orçamentos"><Vazio titulo="Orçamentos desligados" texto="O dono liga o módulo Orçamentos em Módulos." /></Tela>;

  const enviar = (q: (typeof data)[number]) => {
    const base = webBase();
    if (!base) return Alert.alert('Link indisponível', 'O endereço do sistema web ainda não foi configurado neste app.');
    const msg = quoteWhatsAppMessage({ companyName: active?.name ?? '', customerFirstName: q.customerName?.split(' ')[0] ?? null, number: q.number, totalCents: q.totalCents, url: quotePublicUrl(base, q.publicCode), validUntil: q.validUntil });
    void Linking.openURL(whatsappShareLink(msg, q.customerPhone));
  };

  return (
    <Tela titulo="Orçamentos">
      <FlatList
        data={data}
        keyExtractor={(q) => q.id}
        ListEmptyComponent={isLoading ? <Text className="py-10 text-center text-lav-suave">Carregando…</Text> : isError ? <ErroCarregar texto="Não deu para carregar os orçamentos." onTentar={() => void refetch()} /> : <Vazio titulo="Nenhum orçamento" texto="Crie orçamentos pelo navegador e acompanhe aqui." />}
        renderItem={({ item: q }) => {
          const s = quoteEffectiveStatus(q.status, q.validUntil, hoje);
          return (
            <Item
              titulo={`#${q.number} · ${q.customerName ?? 'Sem cliente'}`}
              detalhe={`${formatBRL(q.totalCents)} · válido até ${formatDate(q.validUntil)}`}
              direita={<Selo texto={QUOTE_STATUS_LABEL[s]} tom={s === 'approved' || s === 'paid' ? 'sucesso' : s === 'declined' || s === 'expired' ? 'erro' : 'neutro'} />}
              onPress={() => enviar(q)}
            />
          );
        }}
      />
    </Tela>
  );
}
