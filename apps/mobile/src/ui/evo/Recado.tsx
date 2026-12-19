import { CircleAlert, CircleCheck, Info, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icone } from './Icone';
import { colors, sombra } from './tema';
import { Texto } from './Texto';

type Tom = 'sucesso' | 'erro' | 'info';
type Mensagem = { id: number; texto: string; detalhe?: string; tom: Tom };

let mostrar: ((m: Mensagem) => void) | null = null;
let serie = 0;

/** Recado curto no alto da tela, que some sozinho. Vale para o resultado de uma ação ("Unidade salva"). */
export function avisar(texto: string, opcoes: { detalhe?: string; tom?: Tom } = {}) {
  serie += 1;
  mostrar?.({ id: serie, texto, tom: opcoes.tom ?? 'sucesso', ...(opcoes.detalhe ? { detalhe: opcoes.detalhe } : {}) });
}

const ICONE: Record<Tom, LucideIcon> = { sucesso: CircleCheck, erro: CircleAlert, info: Info };

/** Uma vez só, na raiz do app, por cima das folhas. */
export function RecadoHost() {
  const insets = useSafeAreaInsets();
  const [atual, setAtual] = useState<Mensagem | null>(null);
  useEffect(() => {
    mostrar = setAtual;
    return () => {
      mostrar = null;
    };
  }, []);
  useEffect(() => {
    if (!atual) return;
    const t = setTimeout(() => setAtual(null), atual.tom === 'erro' ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [atual]);
  if (!atual) return null;
  return (
    <View pointerEvents="box-none" style={{ zIndex: 1000, position: 'absolute', left: 12, right: 12, top: insets.top + 8 }}>
      <Animated.View key={atual.id} entering={FadeInUp.duration(180)} exiting={FadeOutUp.duration(140)} style={[{ borderRadius: 14, backgroundColor: colors.surface2 }, sombra('sheet')]}>
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityLabel={atual.detalhe ? `${atual.texto}. ${atual.detalhe}` : atual.texto}
          onPress={() => setAtual(null)}
          className="flex-row items-center gap-3 rounded-dd border border-line px-4 py-3">
          <Icone icone={ICONE[atual.tom]} tamanho={20} cor={atual.tom === 'erro' ? 'erro' : atual.tom === 'sucesso' ? 'sucesso' : 'lavDeco'} />
          <View className="min-w-0 flex-1">
            <Texto v="corpo" cor="lavClara" peso={500} style={{ fontSize: 15 }}>
              {atual.texto}
            </Texto>
            {atual.detalhe ? (
              <Texto v="legenda" cor="lavSuave">
                {atual.detalhe}
              </Texto>
            ) : null}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}
