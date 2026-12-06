import { isModuleKey, moduleInfo } from '@evo/core';
import { useModules } from '@evo/data';
import { Link, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Carregando, LinkTexto } from '@/ui/primitives';

/** Tela de cada módulo. Na Fase 0 só mostra "em breve"; as telas reais chegam com a Fase 1. */
export default function Modulo() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { has, loading } = useModules();
  if (loading) return <Carregando />;
  const info = key && isModuleKey(key) ? moduleInfo(key) : undefined;
  const ligado = !!info && has(info.key);

  return (
    <SafeAreaView className="flex-1 bg-base">
      <View className="flex-1 justify-center gap-3 px-6">
        <Text accessibilityRole="header" className="text-[28px] font-bold text-lav-clara">
          {!info ? 'Módulo não encontrado' : ligado ? `${info.label}: em breve` : `${info.label} está desligado`}
        </Text>
        <Text className="text-[16px] text-lav-suave">
          {ligado ? 'Este módulo está ligado para a sua empresa. A tela chega nas próximas etapas.' : 'Seus dados continuam salvos. Ao ligar o módulo, ele volta na hora.'}
        </Text>
        <Link href="/" asChild>
          <LinkTexto texto="Voltar ao início" onPress={() => {}} />
        </Link>
      </View>
    </SafeAreaView>
  );
}
