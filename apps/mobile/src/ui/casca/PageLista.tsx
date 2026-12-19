import type { ReactElement, ReactNode } from 'react';
import { useState } from 'react';
import { RefreshControl, View, type ListRenderItem } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, Texto } from '@/ui/evo';

import { Topo } from './Page';

export type PageListaProps<T> = {
  titulo: string;
  sub?: string;
  voltar?: boolean;
  acoes?: ReactNode;
  /** Área escura entre o título e a folha (chips, indicadores). */
  hero?: ReactNode;
  /** Gruda no alto da folha ao rolar (busca, filtros). */
  sticky?: ReactNode;
  /** Bloco no começo da folha, que rola junto (avisos, resumo). */
  cabecalho?: ReactNode;
  /** Bloco no fim da folha, depois da lista. */
  pe?: ReactElement;
  rodapeFixo?: ReactNode;
  /** Barra no pé da tela, no fluxo (sobe com o teclado). */
  rodape?: ReactNode;
  emAbas?: boolean;
  semIcones?: boolean;
  data: readonly T[];
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T, index: number) => string;
  /** Mostrado no lugar da lista quando não há itens (carregando, vazio ou erro). */
  vazio?: ReactElement;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Espaço entre os cartões. */
  espaco?: number;
};

/**
 * `Page` para listas longas: usa FlatList (só desenha o que está na tela). O título grande encolhe ao rolar
 * e `sticky` gruda no alto da folha acompanhando a rolagem, sem `stickyHeaderIndices`.
 */
export function PageLista<T>({ titulo, sub, voltar, acoes, hero, sticky, cabecalho, pe, rodapeFixo, rodape, emAbas, semIcones, data, renderItem, keyExtractor, vazio, onRefresh, refreshing, espaco = 10 }: PageListaProps<T>) {
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  const [alturaTopo, setAlturaTopo] = useState(0);
  const [alturaSticky, setAlturaSticky] = useState(0);
  const aoRolar = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const estiloPequeno = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [36, 72], [0, 1], 'clamp') }));
  const estiloGrande = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [0, 64], [1, 0.4], 'clamp'),
    transform: [{ scale: interpolate(y.get(), [0, 64], [1, 0.94], 'clamp') }],
    transformOrigin: 'left center',
  }));
  // A barra de busca anda com a lista até encostar no topo e aí fica.
  const estiloSticky = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, alturaTopo - y.get()) }] }));
  const baixo = emAbas ? 0 : insets.bottom;

  const cabecalhoLista = (
    <View>
      <View className="bg-base" onLayout={(e) => setAlturaTopo(e.nativeEvent.layout.height)}>
        <View className="px-4 pb-4 pt-1">
          <Animated.View style={estiloGrande}>
            <Texto v="h1" cor="lavClara" accessibilityRole="header">
              {titulo}
              {sub ? (
                <Texto v="h1" cor="lavSuave" style={{ opacity: 0.6 }}>{` ${sub}`}</Texto>
              ) : null}
            </Texto>
          </Animated.View>
        </View>
        {hero ? <View className="px-4 pb-5">{hero}</View> : null}
      </View>
      <View className="bg-base">
        <View style={{ height: sticky ? alturaSticky : 20 }} className="rounded-t-panel bg-lav-clara" />
      </View>
      {cabecalho ? <View className="gap-3 bg-lav-clara px-4 pb-3">{cabecalho}</View> : null}
    </View>
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.base }}>
      <Topo titulo={titulo} voltar={voltar} acoes={acoes} semIcones={semIcones} estiloPequeno={estiloPequeno} />
      <View className="flex-1">
        <Animated.FlatList
          data={data}
          renderItem={(info) => (
            <View style={{ paddingBottom: espaco }} className="bg-lav-clara px-4">
              {renderItem(info)}
            </View>
          )}
          keyExtractor={keyExtractor}
          onScroll={aoRolar}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={cabecalhoLista}
          ListFooterComponent={pe ? <View className="bg-lav-clara px-4">{pe}</View> : undefined}
          ListEmptyComponent={<View className="bg-lav-clara px-4 pt-2">{vazio}</View>}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.lavDeco} /> : undefined}
          style={{ backgroundColor: colors.lavClara }}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: baixo + (rodapeFixo ? 140 : 32) }}
        />
        {sticky ? (
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0 }, estiloSticky]} onLayout={(e) => setAlturaSticky(e.nativeEvent.layout.height)}>
            <View className="rounded-t-panel bg-lav-clara px-4 pb-3 pt-4">{sticky}</View>
          </Animated.View>
        ) : null}
        {rodapeFixo ? (
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: baixo + 12 }} className="px-3">
            {rodapeFixo}
          </View>
        ) : null}
      </View>
      {rodape ? (
        <View style={{ paddingBottom: baixo }} className="border-t border-line-light bg-white px-4 pt-3">
          {rodape}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
