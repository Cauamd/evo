import { Pressable, View } from 'react-native';

import { Texto } from './Texto';

/** Liga/desliga com rótulo e dica. A linha inteira é o alvo de toque (mínimo 48 px). */
export function Interruptor({ rotulo, dica, valor, onChange, desabilitado }: { rotulo: string; dica?: string; valor: boolean; onChange: (v: boolean) => void; desabilitado?: boolean }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: valor, disabled: !!desabilitado }}
      disabled={desabilitado}
      onPress={() => onChange(!valor)}
      className={`min-h-[48px] flex-row items-center gap-3 py-1 ${desabilitado ? 'opacity-50' : ''}`}>
      <View className="flex-1">
        <Texto v="corpo">{rotulo}</Texto>
        {dica ? (
          <Texto v="legenda" cor="inkSoft">
            {dica}
          </Texto>
        ) : null}
      </View>
      <View className={`h-7 w-12 justify-center rounded-full px-1 ${valor ? 'items-end bg-indigo' : 'items-start bg-indigo/20'}`}>
        <View className="h-5 w-5 rounded-full bg-white" />
      </View>
    </Pressable>
  );
}
