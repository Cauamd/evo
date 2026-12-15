import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { Texto } from './Texto';

const ITEM = 48;

/** Seletor em roda (rolagem vertical que encaixa). O item do meio é o escolhido. */
export function Roda({ itens, valor, onChange, rotulo }: { itens: { id: number; rotulo: string }[]; valor: number; onChange: (id: number) => void; rotulo: string }) {
  const ref = useRef<ScrollViewInstance>(null);
  const indice = Math.max(0, itens.findIndex((i) => i.id === valor));
  useEffect(() => {
    ref.current?.scrollTo({ y: indice * ITEM, animated: false });
    // Só na abertura: depois a própria rolagem manda no valor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View accessibilityRole="adjustable" accessibilityLabel={rotulo} accessibilityValue={{ text: itens[indice]?.rotulo ?? '' }} style={{ height: 240, flex: 1 }}>
      <View pointerEvents="none" className="absolute inset-x-0 rounded-dd bg-indigo/10" style={{ top: 96, height: ITEM }} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: 96 }}
        onMomentumScrollEnd={(e) => {
          const n = Math.min(itens.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ITEM)));
          const alvo = itens[n];
          if (alvo && alvo.id !== valor) onChange(alvo.id);
        }}>
        {itens.map((it, i) => (
          <Pressable
            key={it.id}
            accessibilityRole="button"
            onPress={() => {
              onChange(it.id);
              ref.current?.scrollTo({ y: i * ITEM, animated: true });
            }}
            style={{ height: ITEM }}
            className="items-center justify-center">
            <Texto v="h4" peso={i === indice ? 600 : 400} cor={i === indice ? 'ink' : 'inkSoft'}>
              {it.rotulo}
            </Texto>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
