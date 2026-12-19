import { useAuth, useNotifications } from '@evo/data';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, Search } from 'lucide-react-native';
import { Children, useImperativeHandle, type ReactNode, type Ref } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alvoDoTour } from '@/lib/guia';
import { rota } from '@/lib/ir';
import { voltar as voltarTela } from '@/lib/voltar';
import { Icone, Texto, colors } from '@/ui/evo';

import { useCasca } from './CascaContext';
import { iniciais, nomeDoUsuario } from './ContaSheet';

export type PageProps = {
  titulo: string;
  /** Segunda parte do título, em tom mais suave. */
  sub?: string;
  /** Mostra a seta de voltar (telas internas). */
  voltar?: boolean;
  /** Ações extras no topo, antes do sino. */
  acoes?: ReactNode;
  /** Fixo no alto da folha lavanda (busca, abas, filtros). */
  sticky?: ReactNode;
  /** Área escura entre o título e a folha (chips de período, indicadores). */
  hero?: ReactNode;
  /** Barra fixa por cima do conteúdo, no pé da tela (total e botão coral). */
  rodapeFixo?: ReactNode;
  /** Barra no pé da tela, no fluxo (sobe com o teclado). Use para total e botão principal de formulários. */
  rodape?: ReactNode;
  /** A tela está dentro da barra de abas (a barra já cuida da área segura de baixo). */
  emAbas?: boolean;
  /** Esconde sino e avatar (telas de formulário). */
  semIcones?: boolean;
  /** Para rolar a tela por código (tour). */
  rolagem?: Ref<RolagemDaPage>;
  children: ReactNode;
};

export interface RolagemDaPage {
  ate: (y: number) => void;
  /** Rola a partir de onde está. */
  mover: (dy: number) => void;
}

/**
 * Casca de tela do novo visual: topo escuro com título grande que encolhe ao rolar e, embaixo, a folha
 * lavanda de 28 px onde fica o conteúdo. A folha rola por cima do título e `sticky` gruda no alto dela.
 */
export function Page({ titulo, sub, voltar, acoes, sticky, hero, rodapeFixo, rodape, emAbas, semIcones, rolagem, children }: PageProps) {
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  const lista = useAnimatedRef<Animated.ScrollView>();
  useImperativeHandle(rolagem, () => ({
    ate: (para) => lista.current?.scrollTo({ y: para, animated: true }),
    mover: (dy) => lista.current?.scrollTo({ y: Math.max(0, y.get() + dy), animated: true }),
  }));
  const aoRolar = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const estiloPequeno = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [36, 72], [0, 1], 'clamp') }));
  const estiloGrande = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [0, 64], [1, 0.4], 'clamp'),
    transform: [{ scale: interpolate(y.get(), [0, 64], [1, 0.94], 'clamp') }],
    transformOrigin: 'left center',
  }));

  const baixo = emAbas ? 0 : insets.bottom;
  const blocos: ReactNode[] = [
    <View key="titulo" className="px-4 pb-4 pt-1">
      <Animated.View style={estiloGrande}>
        <Texto v="h1" cor="lavClara" accessibilityRole="header">
          {titulo}
          {sub ? <Texto v="h1" cor="lavSuave" style={{ opacity: 0.6 }}>{` ${sub}`}</Texto> : null}
        </Texto>
      </Animated.View>
    </View>,
  ];
  if (hero) {
    blocos.push(
      <View key="hero" className="px-4 pb-5">
        {hero}
      </View>,
    );
  }
  const indiceSticky = sticky ? blocos.length : undefined;
  if (sticky) {
    blocos.push(
      <View key="sticky" className="rounded-t-panel bg-lav-clara px-4 pb-3 pt-4">
        {sticky}
      </View>,
    );
  }
  blocos.push(
    <View
      key="folha"
      style={{ flexGrow: 1, paddingBottom: baixo + (rodapeFixo ? 140 : 32) }}
      className={`bg-lav-clara px-4 ${sticky ? 'pt-1' : 'rounded-t-panel pt-5'}`}>
      {children}
    </View>,
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.base }}>
      <Topo titulo={titulo} voltar={voltar} acoes={acoes} semIcones={semIcones} estiloPequeno={estiloPequeno} />
      <Animated.ScrollView
        ref={lista}
        onScroll={aoRolar}
        scrollEventThrottle={16}
        stickyHeaderIndices={indiceSticky === undefined ? undefined : [indiceSticky]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}>
        {Children.toArray(blocos)}
      </Animated.ScrollView>
      {rodapeFixo ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: baixo + 12 }} className="px-3">
          {rodapeFixo}
        </View>
      ) : null}
      {rodape ? (
        <View style={{ paddingBottom: baixo }} className="border-t border-line-light bg-white px-4 pt-3">
          {rodape}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** Barra do topo: voltar, título pequeno (aparece ao rolar), ações, sino e avatar. */
export function Topo({ titulo, voltar, acoes, semIcones, estiloPequeno }: { titulo: string; voltar?: boolean | undefined; acoes?: ReactNode; semIcones?: boolean | undefined; estiloPequeno: ReturnType<typeof useAnimatedStyle> }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={{ paddingTop: insets.top }} className="bg-base">
      <View className="h-14 flex-row items-center gap-1 px-2">
        {voltar ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            onPress={() => voltarTela(router, '/')}
            className="h-12 w-12 items-center justify-center rounded-full active:bg-surface-1">
            <Icone icone={ArrowLeft} cor="lavClara" />
          </Pressable>
        ) : (
          <View className="w-3" />
        )}
        <View className="min-w-0 flex-1" importantForAccessibility="no-hide-descendants">
          <Animated.View style={estiloPequeno}>
            <Texto v="h4" cor="lavClara" peso={500} numberOfLines={1}>
              {titulo}
            </Texto>
          </Animated.View>
        </View>
        {acoes}
        {semIcones ? null : <IconesDoTopo />}
      </View>
    </View>
  );
}

/** Sino com contador de avisos novos e avatar que abre a folha da conta.  */
function IconesDoTopo() {
  const router = useRouter();
  const { abrir } = useCasca();
  const { user } = useAuth();
  const avisos = useNotifications();
  const novos = (avisos.data ?? []).filter((n) => !n.read).length;
  return (
    <View className="flex-row items-center">
      <Pressable ref={alvoDoTour('busca')} accessibilityRole="button" accessibilityLabel="Buscar" onPress={() => router.push(rota('/busca'))} className="h-12 w-12 items-center justify-center rounded-full active:bg-surface-1">
        <Icone icone={Search} tamanho={22} cor="lavClara" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={novos ? `Avisos: ${novos} ${novos === 1 ? 'novo' : 'novos'}` : 'Avisos'}
        onPress={() => router.push(rota('/avisos'))}
        className="h-12 w-12 items-center justify-center rounded-full active:bg-surface-1">
        <Icone icone={Bell} tamanho={22} cor="lavClara" />
        {novos > 0 ? (
          <View className="absolute right-1.5 top-1.5 h-5 min-w-5 items-center justify-center rounded-full bg-erro px-1">
            <Texto v="dado" cor="ink" peso={500} style={{ fontSize: 11, lineHeight: 14 }}>
              {novos > 9 ? '9+' : novos}
            </Texto>
          </View>
        ) : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Sua conta e empresas" onPress={() => abrir('conta')} className="h-12 w-12 items-center justify-center">
        <View className="h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2">
          <Texto v="corpo" cor="lavClara" peso={500} style={{ fontSize: 13, lineHeight: 16 }}>
            {iniciais(nomeDoUsuario(user))}
          </Texto>
        </View>
      </Pressable>
    </View>
  );
}
