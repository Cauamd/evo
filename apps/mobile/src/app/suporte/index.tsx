import { EVO_CONTACT, TICKET_STATUS_LABEL, businessMinutesLeft, evoWhatsAppLink, formatDateTime, supportDueText, supportResponseHours, type SupportTicket } from '@evo/core';
import { useCompany, useFeature, usePlan, useResolveTicket, useSupportTickets } from '@evo/data';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ChevronDown, Crown, LifeBuoy, Mail, MessageCircle, Paperclip, Timer } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { buscarArtigos } from '@/lib/ajuda';
import { textoErro } from '@/lib/erro';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Botao, Busca, Card, ErroTela, Icone, ListaSkeleton, MiniBotao, Nota, Selo, Texto, TituloSecao, avisar, type TomSelo } from '@/ui/evo';

const TOM: Record<SupportTicket['status'], TomSelo> = { open: 'aviso', answered: 'indigo', resolved: 'sucesso' };
const abrir = (url: string) => void Linking.openURL(url).catch(() => avisar('Não deu para abrir', { tom: 'erro' }));

/** Suporte (F4 T12): canal do plano, chamados com prazo e central de ajuda. */
export default function Suporte() {
  const router = useRouter();
  const plano = usePlan();
  const { active } = useCompany();
  const prioritario = useFeature('suporte-prioritario');
  const whats = useFeature('suporte-whatsapp');
  const email = useFeature('suporte-email');
  const horas = supportResponseHours(plano);
  const chamados = useSupportTickets();
  const mensagem = evoWhatsAppLink(`Oi, Evo! Sou da ${active?.name ?? 'minha empresa'}${prioritario ? ' (Deluxe, suporte prioritário)' : ''}. Preciso de ajuda com: `);
  const lista = chamados.data ?? [];

  return (
    <Page titulo="Suporte" voltar rodapeFixo={<Botao titulo="Abrir chamado" icone={LifeBuoy} tamanho="lg" cheio variante={prioritario ? 'secundario' : 'primario'} onPress={() => router.push(rota('/suporte/novo'))} />}>
      {prioritario ? (
        <LinearGradient colors={['#0a0b1e', '#12143a']} style={{ borderRadius: 20, padding: 20, alignItems: 'flex-start' }}>
          <View className="flex-row items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1">
            <Icone icone={Crown} tamanho={14} cor="lavClara" />
            <Texto v="legenda" peso={600} cor="lavClara" style={{ fontSize: 12, lineHeight: 16 }}>
              Suporte prioritário
            </Texto>
          </View>
          <Texto v="h4" cor="lavClara" className="mt-3">
            WhatsApp prioritário
          </Texto>
          <Texto v="legenda" cor="lavSuave">
            Fila na frente, resposta em até {horas ?? 2}h úteis. {EVO_CONTACT.whatsappLabel}
          </Texto>
          <View className="mt-4 w-full">
            <Botao titulo="Chamar agora" icone={MessageCircle} tamanho="lg" cheio onPress={() => abrir(mensagem)} />
          </View>
        </LinearGradient>
      ) : (
        <Card className="items-start gap-3">
          <Texto v="corpo" style={{ fontSize: 15 }}>
            {whats ? `Seu plano tem suporte no WhatsApp (até ${horas}h úteis).` : email ? `Seu plano tem suporte por e-mail (até ${horas}h úteis).` : 'Seu plano tem a central de ajuda e chamados por ordem de chegada.'}
          </Texto>
          {whats ? <MiniBotao titulo="Chamar no WhatsApp" icone={MessageCircle} onPress={() => abrir(mensagem)} /> : email ? <MiniBotao titulo={EVO_CONTACT.email} icone={Mail} onPress={() => abrir(`mailto:${EVO_CONTACT.email}`)} /> : <Texto v="legenda" cor="inkSoft">No Deluxe, você tem WhatsApp prioritário com resposta em até 2h úteis.</Texto>}
          <Botao titulo="Quero resposta em 2h" variante="fantasma" onPress={() => router.push(rota('/planos'))} />
        </Card>
      )}

      <TituloSecao>Meus chamados</TituloSecao>
      {chamados.isLoading ? (
        <ListaSkeleton />
      ) : chamados.isError ? (
        <ErroTela texto="Não deu para carregar os chamados." onTentar={() => void chamados.refetch()} />
      ) : lista.length === 0 ? (
        <Nota texto="Nenhum chamado. Quando precisar, abra um: respondemos aqui e no sino." />
      ) : (
        <View className="gap-2">
          {lista.map((t) => (
            <Chamado key={t.id} t={t} />
          ))}
        </View>
      )}
      <CentralDeAjuda />
    </Page>
  );
}

function Chamado({ t }: { t: SupportTicket }) {
  const router = useRouter();
  const resolver = useResolveTicket();
  return (
    <Card className="p-0">
      <Pressable accessibilityRole="button" accessibilityLabel={`Chamado nº ${t.number}: ${t.subject}. ${TICKET_STATUS_LABEL[t.status]}`} onPress={() => router.push(rota(`/suporte/${t.id}`))} className="gap-1 p-4 active:opacity-70">
        <View className="flex-row items-center gap-2">
          <Texto v="dado" cor="inkSoft" style={{ fontSize: 13 }}>
            #{t.number}
          </Texto>
          <Texto v="corpo" numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>
            {t.subject}
          </Texto>
          <Selo texto={TICKET_STATUS_LABEL[t.status]} tom={TOM[t.status]} />
        </View>
        <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <Texto v="legenda" cor="inkSoft">
            {formatDateTime(t.createdAt)}
          </Texto>
          {t.attachmentPath ? (
            <View className="flex-row items-center gap-1">
              <Icone icone={Paperclip} tamanho={13} cor="inkSoft" />
              <Texto v="legenda" cor="inkSoft">
                com anexo
              </Texto>
            </View>
          ) : null}
          <Prazo t={t} />
        </View>
      </Pressable>
      {t.status === 'resolved' ? null : (
        <View className="px-3 pb-3">
          <MiniBotao titulo="Já resolveu" rotulo={`Marcar o chamado ${t.number} como resolvido`} carregando={resolver.isPending} onPress={() => resolver.mutate(t.id, { onError: (e) => avisar('Não deu para encerrar', { detalhe: textoErro(e), tom: 'erro' }) })} />
        </View>
      )}
    </Card>
  );
}

/** Contagem do prazo de resposta, refeita a cada 30 s. */
function Prazo({ t }: { t: SupportTicket }) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const i = setInterval(() => setAgora(new Date()), 30_000);
    return () => clearInterval(i);
  }, []);
  if (t.status !== 'open' || !t.dueAt) return null;
  const limite = new Date(t.dueAt);
  const min = businessMinutesLeft(agora, limite);
  const cor = min <= 0 ? 'erroInk' : min < 30 ? 'avisoInk' : 'inkSoft';
  return (
    <View className="flex-row items-center gap-1">
      <Icone icone={Timer} tamanho={14} cor={cor} />
      <Texto v="legenda" cor={cor}>
        {min <= 0 ? 'Prazo passou, já estamos vendo' : `Resposta: ${supportDueText(agora, limite)}`}
      </Texto>
    </View>
  );
}

function CentralDeAjuda() {
  const [q, setQ] = useState('');
  const [aberto, setAberto] = useState<string | null>(null);
  const artigos = buscarArtigos(q);
  return (
    <View>
      <TituloSecao>Central de ajuda</TituloSecao>
      <Busca valor={q} onChange={setQ} dica="Ex.: senha, boleto, logo" />
      {artigos.length === 0 ? (
        <Texto v="legenda" cor="inkSoft" className="mt-3">
          Nada encontrado. Abra um chamado que a gente responde.
        </Texto>
      ) : (
        <Card className="mt-3 p-0">
          {artigos.map((a, i) => {
            const on = aberto === a.id;
            return (
              <View key={a.id} className={i ? 'border-t border-line-light' : ''}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={a.titulo} onPress={() => setAberto(on ? null : a.id)} className="min-h-12 flex-row items-center gap-2 px-4 py-2 active:opacity-70">
                  <Texto v="corpo" peso={on ? 500 : 400} style={{ flex: 1, fontSize: 15 }}>
                    {a.titulo}
                  </Texto>
                  <View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}>
                    <Icone icone={ChevronDown} tamanho={18} cor="inkSoft" />
                  </View>
                </Pressable>
                {on ? (
                  <Texto v="legenda" cor="inkSoft" className="px-4 pb-4" style={{ fontSize: 14, lineHeight: 22 }}>
                    {a.texto}
                  </Texto>
                ) : null}
              </View>
            );
          })}
        </Card>
      )}
    </View>
  );
}
