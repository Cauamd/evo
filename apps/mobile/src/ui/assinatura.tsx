import { subscriptionBanner } from '@evo/core';
import { useSubscription } from '@evo/data';
import { Text, View } from 'react-native';

/** Faixa de teste grátis e de vencimento (some quando a assinatura está em dia e longe do vencimento). */
export function FaixaAssinatura() {
  const { data } = useSubscription();
  const faixa = data ? subscriptionBanner(data) : null;
  if (!faixa) return null;
  const cor = faixa.tone === 'erro' ? 'border-erro/40 bg-erro/10' : faixa.tone === 'aviso' ? 'border-aviso/40 bg-aviso/10' : 'border-border-strong bg-surface-1';
  return (
    <View accessibilityRole={faixa.tone === 'erro' ? 'alert' : 'text'} className={`gap-1 rounded-ctl border px-3.5 py-3 ${cor}`}>
      <Text className="text-[15px] font-semibold text-lav-clara">{faixa.title}</Text>
      <Text className="text-[14px] leading-5 text-lav-suave">{faixa.text}</Text>
    </View>
  );
}
