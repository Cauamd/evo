import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { toque } from '@/lib/haptica';

import { Icone } from './Icone';
import { Texto } from './Texto';

export type AcaoDeslizar = { rotulo: string; icone: LucideIcon; onAcao: () => void; tom: 'sucesso' | 'erro' };

const LIMITE = 88;

/**
 * Linha que se desliza: para a direita mostra `aEsquerda`, para a esquerda mostra `aDireita`. Passou do limite e
 * soltou, executa a ação e a linha volta. Cada ação também precisa existir como botão visível na tela de detalhe
 * (gesto não é o único caminho: leitor de tela e quem não descobre o gesto).
 */
export function Deslizavel({ aEsquerda, aDireita, children }: { aEsquerda?: AcaoDeslizar; aDireita?: AcaoDeslizar; children: ReactNode }) {
  const x = useSharedValue(0);
  const reduzido = useReducedMotion();
  const volta = () => {
    'worklet';
    x.set(reduzido ? 0 : withSpring(0, { damping: 20, stiffness: 220 }));
  };
  const dispara = (a: AcaoDeslizar | undefined) => {
    toque();
    a?.onAcao();
  };
  const arrastar = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      const alvo = e.translationX;
      if ((alvo > 0 && !aEsquerda) || (alvo < 0 && !aDireita)) return x.set(0);
      x.set(Math.max(-LIMITE * 1.6, Math.min(LIMITE * 1.6, alvo)));
    })
    .onEnd(() => {
      const v = x.get();
      if (v > LIMITE) scheduleOnRN(dispara, aEsquerda);
      else if (v < -LIMITE) scheduleOnRN(dispara, aDireita);
      volta();
    });
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const fundoEsq = useAnimatedStyle(() => ({ opacity: x.get() > 8 ? 1 : 0 }));
  const fundoDir = useAnimatedStyle(() => ({ opacity: x.get() < -8 ? 1 : 0 }));
  return (
    <View>
      {aEsquerda ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fundoEsq]}>
          <View className={`flex-1 flex-row items-center gap-2 rounded-card px-5 ${aEsquerda.tom === 'sucesso' ? 'bg-sucesso/25' : 'bg-erro/20'}`}>
            <Icone icone={aEsquerda.icone} cor={aEsquerda.tom === 'sucesso' ? 'sucessoInk' : 'erroInk'} />
            <Texto v="corpo" peso={600} cor={aEsquerda.tom === 'sucesso' ? 'sucessoInk' : 'erroInk'}>
              {aEsquerda.rotulo}
            </Texto>
          </View>
        </Animated.View>
      ) : null}
      {aDireita ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fundoDir]}>
          <View className={`flex-1 flex-row items-center justify-end gap-2 rounded-card px-5 ${aDireita.tom === 'sucesso' ? 'bg-sucesso/25' : 'bg-erro/20'}`}>
            <Texto v="corpo" peso={600} cor={aDireita.tom === 'sucesso' ? 'sucessoInk' : 'erroInk'}>
              {aDireita.rotulo}
            </Texto>
            <Icone icone={aDireita.icone} cor={aDireita.tom === 'sucesso' ? 'sucessoInk' : 'erroInk'} />
          </View>
        </Animated.View>
      ) : null}
      <GestureDetector gesture={arrastar}>
        <Animated.View style={estilo}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}
