import type { LucideIcon } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icone } from './Icone';
import { colors, sombraSuave } from './tema';
import { Texto } from './Texto';

/** Cartão de indicador do carrossel do Início. `escuro` é o destaque (degradê índigo); o resto é branco. */
export function Indicador({ rotulo, valor, icone, escuro, largura, children }: { rotulo: string; valor: string; icone: LucideIcon; escuro?: boolean; largura: number; children?: ReactNode }) {
  const miolo = (
    <View className="min-h-[148px] justify-between p-5">
      <View className="flex-row items-center justify-between">
        <Texto v="corpo" peso={500} cor={escuro ? 'lavSuave' : 'inkSoft'} style={{ fontSize: 14 }}>
          {rotulo}
        </Texto>
        <Icone icone={icone} tamanho={20} cor={escuro ? 'lavDeco' : 'indigo'} />
      </View>
      <View className="gap-1">
        <Texto v="num" cor={escuro ? 'lavClara' : 'ink'} style={{ fontSize: 30, lineHeight: 34 }} numberOfLines={1} adjustsFontSizeToFit>
          {valor}
        </Texto>
        {children}
      </View>
    </View>
  );
  if (escuro) {
    return (
      <LinearGradient colors={[colors.surface2, colors.surface1]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ width: largura, borderRadius: 24, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
        {miolo}
      </LinearGradient>
    );
  }
  return (
    <View style={[{ width: largura }, sombraSuave]} className="overflow-hidden rounded-kpi border border-line-light bg-white">
      {miolo}
    </View>
  );
}
