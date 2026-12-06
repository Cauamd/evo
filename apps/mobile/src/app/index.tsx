import { formatBRL } from '@evo/core';
import { useAuth } from '@evo/data';
import { Text, View } from 'react-native';

import { Botao } from '@/ui/primitives';

// Tela provisória da Fase 0: o menu por módulos e a troca de empresa chegam nas tarefas T6 e T7.
export default function Inicio() {
  const { user, signOut } = useAuth();
  const nome = typeof user?.user_metadata?.name === 'string' ? user.user_metadata.name : (user?.email ?? '');
  return (
    <View className="flex-1 justify-center gap-4 bg-base px-6">
      <Text accessibilityRole="header" className="text-[28px] font-bold text-lav-clara">
        Olá, {nome.split(' ')[0]}
      </Text>
      <Text className="text-[16px] text-lav-suave">Você entrou no Evo. Exemplo de valor: {formatBRL(123456)}</Text>
      <Botao titulo="Sair" variante="secundario" onPress={() => void signOut()} />
    </View>
  );
}
