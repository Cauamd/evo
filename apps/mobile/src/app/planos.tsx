import { EVO_CONTACT, PLANS, PLAN_LABEL, TRIAL_PLAN_LABEL, evoWhatsAppLink, freeMonths, planById, planPriceLabel, type BillingCycle, type PlanId } from '@evo/core';
import { useBusinessProfile, usePermissions, useRequestPlan, useSubscription } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AtSign, ChevronDown, ChevronRight, Mail, MessageCircle } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { rota } from '@/lib/ir';
import { DUVIDAS_PLANOS, INSTAGRAM_EVO, planoIndicado } from '@/lib/vitrine';
import { Page } from '@/ui/casca/Page';
import { Botao, Card, Chips, ErroTela, Icone, MiniBotao, Skeleton, Texto, TituloSecao, avisar } from '@/ui/evo';
import { Assinar } from '@/ui/planos/Assinar';
import { CartaoPlano } from '@/ui/planos/CartaoPlano';
import { Comparar } from '@/ui/planos/Comparar';
import { ESCOLHA_VAZIA, SoModulos, mensagemModulos, nomesDaEscolha } from '@/ui/planos/SoModulos';

const abrir = (url: string) => void Linking.openURL(url).catch(() => avisar('Não deu para abrir', { tom: 'erro' }));

/** Planos: cartões, comparação, só módulos e contratação pelo WhatsApp (o pedido fica registrado para a Evo confirmar). */
export default function Planos() {
  const assinatura = useSubscription();
  const { isOwner } = usePermissions();
  const { data: perfil } = useBusinessProfile();
  const pedir = useRequestPlan();
  const router = useRouter();
  const { assinar } = useLocalSearchParams<{ assinar?: string }>();
  const { width } = useWindowDimensions();
  const [aba, setAba] = useState<'planos' | 'modulos'>('planos');
  const [ciclo, setCiclo] = useState<BillingCycle>('monthly');
  // ?assinar=pro (vindo do aviso de liberar) abre direto a contratação
  const [escolhido, setEscolhido] = useState<PlanId | null>(null);
  const [veioDe, setVeioDe] = useState<string | undefined>(undefined);
  const [escolha, setEscolha] = useState(ESCOLHA_VAZIA);
  // o carrossel abre no plano indicado (ou no mais popular)
  const trilho = useRef<ComponentRef<typeof ScrollView>>(null);
  const posicionado = useRef(false);
  const largura = Math.min(360, Math.round((width - 32) * 0.88));

  const s = assinatura.data;
  const emTeste = !s || s.state === 'trial';
  const atual: PlanId | null = emTeste ? null : s.plan;
  if (s && assinar !== veioDe) {
    setVeioDe(assinar);
    if (isOwner && PLANS.some((p) => p.id === assinar) && assinar !== 'essencial' && assinar !== atual) setEscolhido(assinar as PlanId);
  }
  if (assinatura.isLoading)
    return (
      <Page titulo="Planos" voltar>
        <Skeleton className="h-96 rounded-card" />
      </Page>
    );
  if (assinatura.isError)
    return (
      <Page titulo="Planos" voltar>
        <ErroTela texto="Não deu para carregar a sua assinatura." onTentar={() => void assinatura.refetch()} />
      </Page>
    );

  const indicado = perfil?.done && perfil.pains.length ? planoIndicado(perfil) : null;
  const pedido = s?.requestedPlan ?? null;
  const principal: PlanId = indicado && indicado.plano !== atual ? indicado.plano : 'deluxe';
  const inicio = Math.max(0, PLANS.findIndex((p) => p.id === (indicado?.plano ?? 'completo')));
  const itens = nomesDaEscolha(escolha).length;

  const escolher = (id: PlanId) => {
    if (!isOwner) return avisar('Só o dono da empresa pode mudar o plano', { tom: 'erro' });
    if (id !== 'essencial') return setEscolhido(id);
    if (!emTeste) return abrir(evoWhatsAppLink('Olá! Quero voltar para o plano Essencial do Evo.'));
    avisar('Tudo certo, sem custo', { detalhe: 'Você usa tudo até o fim do teste e depois segue no Essencial, grátis para sempre.' });
  };
  const concluir = () => {
    const id = escolhido;
    setEscolhido(null);
    if (!id || id === 'essencial') return;
    pedir.mutate(
      { plan: id, cycle: ciclo },
      {
        onSuccess: () => avisar(`Pedido do ${PLAN_LABEL[id]} enviado`, { detalhe: 'Assim que a Evo confirmar o pagamento, seu plano muda sozinho.' }),
        onError: (e) => avisar('Não deu para registrar o pedido', { detalhe: textoErro(e), tom: 'erro' }),
      },
    );
  };

  return (
    <>
      <Page
        titulo="Planos"
        sub={`· ${atual ? PLAN_LABEL[atual] : TRIAL_PLAN_LABEL}`}
        voltar
        sticky={
          <Chips
            rotulo="O que ver"
            valor={aba}
            onChange={setAba}
            opcoes={[
              { id: 'planos', rotulo: 'Planos' },
              { id: 'modulos', rotulo: 'Só módulos' },
            ]}
          />
        }
        rodapeFixo={aba === 'modulos' ? <Botao titulo={itens ? `Pedir orçamento (${itens})` : 'Toque nos módulos para escolher'} icone={MessageCircle} tamanho="lg" cheio desabilitado={!itens} onPress={() => abrir(evoWhatsAppLink(mensagemModulos(escolha)))} /> : undefined}>
        <Texto v="corpo" cor="inkSoft" className="mb-4" style={{ fontSize: 15 }}>
          Você está no {atual ? PLAN_LABEL[atual] : TRIAL_PLAN_LABEL}
          {pedido ? ` · pedido do ${PLAN_LABEL[pedido]} aguardando confirmação` : '. Troque quando quiser, sem perder nada.'}
        </Texto>
        {aba === 'modulos' ? (
          <SoModulos valor={escolha} onChange={setEscolha} onQueroPro={() => escolher('pro')} />
        ) : (
          <>
            <Chips
              rotulo="Ciclo de pagamento"
              valor={ciclo}
              onChange={setCiclo}
              opcoes={[
                { id: 'monthly', rotulo: 'Mensal' },
                { id: 'yearly', rotulo: `Anual · ${freeMonths(planById('pro'))} meses grátis` },
              ]}
            />
            <View className="my-4">
              {indicado ? (
                <Texto v="corpo" cor="inkSoft" accessibilityLiveRegion="polite" style={{ fontSize: 15 }}>
                  Pelo que você me contou, eu iria de{' '}
                  <Texto v="corpo" peso={600} style={{ fontSize: 15 }}>
                    {PLAN_LABEL[indicado.plano]}
                  </Texto>{' '}
                  ({planPriceLabel(planById(indicado.plano), ciclo)}). {indicado.motivo}
                </Texto>
              ) : isOwner ? (
                <View className="items-start gap-2">
                  <Texto v="corpo" cor="inkSoft" style={{ fontSize: 15 }}>
                    Me conta do seu negócio em 5 perguntas e eu indico o plano.
                  </Texto>
                  <MiniBotao titulo="Responder agora" onPress={() => router.push(rota('/bem-vindo'))} />
                </View>
              ) : null}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={largura + 12}
              decelerationRate="fast"
              ref={trilho}
              onContentSizeChange={() => {
                if (posicionado.current) return;
                posicionado.current = true;
                trilho.current?.scrollTo({ x: inicio * (largura + 12), animated: false });
              }}
              className="-mx-4"
              contentContainerClassName="items-start gap-3 px-4"
              accessibilityLabel="Planos">
              {PLANS.map((p) => (
                <CartaoPlano key={p.id} plano={p} ciclo={ciclo} largura={largura} atual={atual === p.id} sugerido={indicado?.plano === p.id} aguardando={pedido === p.id} principal={p.id === principal && p.id !== atual} onEscolher={() => escolher(p.id)} />
              ))}
            </ScrollView>
            <View className="mt-6">
              <Comparar sugerido={indicado?.plano} />
            </View>
          </>
        )}
        <TituloSecao>Perguntas frequentes</TituloSecao>
        <Duvidas />
        <TituloSecao>Fale com a Evo</TituloSecao>
        <Card className="p-0">
          {(
            [
              { icone: MessageCircle, rotulo: 'WhatsApp', valor: EVO_CONTACT.whatsappLabel, url: evoWhatsAppLink('Olá! Quero saber mais sobre a Evo.') },
              { icone: Mail, rotulo: 'E-mail', valor: EVO_CONTACT.email, url: `mailto:${EVO_CONTACT.email}` },
              { icone: AtSign, rotulo: 'Instagram', valor: INSTAGRAM_EVO.rotulo, url: INSTAGRAM_EVO.url },
            ] as const
          ).map((c, i) => (
            <Pressable key={c.rotulo} accessibilityRole="link" accessibilityLabel={`${c.rotulo}: ${c.valor}`} onPress={() => abrir(c.url)} className={`min-h-14 flex-row items-center gap-3 px-4 py-2 active:opacity-70 ${i ? 'border-t border-line-light' : ''}`}>
              <View className="h-9 w-9 items-center justify-center rounded-[10px] bg-lav-clara">
                <Icone icone={c.icone} tamanho={18} cor="indigo" />
              </View>
              <View className="min-w-0 flex-1">
                <Texto v="legenda" cor="inkSoft">
                  {c.rotulo}
                </Texto>
                <Texto v="dado" numberOfLines={1} style={{ fontSize: 14 }}>
                  {c.valor}
                </Texto>
              </View>
              <Icone icone={ChevronRight} tamanho={18} cor="inkSoft" />
            </Pressable>
          ))}
        </Card>
      </Page>
      {escolhido ? <Assinar plano={planById(escolhido)} ciclo={ciclo} onFechar={() => setEscolhido(null)} onConcluir={concluir} /> : null}
    </>
  );
}

function Duvidas() {
  const [aberta, setAberta] = useState<number | null>(0);
  return (
    <Card className="p-0">
      {DUVIDAS_PLANOS.map((d, i) => {
        const on = aberta === i;
        return (
          <View key={d.p} className={i ? 'border-t border-line-light' : ''}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={d.p} onPress={() => setAberta(on ? null : i)} className="min-h-12 flex-row items-center gap-3 px-4 py-3 active:opacity-70">
              <Texto v="corpo" style={{ flex: 1 }}>
                {d.p}
              </Texto>
              <View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}>
                <Icone icone={ChevronDown} tamanho={18} cor="inkSoft" />
              </View>
            </Pressable>
            {on ? (
              <Texto v="legenda" cor="inkSoft" className="px-4 pb-4" style={{ fontSize: 15, lineHeight: 24 }}>
                {d.r}
              </Texto>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}
