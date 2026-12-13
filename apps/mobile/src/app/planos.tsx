import { PLANS, PLAN_LABEL, TRIAL_PLAN_LABEL, evoWhatsAppLink, planPriceLabel, type BillingCycle, type PlanId } from '@evo/core';
import { usePlan, useRequestPlan, useSubscription } from '@evo/data';
import * as Linking from 'expo-linking';
import { MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Card, Chips, Selo, Texto } from '@/ui/evo';

/** Planos: carrossel dos quatro, com o atual marcado. O pedido de mudança vai para o Evo, que combina o pagamento. */
export default function Planos() {
  const atual = usePlan();
  const emTeste = useSubscription().data?.state === 'trial';
  const pedir = useRequestPlan();
  const { width } = useWindowDimensions();
  const [ciclo, setCiclo] = useState<BillingCycle>('monthly');
  const [msg, setMsg] = useState('');
  const [indice, setIndice] = useState(Math.max(0, PLANS.findIndex((p) => p.id === atual)));
  const larg = Math.round((width - 32) * 0.86);

  const quero = async (plano: Exclude<PlanId, 'essencial'>) => {
    setMsg('');
    try {
      await pedir.mutateAsync({ plan: plano, cycle: ciclo });
      setMsg('Pedido enviado. O Evo entra em contato para combinar o pagamento.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Não deu para enviar o pedido agora.');
    }
  };

  return (
    <Page
      titulo="Planos"
      sub={`· ${emTeste ? TRIAL_PLAN_LABEL : PLAN_LABEL[atual]}`}
      voltar
      hero={
        <Chips
          rotulo="Cobrança"
          valor={ciclo}
          onChange={setCiclo}
          opcoes={[
            { id: 'monthly', rotulo: 'Mensal' },
            { id: 'yearly', rotulo: 'Anual' },
          ]}
        />
      }>
      <View className="gap-4">
        {msg ? <Aviso tom={msg.startsWith('Pedido') ? 'sucesso' : 'erro'} texto={msg} /> : null}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={larg + 12}
          decelerationRate="fast"
          className="-mx-4"
          contentContainerClassName="gap-3 px-4"
          onMomentumScrollEnd={(e) => setIndice(Math.round(e.nativeEvent.contentOffset.x / (larg + 12)))}
          accessibilityLabel="Planos">
          {PLANS.map((p) => (
            <Card key={p.id} className={`gap-2 ${p.id === atual ? 'border-indigo' : ''}`} style={{ width: larg }}>
              <View className="flex-row items-center justify-between gap-2">
                <Texto v="h3">{p.name}</Texto>
                {p.id === atual ? <Selo texto="Seu plano" tom="indigo" /> : null}
              </View>
              <Texto v="legenda" cor="inkSoft">
                {p.audience}
              </Texto>
              <Texto v="num" style={{ fontSize: 26, lineHeight: 30 }}>
                {planPriceLabel(p, ciclo)}
              </Texto>
              {p.id !== atual && p.id !== 'essencial' ? <Botao titulo={`Quero o ${p.name}`} cheio carregando={pedir.isPending} onPress={() => void quero(p.id as Exclude<PlanId, 'essencial'>)} /> : null}
            </Card>
          ))}
        </ScrollView>
        <View accessibilityElementsHidden className="flex-row justify-center gap-1.5">
          {PLANS.map((p, i) => (
            <View key={p.id} className={`h-2 rounded-full ${i === indice ? 'w-5 bg-indigo' : 'w-2 bg-indigo/25'}`} />
          ))}
        </View>
        <Botao titulo="Falar com o Evo no WhatsApp" icone={MessageCircle} variante="secundario" cheio onPress={() => void Linking.openURL(evoWhatsAppLink('Olá! Quero saber mais sobre os planos do Evo.'))} />
      </View>
    </Page>
  );
}
