import { PLANS, PLAN_LABEL, evoWhatsAppLink, planPriceLabel, type BillingCycle, type PlanId } from '@evo/core';
import { usePlan, useRequestPlan } from '@evo/data';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Aviso, Botao, Pilula } from '@/ui/primitives';
import { Tela } from '@/ui/kit';

/** Planos: compara os quatro, mostra o atual e abre o pedido de mudança (o pagamento é combinado com o Evo). */
export default function Planos() {
  const atual = usePlan();
  const pedir = useRequestPlan();
  const [ciclo, setCiclo] = useState<BillingCycle>('monthly');
  const [msg, setMsg] = useState('');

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
    <Tela titulo="Planos">
      <ScrollView contentContainerClassName="gap-4 px-4 pb-10">
        <Text className="text-[15px] text-lav-suave">Seu plano agora: <Text className="font-semibold text-lav-clara">{PLAN_LABEL[atual]}</Text></Text>
        <View className="flex-row gap-2">
          <Pilula texto="Mensal" ativo={ciclo === 'monthly'} onPress={() => setCiclo('monthly')} />
          <Pilula texto="Anual" ativo={ciclo === 'yearly'} onPress={() => setCiclo('yearly')} />
        </View>
        {msg ? <Aviso tom={msg.startsWith('Pedido') ? 'sucesso' : 'erro'} texto={msg} /> : null}
        {PLANS.map((p) => (
          <View key={p.id} className={`gap-2 rounded-dd border p-4 ${p.id === atual ? 'border-coral' : 'border-border-strong'} bg-surface-1`}>
            <Text className="text-[20px] font-bold text-lav-clara">{p.name}</Text>
            <Text className="text-[14px] text-lav-suave">{p.audience}</Text>
            <Text className="text-[18px] font-semibold text-lav-clara">{planPriceLabel(p, ciclo)}</Text>
            {p.id === atual ? <Text className="text-[14px] font-semibold text-coral">Seu plano</Text> : p.id !== 'essencial' ? <Botao titulo={`Quero o ${p.name}`} variante="secundario" carregando={pedir.isPending} onPress={() => void quero(p.id as Exclude<PlanId, 'essencial'>)} /> : null}
          </View>
        ))}
        <Botao titulo="Falar com o Evo no WhatsApp" variante="secundario" onPress={() => void Linking.openURL(evoWhatsAppLink('Olá! Quero saber mais sobre os planos do Evo.'))} />
      </ScrollView>
    </Tela>
  );
}
