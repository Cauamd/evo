import { X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useCamadaVoltar } from '@/lib/camadas-voltar';

import { Icone } from './Icone';
import { Portal } from './Portal';
import { colors, sombra } from './tema';
import { Texto } from './Texto';

export type SheetProps = {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  children: ReactNode;
  /** Barra fixa embaixo (ex.: botão Salvar). Sobe junto com o teclado. */
  rodape?: ReactNode;
  /** Altura total da tela (conteúdo longo). */
  cheia?: boolean;
  /** Fundo escuro (menus da casca). O padrão é claro. */
  escura?: boolean;
  /** Esconde o título na tela, mas leitor de tela continua lendo. */
  ocultarTitulo?: boolean;
};

/**
 * Folha inferior: alça, cantos de 28 px, arrastar para fechar, fundo escurecido e mola. O botão voltar do
 * Android fecha a folha. Desenhada na camada do `PortalProvider`, na mesma janela do app (o teclado funciona).
 */
export function Sheet(props: SheetProps) {
  const [montada, setMontada] = useState(false);
  if (props.aberta && !montada) setMontada(true);
  if (!montada) return null;
  return (
    <Portal>
      <Corpo {...props} aoSair={() => !props.aberta && setMontada(false)} />
    </Portal>
  );
}

function Corpo({ aberta, aoFechar, aoSair, titulo, descricao, children, rodape, cheia, escura, ocultarTitulo }: SheetProps & { aoSair: () => void }) {
  const { height: alturaTela } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduzir = useReducedMotion();
  const teclado = useReanimatedKeyboardAnimation();
  const y = useSharedValue(alturaTela);
  useCamadaVoltar(aberta, aoFechar);

  useEffect(() => {
    if (aberta) {
      y.set(reduzir ? withTiming(0, { duration: 0 }) : withSpring(0, { damping: 28, stiffness: 320, mass: 0.9 }));
      return;
    }
    const duracao = reduzir ? 0 : 200;
    y.set(
      withTiming(alturaTela, { duration: duracao }, (terminou) => {
        if (terminou) scheduleOnRN(aoSair);
      }),
    );
    // Rede de segurança: se a animação for interrompida (o callback chega com `terminou = false`), a folha
    // fechada ficaria montada na camada de cima. Reabrir cancela este tempo (a limpeza do efeito).
    const tempo = setTimeout(aoSair, duracao + 250);
    return () => clearTimeout(tempo);
    // `aoSair` muda a cada render, mas só importa o estado aberta/fechada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta, alturaTela, reduzir, y]);

  const estiloFolha = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() + teclado.height.get() }] }));
  const estiloFundo = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, alturaTela], [1, 0], 'clamp') }));

  const arrastar = Gesture.Pan()
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 600) scheduleOnRN(aoFechar);
      else y.set(withSpring(0, { damping: 28, stiffness: 320 }));
    });

  const corTexto = escura ? 'lavClara' : 'ink';
  return (
    // Fechando (ou presa), a folha não recebe toque: o fundo de tela cheia ficaria por cima da navegação inteira.
    <View pointerEvents={aberta ? 'box-none' : 'none'} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
      <Animated.View style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(10, 11, 30, 0.6)' }, estiloFundo]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={aoFechar} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            ...(cheia ? { top: insets.top + 12 } : { maxHeight: alturaTela - insets.top - 24 }),
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: escura ? 1 : 0,
            borderTopColor: colors.line,
            backgroundColor: escura ? colors.surface1 : colors.lavClaraSheet,
          },
          sombra('sheet'),
          estiloFolha,
        ]}>
        <GestureDetector gesture={arrastar}>
          <View className="px-5 pb-2 pt-2.5">
            <View className={`mx-auto mb-3 h-1.5 w-11 rounded-full ${escura ? 'bg-lav-suave/30' : 'bg-indigo/20'}`} />
            <View className="flex-row items-start gap-3">
              <View className="min-w-0 flex-1" accessibilityElementsHidden={false} style={ocultarTitulo ? { height: 0, overflow: 'hidden' } : undefined}>
                <Texto v="h3" cor={corTexto} accessibilityRole="header">
                  {titulo}
                </Texto>
                {descricao ? (
                  <Texto v="legenda" cor={escura ? 'lavSuave' : 'inkSoft'} className="mt-1">
                    {descricao}
                  </Texto>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                onPress={aoFechar}
                className={`-mr-2 -mt-1 h-12 w-12 items-center justify-center rounded-full ${escura ? 'active:bg-surface-2' : 'active:bg-lav-clara'}`}>
                <Icone icone={X} tamanho={20} cor={escura ? 'lavSuave' : 'inkSoft'} />
              </Pressable>
            </View>
          </View>
        </GestureDetector>
        <ScrollView
          bounces={false}
          keyboardShouldPersistTaps="handled"
          style={{ flexShrink: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: rodape ? 16 : insets.bottom + 20 }}>
          {children}
        </ScrollView>
        {rodape ? (
          <View
            style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: escura ? colors.line : colors.lineLight }}
            className={escura ? '' : 'bg-white'}>
            {rodape}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}
