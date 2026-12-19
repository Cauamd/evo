import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Texto, colors } from '@/ui/evo';

const cubo = require('../../../assets/images/cubo.png') as number;

/**
 * Moldura das telas de entrada (login, cadastro, recuperar senha, empresa): fundo escuro com degradê estático,
 * marca no alto, título grande e o formulário ao alcance do polegar. Sem animação, de propósito.
 */
export function TelaEntrada({ titulo, sub, children }: { titulo: string; sub: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-base">
      <LinearGradient colors={[colors.surface2, colors.base]} start={{ x: 0.1, y: 0 }} end={{ x: 0.7, y: 0.6 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 24, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
          <Image source={cubo} accessibilityElementsHidden style={{ width: 56, height: 56 }} resizeMode="contain" />
          <View className="gap-2">
            <Texto v="h1" cor="lavClara" accessibilityRole="header">
              {titulo}
            </Texto>
            <Texto v="corpo" cor="lavSuave">
              {sub}
            </Texto>
          </View>
          <View className="gap-4">{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Link de texto das telas escuras ("Esqueci a senha"), com 48 px de altura de toque. */
export function LinkEntrada({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} className="min-h-12 items-center justify-center px-2">
      <Texto v="corpo" cor="lavClara" peso={500} style={{ textDecorationLine: 'underline' }}>
        {texto}
      </Texto>
    </Pressable>
  );
}
