import { subscriptionBanner } from '@evo/core';
import { useSubscription } from '@evo/data';
import { View } from 'react-native';

import { Texto } from '@/ui/evo';

/** Faixa de teste grátis e de vencimento da assinatura, na folha lavanda. Some quando está tudo em dia. */
export function FaixaPlano() {
  const { data } = useSubscription();
  const faixa = data ? subscriptionBanner(data) : null;
  if (!faixa) return null;
  const caixa = faixa.tone === 'erro' ? 'border-erro-ink/40 bg-erro/10' : faixa.tone === 'aviso' ? 'border-aviso-ink/40 bg-aviso/20' : 'border-line-light-hover bg-white';
  return (
    <View accessibilityRole={faixa.tone === 'erro' ? 'alert' : 'text'} className={`gap-1 rounded-dd border px-4 py-3 ${caixa}`}>
      <Texto v="corpo" peso={600} style={{ fontSize: 15 }}>
        {faixa.title}
      </Texto>
      <Texto v="legenda" cor="inkSoft">
        {faixa.text}
      </Texto>
    </View>
  );
}
