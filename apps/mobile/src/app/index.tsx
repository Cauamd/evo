import { formatBRL } from '@evo/core';
import { colors } from '@evo/ui-tokens';
import { Text, View } from 'react-native';

// Tela provisória da Fase 0 (T1). Login e menu por módulos chegam nas tarefas T5 e T7.
export default function Inicio() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.base }}>
      <Text style={{ color: colors.lavClara, fontSize: 28, fontWeight: '700' }}>Evo</Text>
      <Text style={{ color: colors.lavSuave, fontSize: 16, marginTop: 8 }}>Exemplo: {formatBRL(123456)}</Text>
    </View>
  );
}
