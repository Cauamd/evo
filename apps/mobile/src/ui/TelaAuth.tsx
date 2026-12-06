import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Moldura das telas de entrada: título, subtítulo e o formulário no polegar. */
export function TelaAuth({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children: ReactNode }) {
  return (
    <SafeAreaView className="flex-1 bg-base">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="flex-grow justify-center gap-6 px-6 py-8">
          <View className="gap-1.5">
            <Text accessibilityRole="header" className="text-[30px] font-bold leading-9 text-lav-clara">
              {titulo}
            </Text>
            <Text className="text-[16px] leading-6 text-lav-suave">{subtitulo}</Text>
          </View>
          <View className="gap-4">{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
