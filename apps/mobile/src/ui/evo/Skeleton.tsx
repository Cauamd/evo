import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/** Bloco que pulsa enquanto a tela carrega. Respeita "reduzir movimento" do sistema (fica parado). */
export function Skeleton({ className = '' }: { className?: string }) {
  const brilho = useSharedValue(0.5);
  useEffect(() => {
    brilho.value = withRepeat(withTiming(1, { duration: 700 }), -1, true, undefined, ReduceMotion.System);
  }, [brilho]);
  const estilo = useAnimatedStyle(() => ({ opacity: brilho.value }));
  return <Animated.View importantForAccessibility="no-hide-descendants" style={estilo} className={`rounded-dd bg-indigo/10 ${className}`} />;
}

/** Lista de cards em carregamento. */
export function ListaSkeleton({ linhas = 5 }: { linhas?: number }) {
  return (
    <View accessibilityLabel="Carregando" accessibilityState={{ busy: true }} className="gap-3">
      {Array.from({ length: linhas }, (_, i) => (
        <Skeleton key={i} className="h-[84px] rounded-card" />
      ))}
    </View>
  );
}
